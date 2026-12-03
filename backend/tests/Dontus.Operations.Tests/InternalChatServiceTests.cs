using Dontus.Operations.Application;
using Dontus.Operations.Domain;
using Dontus.Operations.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

namespace Dontus.Operations.Tests;

public sealed class InternalChatServiceTests
{
    [Fact]
    public async Task Message_context_loads_the_old_original_and_bounded_neighbours_with_membership_and_join_date_checks()
    {
        await using var db = CreateContext();
        var creator = AddUser(db, "context-creator@test", "Criador"); creator.IsCoordinator = true;
        var reader = AddUser(db, "context-reader@test", "Leitor");
        var outsider = AddUser(db, "context-outsider@test", "Outro");
        await db.SaveChangesAsync(); var service = CreateService(db);
        var roomId = await service.CreateRoomAsync(new("Histórico", null, true, [reader.Id]), Actor(creator));
        foreach (var member in db.InternalChatRoomMembers) member.JoinedAt = DateTimeOffset.UtcNow.AddDays(-120);
        var start = DateTimeOffset.UtcNow.AddDays(-100);
        var messages = Enumerable.Range(0, 150).Select(index => new InternalChatMessage
        {
            RoomId = roomId, SenderUserId = creator.Id, Type = index == 75 ? "image" : "text",
            Body = "Mensagem " + index, FileName = index == 75 ? "imagem-original.png" : "",
            CreatedAt = start.AddMinutes(index), UpdatedAt = start.AddMinutes(index),
        }).ToArray();
        messages[80].DeletedAt = start.AddDays(1);
        db.InternalChatMessages.AddRange(messages);
        db.InternalChatMessages.Add(new() { RoomId = roomId, SenderUserId = creator.Id, Type = "pin", Body = System.Text.Json.JsonSerializer.Serialize(new { messageId = messages[74].Id, pinned = true }) });
        var beforeJoin = new InternalChatMessage { RoomId = roomId, SenderUserId = creator.Id, Type = "text", Body = "Anterior à entrada", CreatedAt = start.AddDays(-30), UpdatedAt = start.AddDays(-30) };
        db.InternalChatMessages.Add(beforeJoin); await db.SaveChangesAsync();
        Assert.DoesNotContain((await service.GetModuleAsync(Actor(reader))).Rooms.Single().Messages, message => message.Id == messages[75].Id);
        var context = await service.GetModuleAsync(Actor(reader), roomId: roomId, targetMessageId: messages[75].Id);
        var room = Assert.Single(context.Rooms); Assert.True(room.MessagesPartial); Assert.Equal(41, room.Messages.Count);
        Assert.Contains(room.Messages, message => message.Id == messages[75].Id && message.Type == "image" && message.FileName == "imagem-original.png");
        Assert.True(room.Messages.Single(message => message.Id == messages[74].Id).IsPinned);
        Assert.Equal("", room.Messages.Single(message => message.Id == messages[80].Id).Body);
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.GetModuleAsync(Actor(outsider), roomId: roomId, targetMessageId: messages[75].Id))).StatusCode);
        Assert.Equal(404, (await Assert.ThrowsAsync<DomainException>(() => service.GetModuleAsync(Actor(reader), roomId: roomId, targetMessageId: beforeJoin.Id))).StatusCode);
        var otherRoom = await service.CreateRoomAsync(new(null, null, false, [reader.Id]), Actor(creator));
        Assert.Equal(404, (await Assert.ThrowsAsync<DomainException>(() => service.GetModuleAsync(Actor(reader), roomId: otherRoom, targetMessageId: messages[75].Id))).StatusCode);
        Assert.Equal(400, (await Assert.ThrowsAsync<DomainException>(() => service.GetModuleAsync(Actor(reader), targetMessageId: messages[75].Id))).StatusCode);
    }

    [Fact]
    public async Task Pinned_messages_outside_history_window_are_available_for_navigation_and_unpinning_removes_them()
    {
        await using var db = CreateContext();
        var sender = AddUser(db, "old-pin@test", "Coordenação"); sender.IsCoordinator = true;
        var reader = AddUser(db, "old-reader@test", "Leitor"); var outsider = AddUser(db, "old-outsider@test", "Outro");
        await db.SaveChangesAsync(); var service = CreateService(db);
        var room = await service.CreateRoomAsync(new("Equipe", null, true, [reader.Id]), Actor(sender));
        var id = await service.SendMessageAsync(new(room, "Mensagem antiga fixada", "text"), Actor(sender));
        await service.SetMessagePinnedAsync(new(room, id, true), Actor(sender));
        var original = await db.InternalChatMessages.SingleAsync(message => message.Id == id);
        original.CreatedAt = original.UpdatedAt = DateTimeOffset.UtcNow.AddDays(-90);
        foreach (var member in db.InternalChatRoomMembers) member.JoinedAt = DateTimeOffset.UtcNow.AddDays(-100);
        await db.SaveChangesAsync();
        var loaded = Assert.Single((await service.GetModuleAsync(Actor(reader))).Rooms);
        Assert.True(Assert.Single(loaded.Messages, message => message.Id == id).IsPinned);
        Assert.Empty((await service.GetModuleAsync(Actor(outsider), roomId: room)).Rooms);
        await service.SetMessagePinnedAsync(new(room, id, false), Actor(sender));
        Assert.DoesNotContain(Assert.Single((await service.GetModuleAsync(Actor(reader))).Rooms).Messages, message => message.Id == id);
    }

    [Fact]
    public async Task Sending_projection_returns_only_the_confirmed_message_and_keeps_membership_checks()
    {
        await using var db = CreateContext();
        var sender = AddUser(db, "delta-sender@test", "Remetente");
        var reader = AddUser(db, "delta-reader@test", "Leitor");
        var outsider = AddUser(db, "delta-outsider@test", "Outro");
        await db.SaveChangesAsync(); var service = CreateService(db);
        var room = await service.CreateRoomAsync(new(null, null, false, [reader.Id]), Actor(sender));
        await service.SendMessageAsync(new(room, "Histórico preservado", "text"), Actor(sender));
        var sent = await service.SendMessageAsync(new(room, "Mensagem nova", "text"), Actor(sender));
        var patch = await service.GetModuleAsync(Actor(sender), roomId: room, changedMessageId: sent);
        var changed = Assert.Single(patch.Rooms);
        Assert.True(patch.IsPartial); Assert.True(changed.MessagesPartial);
        Assert.Equal(sent, Assert.Single(changed.Messages).Id);
        var complete = Assert.Single((await service.GetModuleAsync(Actor(sender), roomId: room)).Rooms);
        Assert.False(complete.MessagesPartial); Assert.Equal(2, complete.Messages.Count);
        Assert.Empty((await service.GetModuleAsync(Actor(outsider), roomId: room, changedMessageId: sent)).Rooms);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Muting_is_personal_persistent_and_does_not_acknowledge_unread_messages(bool group)
    {
        await using var db = CreateContext(); var sender = AddUser(db, "mute-sender@test", "Remetente"); sender.IsCoordinator = true; var reader = AddUser(db, "mute-reader@test", "Leitor"); var outsider = AddUser(db, "mute-outsider@test", "Outro"); await db.SaveChangesAsync();
        var service = CreateService(db); var room = await service.CreateRoomAsync(new(group ? "Equipe" : null, null, group, [reader.Id]), Actor(sender));
        await service.SendMessageAsync(new(room, "Mensagem não lida", "text"), Actor(sender));
        await service.SetMutedAsync(new(room, true), Actor(reader));
        var muted = Assert.Single((await service.GetModuleAsync(Actor(reader))).Rooms); Assert.True(muted.IsMuted); Assert.Equal(1, muted.UnreadCount);
        Assert.False(Assert.Single((await service.GetModuleAsync(Actor(sender))).Rooms).IsMuted);
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.SetMutedAsync(new(room, true), Actor(outsider)))).StatusCode);
        await service.SetMutedAsync(new(room, false), Actor(reader)); Assert.False(Assert.Single((await service.GetModuleAsync(Actor(reader))).Rooms).IsMuted);
    }

    [Fact]
    public async Task Room_projection_only_loads_the_requested_membership_and_removes_rooms_without_access()
    {
        await using var db = CreateContext();
        var sender = AddUser(db, "sender@test", "Remetente");
        var reader = AddUser(db, "reader@test", "Leitor");
        var other = AddUser(db, "other@test", "Outro");
        await db.SaveChangesAsync();
        var service = CreateService(db);
        var first = await service.CreateRoomAsync(new(null, null, false, [reader.Id]), Actor(sender));
        var second = await service.CreateRoomAsync(new(null, null, false, [other.Id]), Actor(sender));
        await service.SendMessageAsync(new(first, "Primeira", "text"), Actor(sender));
        await service.SendMessageAsync(new(second, "Outra", "text"), Actor(sender));
        var scoped = await service.GetModuleAsync(Actor(sender), roomId: first);
        Assert.True(scoped.IsPartial); Assert.Equal(first, Assert.Single(scoped.Rooms).Id);
        Assert.NotEqual(default, scoped.SnapshotAt);
        var hidden = await service.GetModuleAsync(Actor(reader), roomId: second);
        Assert.Empty(hidden.Rooms); Assert.Equal(second, Assert.Single(hidden.RemovedRoomIds));
    }

    [Fact]
    public async Task Reading_only_visible_messages_does_not_acknowledge_later_messages_or_move_the_read_cursor_backwards()
    {
        await using var db = CreateContext();
        var sender = AddUser(db, "sender@test", "Remetente");
        var reader = AddUser(db, "reader@test", "Leitor");
        await db.SaveChangesAsync(); var service = CreateService(db);
        var room = await service.CreateRoomAsync(new(null, null, false, [reader.Id]), Actor(sender));
        var first = await service.SendMessageAsync(new(room, "Visível", "text"), Actor(sender));
        var second = await service.SendMessageAsync(new(room, "Chegou depois", "text"), Actor(sender));
        var message = await db.InternalChatMessages.SingleAsync(entry => entry.Id == first);
        message.CreatedAt = DateTimeOffset.UtcNow.AddMinutes(-5);
        foreach (var member in db.InternalChatRoomMembers) { member.JoinedAt = DateTimeOffset.UtcNow.AddHours(-1); member.LastReadAt = null; }
        await db.SaveChangesAsync();
        var beforeRead = DateTimeOffset.UtcNow;
        await service.MarkReadAsync(new(room, first), Actor(reader));
        Assert.Equal(1, (await service.GetModuleAsync(Actor(reader))).Rooms.Single().UnreadCount);
        Assert.Single(db.InternalChatMessageReceipts);
        Assert.True(db.InternalChatMessageReceipts.Single().ReadAt >= beforeRead);
        await service.MarkReadAsync(new(room, second), Actor(reader));
        await service.MarkReadAsync(new(room, first), Actor(reader));
        Assert.Equal(0, (await service.GetModuleAsync(Actor(reader))).Rooms.Single().UnreadCount);
        Assert.Equal(2, db.InternalChatMessageReceipts.Count());
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Replies_keep_the_original_message_in_private_and_group_chats_even_outside_the_history_window(bool group)
    {
        await using var db = CreateContext(); var sender = AddUser(db, "sender@test", "Remetente"); sender.IsCoordinator = true;
        var reader = AddUser(db, "reader@test", "Leitor"); await db.SaveChangesAsync();
        var service = CreateService(db); var room = await service.CreateRoomAsync(new(group ? "Equipe" : null, null, group, [reader.Id]), Actor(sender));
        var originalId = await service.SendMessageAsync(new(room, "Pergunta original", "text"), Actor(sender));
        foreach (var member in db.InternalChatRoomMembers) member.JoinedAt = DateTimeOffset.UtcNow.AddDays(-60);
        var original = await db.InternalChatMessages.SingleAsync(); original.CreatedAt = DateTimeOffset.UtcNow.AddDays(-45); original.UpdatedAt = original.CreatedAt; await db.SaveChangesAsync();
        var replyId = await service.SendMessageAsync(new(room, "Minha resposta", "text", originalId), Actor(reader));
        var reply = Assert.Single((await service.GetModuleAsync(Actor(reader))).Rooms.Single().Messages);
        Assert.Equal(replyId, reply.Id); Assert.Equal(originalId, reply.ReplyTo!.Id); Assert.Equal("Remetente", reply.ReplyTo.SenderName); Assert.Equal("Pergunta original", reply.ReplyTo.Body);
        await service.DeleteMessageAsync(new(room, originalId, original.Version), Actor(sender));
        var quoted = (await service.GetModuleAsync(Actor(reader))).Rooms.Single().Messages.Single(message => message.Id == replyId).ReplyTo!;
        Assert.NotNull(quoted.DeletedAt); Assert.Empty(quoted.Body); Assert.Empty(quoted.FileName);
    }

    [Fact]
    public async Task Replies_reject_other_rooms_deleted_messages_and_messages_from_before_joining()
    {
        await using var db = CreateContext(); var sender = AddUser(db, "sender@test", "Remetente"); sender.IsCoordinator = true;
        var reader = AddUser(db, "reader@test", "Leitor"); var outsider = AddUser(db, "other@test", "Outro"); await db.SaveChangesAsync();
        var service = CreateService(db); var room = await service.CreateRoomAsync(new("Equipe", null, true, [reader.Id]), Actor(sender));
        var other = await service.CreateRoomAsync(new(null, null, false, [outsider.Id]), Actor(sender));
        var originalId = await service.SendMessageAsync(new(room, "Reservado", "text"), Actor(sender));
        Assert.Equal(404, (await Assert.ThrowsAsync<DomainException>(() => service.SendMessageAsync(new(other, "Incorreta", "text", originalId), Actor(sender)))).StatusCode);
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.SendMessageAsync(new(room, "Incorreta", "text", originalId), Actor(outsider)))).StatusCode);
        db.InternalChatRoomMembers.Add(new() { RoomId = room, UserId = outsider.Id, JoinedAt = DateTimeOffset.UtcNow.AddSeconds(1) }); await db.SaveChangesAsync();
        Assert.Equal(404, (await Assert.ThrowsAsync<DomainException>(() => service.SendMessageAsync(new(room, "Incorreta", "text", originalId), Actor(outsider)))).StatusCode);
        await service.DeleteMessageAsync(new(room, originalId, 1), Actor(sender));
        Assert.Equal(404, (await Assert.ThrowsAsync<DomainException>(() => service.SendMessageAsync(new(room, "Incorreta", "text", originalId), Actor(reader)))).StatusCode);
    }

    [Fact]
    public async Task Attachment_and_poll_replies_keep_the_selected_message()
    {
        await using var db = CreateContext(); var sender = AddUser(db, "sender@test", "Remetente"); sender.IsCoordinator = true;
        var reader = AddUser(db, "reader@test", "Leitor"); await db.SaveChangesAsync(); var service = CreateService(db);
        var room = await service.CreateRoomAsync(new("Equipe", null, true, [reader.Id]), Actor(sender));
        var original = await service.SendMessageAsync(new(room, "Qual arquivo?", "text"), Actor(sender));
        await using var content = new MemoryStream([1, 2, 3]);
        var attachment = await service.UploadAttachmentAsync(new(room, "arquivo.txt", "text/plain", content.Length, content, original), Actor(reader));
        try
        {
            var poll = await service.CreatePollAsync(new(room, "Concordam?", ["Sim", "Não"], original), Actor(reader));
            var messages = (await service.GetModuleAsync(Actor(sender))).Rooms.Single().Messages;
            Assert.All(messages.Where(message => message.Id == attachment || message.Id == poll), message => Assert.Equal(original, message.ReplyTo!.Id));
        }
        finally { File.Delete((await service.GetAttachmentAsync(attachment, Actor(reader))).FullPath); }
    }

    [Fact]
    public async Task Seen_time_is_the_first_receipt_and_stays_stable_when_the_room_is_read_again()
    {
        await using var db = CreateContext(); var sender = AddUser(db, "sender@test", "Remetente"); var reader = AddUser(db, "reader@test", "Leitor"); await db.SaveChangesAsync();
        var service = CreateService(db); var room = await service.CreateRoomAsync(new(null, null, false, [reader.Id]), Actor(sender));
        var id = await service.SendMessageAsync(new(room, "Primeira", "text"), Actor(sender));
        Assert.Null((await service.GetModuleAsync(Actor(sender))).Rooms.Single().Messages.Single().SeenAt);
        await service.MarkReadAsync(new(room), Actor(reader));
        var first = (await service.GetModuleAsync(Actor(sender))).Rooms.Single().Messages.Single();
        Assert.NotNull(first.SeenAt); Assert.Equal("seen", first.ReceiptState); Assert.Equal(1, first.SeenByCount); Assert.Equal(1, first.RecipientCount);
        await service.SendMessageAsync(new(room, "Segunda", "text"), Actor(sender));
        await service.MarkReadAsync(new(room), Actor(reader)); await service.MarkReadAsync(new(room), Actor(reader));
        Assert.Equal(first.SeenAt, (await service.GetModuleAsync(Actor(sender))).Rooms.Single().Messages.Single(message => message.Id == id).SeenAt);
        Assert.Equal(2, await db.InternalChatMessageReceipts.CountAsync());
    }

    [Fact]
    public async Task Group_receipts_distinguish_partial_reads_and_exclude_people_who_joined_after_the_message()
    {
        await using var db = CreateContext(); var sender = AddUser(db, "sender@test", "Remetente"); sender.IsCoordinator = true;
        var first = AddUser(db, "first@test", "Primeiro"); var second = AddUser(db, "second@test", "Segundo"); var late = AddUser(db, "late@test", "Novo"); await db.SaveChangesAsync();
        var service = CreateService(db); var room = await service.CreateRoomAsync(new("Equipe", null, true, [first.Id, second.Id]), Actor(sender));
        var id = await service.SendMessageAsync(new(room, "Mensagem anterior", "text"), Actor(sender));
        db.InternalChatRoomMembers.Add(new() { RoomId = room, UserId = late.Id, JoinedAt = DateTimeOffset.UtcNow.AddSeconds(1) }); await db.SaveChangesAsync();
        await service.MarkReadAsync(new(room), Actor(first));
        var partial = (await service.GetModuleAsync(Actor(sender))).Rooms.Single().Messages.Single();
        Assert.Equal(1, partial.SeenByCount); Assert.Equal(2, partial.RecipientCount); Assert.Equal("delivered", partial.ReceiptState);
        await service.MarkReadAsync(new(room), Actor(second));
        Assert.Equal("seen", (await service.GetModuleAsync(Actor(sender))).Rooms.Single().Messages.Single().ReceiptState);
        Assert.Equal(404, (await Assert.ThrowsAsync<DomainException>(() => service.SetMessageReactionAsync(new(room, id, "👍", true), Actor(late)))).StatusCode);
    }

    [Fact]
    public async Task Reactions_are_persistent_idempotent_replaceable_and_private_to_the_room()
    {
        await using var db = CreateContext(); var sender = AddUser(db, "sender@test", "Remetente"); var reader = AddUser(db, "reader@test", "Leitor"); var outsider = AddUser(db, "other@test", "Outro"); await db.SaveChangesAsync();
        sender.IsCoordinator = true; var secondReader = AddUser(db, "second-reader@test", "Segundo leitor"); await db.SaveChangesAsync();
        var service = CreateService(db); var room = await service.CreateRoomAsync(new("Equipe", null, true, [reader.Id, secondReader.Id]), Actor(sender));
        var id = await service.SendMessageAsync(new(room, "Pode conferir?", "text"), Actor(sender));
        await service.SetMessageReactionAsync(new(room, id, "👍", true), Actor(reader)); await service.SetMessageReactionAsync(new(room, id, "👍", true), Actor(reader));
        Assert.Single(db.InternalChatMessageReactions);
        await service.SetMessageReactionAsync(new(room, id, "👍", true), Actor(secondReader));
        var reaction = Assert.Single((await service.GetModuleAsync(Actor(reader))).Rooms.Single().Messages.Single().Reactions);
        Assert.Equal(2, reaction.Count); Assert.Contains(reader.Id, reaction.UserIds); Assert.Contains("Segundo leitor", reaction.UserNames);
        await service.SetMessageReactionAsync(new(room, id, "❤️", true), Actor(reader));
        Assert.Equal(2, await db.InternalChatMessageReactions.CountAsync());
        await service.SetMessageReactionAsync(new(room, id, "👍", false), Actor(reader));
        Assert.Contains(db.InternalChatMessageReactions, entry => entry.UserId == reader.Id && entry.Emoji == "❤️");
        await service.SetMessageReactionAsync(new(room, id, "❤️", false), Actor(reader));
        Assert.Single(db.InternalChatMessageReactions);
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.SetMessageReactionAsync(new(room, id, "👍", true), Actor(outsider)))).StatusCode);
        await Assert.ThrowsAsync<DomainException>(() => service.SetMessageReactionAsync(new(room, id, "texto", true), Actor(reader)));
        await service.DeleteMessageAsync(new(room, id, 1), Actor(sender));
        Assert.Empty((await service.GetModuleAsync(Actor(reader))).Rooms.Single().Messages.Single().Reactions);
        Assert.Equal(409, (await Assert.ThrowsAsync<DomainException>(() => service.SetMessageReactionAsync(new(room, id, "👍", true), Actor(reader)))).StatusCode);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Reactions_are_allowed_only_on_received_messages_in_private_and_group_chats(bool group)
    {
        await using var db = CreateContext(); var sender = AddUser(db, "sender@test", "Remetente"); sender.IsCoordinator = true;
        var reader = AddUser(db, "reader@test", "Leitor"); await db.SaveChangesAsync(); var service = CreateService(db);
        var room = await service.CreateRoomAsync(new(group ? "Equipe" : null, null, group, [reader.Id]), Actor(sender));
        var id = await service.SendMessageAsync(new(room, "Mensagem enviada", "text"), Actor(sender));
        foreach (var reacted in new[] { true, false })
            Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.SetMessageReactionAsync(new(room, id, "👍", reacted), Actor(sender)))).StatusCode);
        Assert.Empty(db.InternalChatMessageReactions);
        await service.SetMessageReactionAsync(new(room, id, "👍", true), Actor(reader));
        var reaction = Assert.Single((await service.GetModuleAsync(Actor(sender))).Rooms.Single().Messages.Single().Reactions);
        Assert.Equal(1, reaction.Count); Assert.Equal(reader.Id, Assert.Single(reaction.UserIds));
    }

    [Theory]
    [InlineData(32)]
    [InlineData(50)]
    [InlineData(64)]
    public async Task Large_videos_are_stored_and_available_only_to_members(int megabytes)
    {
        await using var db = CreateContext();
        var sender = AddUser(db, "sender@test.local", "Remetente");
        var recipient = AddUser(db, "recipient@test.local", "Destinatário");
        var outsider = AddUser(db, "outsider@test.local", "Outro colaborador");
        await db.SaveChangesAsync();
        var service = CreateService(db);
        var room = await service.CreateRoomAsync(new(null, null, false, [recipient.Id]), Actor(sender));
        var bytes = new byte[megabytes * 1024 * 1024];
        bytes[0] = 42; bytes[^1] = 17;
        await using var content = new MemoryStream(bytes);
        var id = await service.UploadAttachmentAsync(new(room, "video.mp4", "video/mp4", content.Length, content), Actor(sender));
        var attachment = await service.GetAttachmentAsync(id, Actor(recipient));
        try
        {
            Assert.Equal("video/mp4", attachment.ContentType);
            Assert.Equal(content.Length, new FileInfo(attachment.FullPath).Length);
            await using var stored = File.OpenRead(attachment.FullPath);
            Assert.Equal(System.Security.Cryptography.SHA256.HashData(bytes),
                await System.Security.Cryptography.SHA256.HashDataAsync(stored));
            var message = Assert.Single(Assert.Single((await service.GetModuleAsync(Actor(recipient))).Rooms).Messages);
            Assert.Equal("video", message.Type);
            Assert.True(message.HasAttachment);
            Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.GetAttachmentAsync(id, Actor(outsider)))).StatusCode);
        }
        finally { File.Delete(attachment.FullPath); }
    }

    [Fact]
    public async Task A_file_with_a_mismatched_size_is_rejected_before_storing_a_message()
    {
        await using var db = CreateContext();
        var sender = AddUser(db, "sender@test.local", "Remetente");
        var recipient = AddUser(db, "recipient@test.local", "Destinatário");
        await db.SaveChangesAsync();
        var service = CreateService(db);
        var room = await service.CreateRoomAsync(new(null, null, false, [recipient.Id]), Actor(sender));
        await using var content = new MemoryStream([1]);
        var error = await Assert.ThrowsAsync<DomainException>(() => service.UploadAttachmentAsync(
            new(room, "video.mp4", "video/mp4", 50L * 1024 * 1024 + 1, content), Actor(sender)));
        Assert.Contains("não foi recebido por completo", error.Message);
        Assert.Empty(db.InternalChatMessages);
    }

    [Fact]
    public async Task Text_emoji_and_document_messages_are_sent_and_remain_unread_until_seen()
    {
        await using var db = CreateContext();
        var sender = AddUser(db, "sender@dontus.local", "Remetente");
        var recipient = AddUser(db, "recipient@dontus.local", "Destinatário");
        await db.SaveChangesAsync();
        var service = CreateService(db);
        var roomId = await service.CreateRoomAsync(new CreateInternalChatRoomCommand(null, null, false, [recipient.Id]), Actor(sender));
        await service.SendMessageAsync(new SendInternalChatMessageCommand(roomId, "Olá!", "text"), Actor(sender));
        await service.SendMessageAsync(new SendInternalChatMessageCommand(roomId, "😀", "sticker"), Actor(sender));
        await using var content = new MemoryStream(System.Text.Encoding.UTF8.GetBytes("documento de teste"));
        var attachmentId = await service.UploadAttachmentAsync(new UploadInternalChatAttachmentCommand(
            roomId, "teste.txt", "text/plain", content.Length, content), Actor(sender));
        var room = (await service.GetModuleAsync(Actor(recipient))).Rooms.Single();
        Assert.Equal(3, room.UnreadCount);
        Assert.Contains(room.Messages, message => message.Type == "sticker" && message.Body == "😀");
        Assert.Contains(room.Messages, message => message.Id == attachmentId && message.HasAttachment);
        var attachment = await service.GetAttachmentAsync(attachmentId, Actor(recipient));
        Assert.NotNull(attachment);
        foreach (var member in db.InternalChatRoomMembers)
        {
            member.JoinedAt = DateTimeOffset.UtcNow.AddDays(-60);
            member.LastReadAt = null;
        }
        foreach (var message in db.InternalChatMessages) { message.CreatedAt = DateTimeOffset.UtcNow.AddDays(-45); message.UpdatedAt = message.CreatedAt; }
        await db.SaveChangesAsync();
        var olderUnread = (await service.GetModuleAsync(Actor(recipient))).Rooms.Single();
        Assert.Empty(olderUnread.Messages);
        Assert.Equal(3, olderUnread.UnreadCount);
        await service.MarkReadAsync(new MarkInternalChatRoomReadCommand(roomId), Actor(recipient));
        Assert.Equal(0, (await service.GetModuleAsync(Actor(recipient))).Rooms.Single().UnreadCount);
    }

    [Fact]
    public async Task Keeps_direct_conversations_private_to_their_members()
    {
        await using var db = CreateContext();
        var creator = AddUser(db, "criador@dontus.local", "Criador");
        var participant = AddUser(db, "participante@dontus.local", "Participante");
        var outsider = AddUser(db, "externo@dontus.local", "Externo");
        await db.SaveChangesAsync();
        var service = CreateService(db);
        var creatorActor = Actor(creator);
        var outsiderActor = Actor(outsider);

        var roomId = await service.CreateRoomAsync(
            new CreateInternalChatRoomCommand(null, null, false, [participant.Id]), creatorActor);
        await service.SendMessageAsync(
            new SendInternalChatMessageCommand(roomId, "Mensagem privada", "text"), creatorActor);

        var creatorModule = await service.GetModuleAsync(creatorActor);
        var outsiderModule = await service.GetModuleAsync(outsiderActor);
        var denied = await Assert.ThrowsAsync<DomainException>(() => service.SendMessageAsync(
            new SendInternalChatMessageCommand(roomId, "Tentativa indevida", "text"), outsiderActor));

        Assert.Single(creatorModule.Rooms);
        Assert.Single(creatorModule.Rooms.Single().Messages);
        Assert.Empty(outsiderModule.Rooms);
        Assert.Equal(403, denied.StatusCode);
    }

    [Fact]
    public async Task Reuses_an_existing_direct_conversation_between_the_same_people()
    {
        await using var db = CreateContext();
        var creator = AddUser(db, "criador@dontus.local", "Criador");
        var participant = AddUser(db, "participante@dontus.local", "Participante");
        await db.SaveChangesAsync();
        var service = CreateService(db);

        var first = await service.CreateRoomAsync(
            new CreateInternalChatRoomCommand(null, null, false, [participant.Id]), Actor(creator));
        var second = await service.CreateRoomAsync(
            new CreateInternalChatRoomCommand(null, null, false, [participant.Id]), Actor(creator));

        Assert.Equal(first, second);
        Assert.Single(await db.InternalChatRooms.ToListAsync());
    }

    [Fact]
    public async Task Archived_conversations_preserve_unread_messages_until_actually_read()
    {
        await using var db = CreateContext();
        var creator = AddUser(db, "criador@dontus.local", "Criador");
        var participant = AddUser(db, "participante@dontus.local", "Participante");
        await db.SaveChangesAsync();
        var service = CreateService(db);
        var creatorActor = Actor(creator);
        var participantActor = Actor(participant);
        var roomId = await service.CreateRoomAsync(
            new CreateInternalChatRoomCommand(null, null, false, [participant.Id]), creatorActor);

        await service.SendMessageAsync(new SendInternalChatMessageCommand(roomId, "Primeira", "text"), creatorActor);
        Assert.Equal(1, (await service.GetModuleAsync(participantActor)).Rooms.Single().UnreadCount);

        await service.SetArchivedAsync(new SetInternalChatRoomArchivedCommand(roomId, true), participantActor);
        Assert.True((await service.GetModuleAsync(participantActor)).Rooms.Single().IsArchived);

        await service.SendMessageAsync(new SendInternalChatMessageCommand(roomId, "Segunda", "text"), creatorActor);
        var reopened = (await service.GetModuleAsync(participantActor)).Rooms.Single();
        Assert.True(reopened.IsArchived);
        Assert.Equal(2, reopened.UnreadCount);

        await service.MarkReadAsync(new MarkInternalChatRoomReadCommand(roomId), participantActor);
        Assert.Equal(0, (await service.GetModuleAsync(participantActor)).Rooms.Single().UnreadCount);
        Assert.True((await service.GetModuleAsync(participantActor)).Rooms.Single().IsArchived);
    }

    [Fact]
    public async Task Stores_and_updates_a_private_group_photo()
    {
        await using var db = CreateContext();
        var creator = AddUser(db, "criador@dontus.local", "Criador");
        var participant = AddUser(db, "participante@dontus.local", "Participante");
        creator.IsCoordinator = true;
        await db.SaveChangesAsync();
        var service = CreateService(db);
        var actor = Actor(creator);
        var firstPhoto = "data:image/png;base64,AA==";
        var roomId = await service.CreateRoomAsync(
            new CreateInternalChatRoomCommand("Equipe", firstPhoto, true, [participant.Id]), actor);

        Assert.StartsWith($"/api/internal-chat-photos/room/{roomId}?v=", (await service.GetModuleAsync(actor)).Rooms.Single().PhotoDataUrl);
        Assert.Equal(firstPhoto, (await db.InternalChatRooms.SingleAsync()).PhotoDataUrl);

        var secondPhoto = "data:image/webp;base64,AA==";
        await service.UpdateGroupAsync(new UpdateInternalChatGroupCommand(roomId, "Equipe atualizada", secondPhoto), actor);
        var updated = (await service.GetModuleAsync(actor)).Rooms.Single();
        Assert.Equal("Equipe atualizada", updated.Name);
        Assert.StartsWith($"/api/internal-chat-photos/room/{roomId}?v=", updated.PhotoDataUrl);
        Assert.Equal(secondPhoto, (await db.InternalChatRooms.SingleAsync()).PhotoDataUrl);
    }

    [Fact]
    public async Task Group_creator_can_rename_without_an_admin_flag_but_other_members_cannot()
    {
        await using var db = CreateContext();
        var creator = AddUser(db, "rename-creator@dontus.local", "Criador"); creator.IsCoordinator = true;
        var participant = AddUser(db, "rename-member@dontus.local", "Participante");
        await db.SaveChangesAsync(); var service = CreateService(db);
        var roomId = await service.CreateRoomAsync(new("Nome anterior", null, true, [participant.Id]), Actor(creator));
        var membership = await db.InternalChatRoomMembers.SingleAsync(member => member.RoomId == roomId && member.UserId == creator.Id);
        membership.IsAdmin = false; creator.IsCoordinator = false; await db.SaveChangesAsync();
        var creatorView = Actor(creator) with { Permissions = [new("internalChat", true, false, false, false, false)] };
        await service.UpdateGroupAsync(new(roomId, "  Nome atualizado  ", null), creatorView);
        var room = Assert.Single((await service.GetModuleAsync(Actor(creator))).Rooms);
        Assert.True(room.CanManage); Assert.Equal("Nome atualizado", room.Name);
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.UpdateGroupAsync(new(roomId, null, "data:image/png;base64,AA=="), creatorView))).StatusCode);
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.UpdateGroupAsync(new(roomId, "Indevido", null), Actor(participant)))).StatusCode);
        await Assert.ThrowsAsync<DomainException>(() => service.UpdateGroupAsync(new(roomId, " ", null), Actor(creator)));
        await Assert.ThrowsAsync<DomainException>(() => service.UpdateGroupAsync(new(roomId, new string('a', 121), null), Actor(creator)));
    }

    [Fact]
    public async Task Loads_thirty_days_and_can_load_older_history_without_disclosing_other_rooms()
    {
        await using var db = CreateContext();
        var user = AddUser(db, "criador@dontus.local", "Criador");
        var peer = AddUser(db, "colega@dontus.local", "Colega");
        await db.SaveChangesAsync();
        var service = CreateService(db);
        var actor = Actor(user);
        var roomId = await service.CreateRoomAsync(new CreateInternalChatRoomCommand(null, null, false, [peer.Id]), actor);
        foreach (var member in await db.InternalChatRoomMembers.ToListAsync()) member.JoinedAt = DateTimeOffset.UtcNow.AddDays(-90);
        var oldId = await service.SendMessageAsync(new SendInternalChatMessageCommand(roomId, "Mensagem antiga", "text"), actor);
        var oldMessage = await db.InternalChatMessages.SingleAsync(message => message.Id == oldId); oldMessage.CreatedAt = DateTimeOffset.UtcNow.AddDays(-45); oldMessage.UpdatedAt = oldMessage.CreatedAt;
        await db.SaveChangesAsync();
        await service.SendMessageAsync(new SendInternalChatMessageCommand(roomId, "Mensagem atual", "text"), actor);
        Assert.Single((await service.GetModuleAsync(actor)).Rooms.Single().Messages);
        Assert.Equal(2, (await service.GetModuleAsync(actor, historyDays: 60)).Rooms.Single().Messages.Count);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Only_coordinators_can_create_groups_while_private_chat_remains_available(bool coordinator)
    {
        await using var db = CreateContext();
        var creator = AddUser(db, "creator@dontus.local", "Criador");
        creator.IsCoordinator = coordinator;
        var peer = AddUser(db, "peer@dontus.local", "Colega");
        await db.SaveChangesAsync();
        var service = CreateService(db);
        var actor = Actor(creator);
        var command = new CreateInternalChatRoomCommand("Grupo", null, true, [peer.Id]);
        if (coordinator)
            Assert.NotEqual(Guid.Empty, await service.CreateRoomAsync(command, actor));
        else
        {
            var error = await Assert.ThrowsAsync<DomainException>(() => service.CreateRoomAsync(command, actor));
            Assert.Equal(403, error.StatusCode);
            Assert.Empty(db.InternalChatRooms);
        }
        Assert.NotEqual(Guid.Empty, await service.CreateRoomAsync(new CreateInternalChatRoomCommand(null, null, false, [peer.Id]), actor));
    }

    [Fact]
    public async Task Chat_actions_notify_room_members_and_the_removed_participant_only()
    {
        await using var db = CreateContext();
        var owner = AddUser(db, "notify-owner@test", "Dono"); owner.IsCoordinator = true;
        var peer = AddUser(db, "notify-peer@test", "Colega");
        var outsider = AddUser(db, "notify-outsider@test", "Fora");
        await db.SaveChangesAsync();
        var broker = new RealtimeBroker(); broker.SetAvailable(true);
        using var ownerSocket = broker.Subscribe(owner.Id, true);
        using var peerSocket = broker.Subscribe(peer.Id, true);
        using var outsiderSocket = broker.Subscribe(outsider.Id, true);
        var service = CreateService(db, broker);
        static bool Notified(RealtimeBroker.Subscription socket) => socket.Take().HasFlag(RealtimeChange.InternalChat);
        void MembersOnly() { Assert.True(Notified(ownerSocket)); Assert.True(Notified(peerSocket)); Assert.False(Notified(outsiderSocket)); }

        var room = await service.CreateRoomAsync(new("Equipe", null, true, [peer.Id]), Actor(owner)); MembersOnly();
        var message = await service.SendMessageAsync(new(room, "Oi", "text"), Actor(owner)); MembersOnly();
        await service.MarkReadAsync(new(room, message), Actor(peer)); MembersOnly();
        await service.SetMessageReactionAsync(new(room, message, "👍", true), Actor(peer)); MembersOnly();
        await service.SetMessageReactionAsync(new(room, message, "👍", true), Actor(peer));
        Assert.False(Notified(ownerSocket)); // A repeated reaction writes nothing, so nobody is woken up.

        await service.ChangeMembersAsync(new(room, null, peer.Id, false), Actor(owner));
        Assert.True(Notified(ownerSocket)); Assert.True(Notified(peerSocket)); Assert.False(Notified(outsiderSocket));
    }

    [Fact]
    public async Task Mentions_validate_participants_preserve_identities_and_follow_read_and_edit_state()
    {
        await using var db = CreateContext();
        var sender = AddUser(db, "mention-sender@test", "Autor");
        sender.IsCoordinator = true;
        var reader = AddUser(db, "mention-reader@test", "Leitor");
        var outsider = AddUser(db, "mention-outsider@test", "Externo"); await db.SaveChangesAsync();
        var service = CreateService(db);
        var room = await service.CreateRoomAsync(new("Menções", null, true, [reader.Id]), Actor(sender));
        const string body = "Olá @Leitor, tudo bem?";
        var mention = new InternalChatMentionDto(reader.Id, "Leitor", 4, 7);
        await Assert.ThrowsAsync<DomainException>(() => service.SendMessageAsync(new(room, body, "text", null, [mention with { UserId = outsider.Id }]), Actor(sender)));
        await Assert.ThrowsAsync<DomainException>(() => service.SendMessageAsync(new(room, body, "text", null, [mention with { Start = 0 }]), Actor(sender)));
        var id = await service.SendMessageAsync(new(room, body, "text", null, [mention]), Actor(sender));
        var dto = Assert.Single(Assert.Single((await service.GetModuleAsync(Actor(reader))).Rooms).Messages);
        Assert.Equal(mention, Assert.Single(dto.Mentions)); Assert.True(dto.IsUnread);
        await service.EditMessageAsync(new(room, id, "Hoje: " + body, dto.Version), Actor(sender));
        dto = Assert.Single(Assert.Single((await service.GetModuleAsync(Actor(reader))).Rooms).Messages);
        Assert.Equal(10, Assert.Single(dto.Mentions).Start);
        await service.MarkReadAsync(new(room, id), Actor(reader));
        dto = Assert.Single(Assert.Single((await service.GetModuleAsync(Actor(reader))).Rooms).Messages); Assert.False(dto.IsUnread);
        await service.EditMessageAsync(new(room, id, "Hoje: Olá @Externo", dto.Version), Actor(sender));
        Assert.Empty(Assert.Single(Assert.Single((await service.GetModuleAsync(Actor(reader))).Rooms).Messages).Mentions);
    }

    [Fact]
    public async Task Long_messages_are_accepted_and_only_the_safety_cap_stops_them()
    {
        await using var db = CreateContext();
        var owner = AddUser(db, "long-owner@test", "Dono"); owner.IsCoordinator = true;
        var peer = AddUser(db, "long-peer@test", "Colega");
        await db.SaveChangesAsync();
        var service = CreateService(db);
        var room = await service.CreateRoomAsync(new("Textos longos", null, true, [peer.Id]), Actor(owner));

        // Antes o limite era de 4.000 caracteres.
        var id = await service.SendMessageAsync(new(room, new string('a', 20_000), "text"), Actor(owner));
        var sent = await db.InternalChatMessages.SingleAsync(x => x.Id == id);
        Assert.Equal(20_000, sent.Body.Length);

        await service.EditMessageAsync(new(room, id, new string('b', 30_000), sent.Version), Actor(owner));
        Assert.Equal(30_000, (await db.InternalChatMessages.SingleAsync(x => x.Id == id)).Body.Length);

        var atCap = await service.SendMessageAsync(new(room, new string('c', InternalChatService.MaxMessageLength), "text"), Actor(owner));
        Assert.NotEqual(Guid.Empty, atCap);
        await Assert.ThrowsAsync<DomainException>(() =>
            service.SendMessageAsync(new(room, new string('c', InternalChatService.MaxMessageLength + 1), "text"), Actor(owner)));
        var current = await db.InternalChatMessages.SingleAsync(x => x.Id == id);
        await Assert.ThrowsAsync<DomainException>(() =>
            service.EditMessageAsync(new(room, id, new string('d', InternalChatService.MaxMessageLength + 1), current.Version), Actor(owner)));
    }

    private static InternalChatService CreateService(OperationsDbContext db, RealtimeBroker? realtime = null)
    {
        var configuration = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["InternalChat:FilesPath"] = Path.Combine(Path.GetTempPath(), $"dontus-internal-chat-tests-{Guid.NewGuid():N}"),
        }).Build();
        return new InternalChatService(db, configuration, realtime);
    }

    [Fact]
    public async Task Authors_can_edit_and_delete_their_own_messages_with_server_timestamps_and_version_checks()
    {
        await using var db = CreateContext(); var sender = AddUser(db, "author@test.local", "Autor"); var recipient = AddUser(db, "reader@test.local", "Leitor"); await db.SaveChangesAsync();
        var service = CreateService(db); var roomId = await service.CreateRoomAsync(new(null, null, false, [recipient.Id]), Actor(sender));
        var id = await service.SendMessageAsync(new(roomId, "Texto original", "text"), Actor(sender)); var createdAt = (await db.InternalChatMessages.SingleAsync()).CreatedAt;
        await service.EditMessageAsync(new(roomId, id, "Texto corrigido", 1), Actor(sender));
        var edited = Assert.Single((await service.GetModuleAsync(Actor(recipient))).Rooms).Messages.Single();
        Assert.Equal("Texto corrigido", edited.Body); Assert.NotNull(edited.EditedAt); Assert.Equal(createdAt, edited.CreatedAt); Assert.Equal(2, edited.Version);
        Assert.Equal(409, (await Assert.ThrowsAsync<DomainException>(() => service.DeleteMessageAsync(new(roomId, id, 1), Actor(sender)))).StatusCode);
        await service.DeleteMessageAsync(new(roomId, id, 2), Actor(sender));
        var room = Assert.Single((await service.GetModuleAsync(Actor(recipient))).Rooms); var deleted = Assert.Single(room.Messages);
        Assert.NotNull(deleted.DeletedAt); Assert.Equal("", deleted.Body); Assert.False(deleted.HasAttachment); Assert.False(deleted.IsPinned); Assert.Equal(0, room.UnreadCount);
        Assert.Equal(409, (await Assert.ThrowsAsync<DomainException>(() => service.EditMessageAsync(new(roomId, id, "Ressuscitar", 3), Actor(sender)))).StatusCode);
        Assert.Equal(new[] { "EditMessage", "DeleteMessage" }, await db.AuditEvents.Where(entry => entry.Module == "internalChat" && entry.Resource == "internal_chat_message").OrderBy(entry => entry.CreatedAt).Select(entry => entry.Action).ToArrayAsync());
    }

    [Fact]
    public async Task Even_administrators_cannot_change_other_peoples_messages_or_access_removed_attachments()
    {
        await using var db = CreateContext(); var sender = AddUser(db, "author@test.local", "Autor"); var reader = AddUser(db, "reader@test.local", "Leitor"); await db.SaveChangesAsync();
        var service = CreateService(db); var roomId = await service.CreateRoomAsync(new(null, null, false, [reader.Id]), Actor(sender)); var id = await service.SendMessageAsync(new(roomId, "Privado", "text"), Actor(sender));
        var admin = Actor(reader) with { FullAccess = true };
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.EditMessageAsync(new(roomId, id, "Alterado", 1), admin))).StatusCode);
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.DeleteMessageAsync(new(roomId, id, 1), admin))).StatusCode);
        await using var content = new MemoryStream(System.Text.Encoding.UTF8.GetBytes("anexo"));
        var attachmentId = await service.UploadAttachmentAsync(new(roomId, "arquivo.txt", "text/plain", content.Length, content), Actor(sender));
        await service.DeleteMessageAsync(new(roomId, attachmentId, 1), Actor(sender));
        Assert.Equal(404, (await Assert.ThrowsAsync<DomainException>(() => service.GetAttachmentAsync(attachmentId, Actor(reader)))).StatusCode);
        var attachment = (await service.GetModuleAsync(Actor(reader))).Rooms.Single().Messages.Single(entry => entry.Id == attachmentId);
        Assert.Equal("", attachment.FileName); Assert.Equal("", attachment.ContentType); Assert.False(attachment.HasAttachment);
    }

    [Fact]
    public async Task Editing_loaded_old_messages_returns_the_correction_in_the_current_snapshot()
    {
        await using var db = CreateContext(); var sender = AddUser(db, "author@test.local", "Autor"); var reader = AddUser(db, "reader@test.local", "Leitor"); await db.SaveChangesAsync();
        var service = CreateService(db); var roomId = await service.CreateRoomAsync(new(null, null, false, [reader.Id]), Actor(sender)); var id = await service.SendMessageAsync(new(roomId, "Antiga", "text"), Actor(sender));
        foreach (var member in db.InternalChatRoomMembers) member.JoinedAt = DateTimeOffset.UtcNow.AddDays(-60);
        var oldMessage = await db.InternalChatMessages.SingleAsync(); oldMessage.CreatedAt = DateTimeOffset.UtcNow.AddDays(-45); oldMessage.UpdatedAt = oldMessage.CreatedAt; await db.SaveChangesAsync();
        Assert.Empty((await service.GetModuleAsync(Actor(reader))).Rooms.Single().Messages);
        await service.EditMessageAsync(new(roomId, id, "Corrigida no histórico", 1), Actor(sender));
        Assert.Equal("Corrigida no histórico", (await service.GetModuleAsync(Actor(reader))).Rooms.Single().Messages.Single().Body);
    }

    [Fact]
    public async Task Group_members_can_be_added_removed_and_leave_without_exposing_history_before_joining()
    {
        await using var db = CreateContext(); var owner = AddUser(db, "group-owner@test", "Criador"); owner.IsCoordinator = true;
        var member = AddUser(db, "group-member@test", "Membro"); var invited = AddUser(db, "group-invited@test", "Convidado"); await db.SaveChangesAsync();
        var service = CreateService(db); var room = await service.CreateRoomAsync(new("Equipe", null, true, [member.Id]), Actor(owner));
        var old = await service.SendMessageAsync(new(room, "Mensagem anterior ao convite", "text"), Actor(owner));
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.ChangeMembersAsync(new(room, [invited.Id], null, false), Actor(member)))).StatusCode);
        await service.ChangeMembersAsync(new(room, [invited.Id, invited.Id], null, false), Actor(owner));
        Assert.Single(db.InternalChatRoomMembers.Where(entry => entry.RoomId == room && entry.UserId == invited.Id));
        Assert.DoesNotContain((await service.GetModuleAsync(Actor(invited))).Rooms.Single().Messages, message => message.Id == old);
        var recent = await service.SendMessageAsync(new(room, "Depois do convite", "text"), Actor(member));
        Assert.Contains((await service.GetModuleAsync(Actor(invited))).Rooms.Single().Messages, message => message.Id == recent);
        var readOnlyInvitee = new ActorContext(invited.Email, invited.DisplayName, "Colaborador", "", [new("internalChat", true, false, false, false, false)]);
        await service.ChangeMembersAsync(new(room, null, null, true), readOnlyInvitee);
        Assert.Empty((await service.GetModuleAsync(readOnlyInvitee)).Rooms);
        await service.ChangeMembersAsync(new(room, null, null, true), Actor(owner));
        Assert.True((await db.InternalChatRoomMembers.SingleAsync(entry => entry.RoomId == room && entry.UserId == member.Id)).IsAdmin);
        Assert.Empty((await service.GetModuleAsync(Actor(owner))).Rooms);
        await service.ChangeMembersAsync(new(room, [invited.Id], null, false), Actor(member));
        await service.ChangeMembersAsync(new(room, null, invited.Id, false), Actor(member));
        Assert.Empty((await service.GetModuleAsync(Actor(invited))).Rooms);
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.SendMessageAsync(new(room, "Sem acesso", "text"), Actor(invited)))).StatusCode);
    }

    [Fact]
    public async Task Audio_uploads_keep_their_type_content_and_room_access_restrictions()
    {
        await using var db = CreateContext(); var sender = AddUser(db, "audio-sender@test", "Remetente"); var reader = AddUser(db, "audio-reader@test", "Leitor"); var outsider = AddUser(db, "audio-outsider@test", "Outro"); await db.SaveChangesAsync();
        var service = CreateService(db); var room = await service.CreateRoomAsync(new(null, null, false, [reader.Id]), Actor(sender));
        await using var bytes = new MemoryStream(new byte[] { 82, 73, 70, 70, 1, 2, 3, 4 });
        var id = await service.UploadAttachmentAsync(new(room, "gravacao.webm", "audio/webm", bytes.Length, bytes), Actor(sender));
        var message = Assert.Single((await service.GetModuleAsync(Actor(reader))).Rooms.Single().Messages);
        Assert.Equal("audio", message.Type); Assert.Equal("audio/webm", message.ContentType); Assert.True(message.HasAttachment);
        var downloaded = await service.GetAttachmentAsync(id, Actor(reader)); Assert.Equal("audio/webm", downloaded.ContentType);
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.GetAttachmentAsync(id, Actor(outsider)))).StatusCode);
    }

    [Theory]
    [InlineData("backup.7z", "application/x-7z-compressed")]
    [InlineData("dados.json", "application/json")]
    [InlineData("arquivo.bin", "application/octet-stream")]
    [InlineData("sem-extensao", "")]
    public async Task Arbitrary_file_formats_preserve_bytes_and_member_authorization(string name, string contentType)
    {
        await using var db = CreateContext();
        var sender = AddUser(db, "file-sender@test", "Remetente");
        var reader = AddUser(db, "file-reader@test", "Leitor");
        var outsider = AddUser(db, "file-outsider@test", "Outro");
        await db.SaveChangesAsync();
        var service = CreateService(db);
        var room = await service.CreateRoomAsync(new(null, null, false, [reader.Id]), Actor(sender));
        var original = new byte[] { 0, 1, 2, 3, 255 };
        await using var bytes = new MemoryStream(original);
        var id = await service.UploadAttachmentAsync(new(room, name, contentType, bytes.Length, bytes), Actor(sender));
        var downloaded = await service.GetAttachmentAsync(id, Actor(reader));
        try
        {
            Assert.Equal(name, downloaded.FileName);
            Assert.Equal(string.IsNullOrEmpty(contentType) ? "application/octet-stream" : contentType, downloaded.ContentType);
            Assert.Equal(original, await File.ReadAllBytesAsync(downloaded.FullPath));
            Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.GetAttachmentAsync(id, Actor(outsider)))).StatusCode);
        }
        finally { File.Delete(downloaded.FullPath); }
    }

    private static AppUser AddUser(OperationsDbContext db, string email, string name)
    {
        var user = new AppUser
        {
            Email = email,
            DisplayName = name,
            Department = "Testes",
            CreatedBy = "tests@dontus.local",
        };
        db.Users.Add(user);
        return user;
    }

    private static ActorContext Actor(AppUser user) => new(
        user.Email,
        user.DisplayName,
        "Colaborador",
        user.Department,
        [new EffectivePermission("internalChat", true, true, true, false, false)]);

    private static OperationsDbContext CreateContext()
    {
        var options = new DbContextOptionsBuilder<OperationsDbContext>()
            .UseInMemoryDatabase($"dontus-internal-chat-tests-{Guid.NewGuid():N}")
            .Options;
        return new OperationsDbContext(options);
    }
}
