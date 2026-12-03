using System.Collections.Concurrent;
using System.Net.Http.Headers;
using System.Text.Json;
using Dontus.Operations.Application;
using Dontus.Operations.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

namespace Dontus.Operations.Infrastructure;

public sealed record WorkspaceUpload(string Name, string ContentType, long Size, string Module, Guid? SourceId = null);
public sealed record WorkspaceFile(Guid Id, string Name, string ContentType, long Size, string Module, Guid? SourceId, string Owner, DateTimeOffset CreatedAt, bool Complete);

/// <summary>Private files with a disk cache and a durable, chunked database copy.</summary>
public sealed class WorkspaceFileStorage(IConfiguration configuration, OperationsDbContext db, ITaskService? taskService = null)
{
    private static readonly ConcurrentDictionary<Guid, SemaphoreSlim> Locks = new();
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    private static readonly HashSet<string> Modules = ["marketing", "hr", "cancellations", "commercial", "cs", "lia", "support", "waitingQueue", "serviceRequests", "serviceFollowup", "notes", "reminders", "ti", "admin", "profile", "suggestions", "tasks", "goals", "referrals", "diary", "internalChat"];
    private string Root => configuration["WorkspaceFiles:Path"] ?? Path.Combine(AppContext.BaseDirectory, "workspace-files");
    private string PathFor(Guid id, string suffix) => Path.Combine(Root, id.ToString("N") + suffix);

    public async Task<WorkspaceFile> BeginAsync(WorkspaceUpload input, ActorContext actor, CancellationToken ct)
    {
        if (!Modules.Contains(input.Module) || input.Size <= 0) throw new DomainException("Arquivo ou funcionalidade inválidos.");
        if (input.Module != "profile" && !actor.HasPermission(input.Module, "edit") && !actor.HasPermission(input.Module, "create") && !actor.HasPermission(input.Module, "manage"))
            throw new DomainException("Seu acesso não permite enviar arquivos nesta funcionalidade.", 403);
        var name = Path.GetFileName(input.Name.Replace('\\', '/'));
        if (string.IsNullOrWhiteSpace(name) || name.Length > 255) throw new DomainException("Informe um nome de arquivo válido.");
        var mime = MediaTypeHeaderValue.TryParse(input.ContentType, out var parsed) ? parsed.MediaType ?? "application/octet-stream" : "application/octet-stream";
        if (input.Module == "profile" && !mime.StartsWith("image/", StringComparison.Ordinal)) throw new DomainException("Selecione um arquivo de imagem.");
        var entry = new WorkspaceFile(Guid.NewGuid(), name, mime, input.Size, input.Module, input.SourceId, actor.Email, DateTimeOffset.UtcNow, false);
        if (input.SourceId.HasValue) await RequireSourceAsync(entry, actor, ct);
        Directory.CreateDirectory(Root);
        await File.WriteAllTextAsync(PathFor(entry.Id, ".json"), JsonSerializer.Serialize(entry, Json), ct);
        await using var stream = new FileStream(PathFor(entry.Id, ".part"), FileMode.CreateNew);
        return entry;
    }

    public async Task<long> AppendAsync(Guid id, long offset, Stream content, ActorContext actor, CancellationToken ct)
    {
        var gate = Locks.GetOrAdd(id, _ => new SemaphoreSlim(1, 1));
        await gate.WaitAsync(ct);
        try
        {
            var entry = await ReadAsync(id, ct);
            RequireOwner(entry, actor);
            if (entry.Complete) throw new DomainException("Este envio já foi concluído.", 409);
            await using var file = new FileStream(PathFor(id, ".part"), FileMode.Open, FileAccess.ReadWrite, FileShare.None, 81920, true);
            // A retry after a lost response must acknowledge a chunk already written.
            if (offset < file.Length) return file.Length;
            if (offset != file.Length) throw new DomainException("A posição do envio mudou. Tente novamente.", 409);
            file.Position = offset;
            try
            {
                var buffer = new byte[81920];
                int read;
                while ((read = await content.ReadAsync(buffer, ct)) > 0)
                {
                    if (file.Position > entry.Size - read) throw new DomainException("O envio excede o tamanho informado.");
                    await file.WriteAsync(buffer.AsMemory(0, read), ct);
                }
                return file.Length;
            }
            catch { file.SetLength(offset); throw; }
        }
        finally { gate.Release(); }
    }

    public async Task<WorkspaceFile> CompleteAsync(Guid id, ActorContext actor, CancellationToken ct)
    {
        var gate = Locks.GetOrAdd(id, _ => new SemaphoreSlim(1, 1));
        await gate.WaitAsync(ct);
        try
        {
            var entry = await ReadAsync(id, ct);
            RequireOwner(entry, actor);
            if (!entry.Complete && !File.Exists(PathFor(id, ".bin")))
            {
                if (!File.Exists(PathFor(id, ".part")) || new FileInfo(PathFor(id, ".part")).Length != entry.Size)
                    throw new DomainException("O arquivo ainda não foi recebido por completo.", 409);
                File.Move(PathFor(id, ".part"), PathFor(id, ".bin"));
            }
            await PersistAsync(entry, PathFor(id, ".bin"), ct);
            entry = entry with { Complete = true };
            await File.WriteAllTextAsync(PathFor(id, ".json"), JsonSerializer.Serialize(entry, Json), ct);
            return entry;
        }
        finally { gate.Release(); }
    }

    public async Task<(WorkspaceFile File, string Path)> DownloadAsync(Guid id, ActorContext actor, CancellationToken ct)
    {
        var entry = await ReadAsync(id, ct);
        if (!entry.Complete) throw new DomainException("Arquivo não encontrado.", 404);
        if (entry.Module != "profile") actor.RequirePermission(entry.Module, "view");
        if (!entry.SourceId.HasValue && entry.Module != "profile" && !string.Equals(entry.Owner, actor.Email, StringComparison.OrdinalIgnoreCase))
        {
            var reference = $"/api/workspace-files/{id}";
            var sources = await db.WorkItems.AsNoTracking().Where(item => item.Module == entry.Module && item.Description.Contains(reference)).Select(item => item.Id).ToListAsync(ct);
            var allowed = false;
            if (entry.Module == "suggestions") allowed = await db.SuggestionComments.AsNoTracking().AnyAsync(comment => comment.Body.Contains(reference), ct);
            if (entry.Module == "tasks" && taskService is not null)
            {
                var taskIds = await db.TaskComments.AsNoTracking().Where(comment => comment.Body.Contains(reference)).Select(comment => comment.TaskId).ToListAsync(ct);
                if (taskIds.Count > 0) allowed = (await taskService.GetModuleAsync(actor, ct)).Tasks.Any(task => taskIds.Contains(task.Id));
            }
            if (entry.Module == "internalChat") allowed = await db.InternalChatMessages.AsNoTracking().AnyAsync(message => message.DeletedAt == null && message.Body.Contains(reference) && db.InternalChatRoomMembers.Any(member => member.RoomId == message.RoomId && db.Users.Any(user => user.Id == member.UserId && user.Email == actor.Email) && message.CreatedAt >= member.JoinedAt), ct);
            foreach (var source in sources)
            {
                try { await RequireSourceAsync(entry with { SourceId = source }, actor, ct); allowed = true; break; }
                catch (DomainException) { /* Another source may independently grant access. */ }
            }
            if (!allowed) throw new DomainException("Sem acesso ao registro que contém este arquivo.", 403);
        }
        await RequireSourceAsync(entry, actor, ct);
        var gate = Locks.GetOrAdd(id, _ => new SemaphoreSlim(1, 1));
        await gate.WaitAsync(ct);
        try
        {
            var path = PathFor(id, ".bin");
            if (!File.Exists(path) || new FileInfo(path).Length != entry.Size)
                await RestoreAsync(entry, path, ct);
            // Existing disk uploads are preserved on their first authorized read.
            await PersistAsync(entry, path, ct);
            return (entry, path);
        }
        finally { gate.Release(); }
    }

    public async Task<WorkspaceFile> RequireRecruitmentFileAsync(Guid processId, string url, CancellationToken ct)
    {
        const string prefix = "/api/workspace-files/";
        if (!url.StartsWith(prefix, StringComparison.Ordinal) || !Guid.TryParse(url[prefix.Length..], out var id))
            throw new DomainException("Envie o currículo antes de concluir a candidatura.");
        var entry = await ReadAsync(id, ct);
        if (!entry.Complete || entry.Module != "admin" || entry.SourceId != processId)
            throw new DomainException("O currículo não pertence a este processo seletivo.");
        return entry;
    }

    private async Task RequireSourceAsync(WorkspaceFile entry, ActorContext actor, CancellationToken ct)
    {
        if (!entry.SourceId.HasValue) return;
        var item = await db.WorkItems.AsNoTracking().SingleOrDefaultAsync(i => i.Id == entry.SourceId && i.Module == entry.Module, ct)
            ?? throw new DomainException("Registro de origem não encontrado.", 404);
        if (FollowupValidationPolicy.IsValidation(item) && !actor.HasPermission(FollowupValidationPolicy.Screen, "view")) throw new DomainException("Sem acesso à validação deste acompanhamento.", 403);
        if (item.Module is "notes" or "reminders" or "diary" or "commissions" or "referrals" or "goals")
        {
            if (!actor.FullAccess && !actor.HasPermission(item.Module, "manage") && item.Owner != actor.DisplayName && item.CreatedBy != actor.Email && item.CustomerName != actor.Email)
                throw new DomainException("Sem acesso ao arquivo deste registro.", 403);
        }
    }

    private async Task<WorkspaceFile> ReadAsync(Guid id, CancellationToken ct)
    {
        var path = PathFor(id, ".json");
        WorkspaceFile? cached = null;
        if (File.Exists(path))
        {
            try { cached = JsonSerializer.Deserialize<WorkspaceFile>(await File.ReadAllTextAsync(path, ct), Json); }
            catch (JsonException) { /* Recover interrupted metadata writes from the durable copy. */ }
        }
        if (cached?.Complete == true) return cached;
        var saved = await db.StoredWorkspaceFiles.AsNoTracking().SingleOrDefaultAsync(entry => entry.Id == id && entry.Complete, ct);
        if (saved is null) return cached ?? throw new DomainException("Arquivo não encontrado. Solicite o reenvio do anexo original.", 404);
        return new(saved.Id, saved.Name, saved.ContentType, saved.Size, saved.Module, saved.SourceId, saved.Owner, saved.CreatedAt, true);
    }

    private Task PersistAsync(WorkspaceFile entry, string path, CancellationToken ct) =>
        db.Database.CreateExecutionStrategy().ExecuteAsync(() => PersistCopyAsync(entry, path, ct));

    private async Task PersistCopyAsync(WorkspaceFile entry, string path, CancellationToken ct)
    {
        foreach (var tracked in db.ChangeTracker.Entries().Where(tracked =>
            tracked.Entity is StoredWorkspaceFile file && file.Id == entry.Id
            || tracked.Entity is WorkspaceFileChunk chunk && chunk.FileId == entry.Id).ToArray())
            tracked.State = EntityState.Detached;
        // Two API replicas may preserve the same legacy file at the same time.
        await using var transaction = db.Database.IsRelational() && db.Database.CurrentTransaction is null
            ? await db.Database.BeginTransactionAsync(ct) : null;
        if (db.Database.ProviderName == "Npgsql.EntityFrameworkCore.PostgreSQL")
        {
            var lockKey = BitConverter.ToInt64(entry.Id.ToByteArray(), 0);
            await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock({lockKey})", ct);
        }
        var saved = await db.StoredWorkspaceFiles.SingleOrDefaultAsync(file => file.Id == entry.Id, ct);
        if (saved?.Complete == true) return;
        if (!File.Exists(path) || new FileInfo(path).Length != entry.Size)
            throw new DomainException("O anexo original não está disponível. Solicite o reenvio do arquivo.", 404);
        if (saved is null)
        {
            saved = new StoredWorkspaceFile
            {
                Id = entry.Id, Name = entry.Name, ContentType = entry.ContentType, Size = entry.Size,
                Module = entry.Module, SourceId = entry.SourceId, Owner = entry.Owner, CreatedAt = entry.CreatedAt,
            };
            db.StoredWorkspaceFiles.Add(saved);
            await db.SaveChangesAsync(ct);
        }
        await using var stream = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read, 81920, true);
        var buffer = new byte[8 * 1024 * 1024];
        while (stream.Position < stream.Length)
        {
            var offset = stream.Position;
            var length = (int)Math.Min(buffer.Length, stream.Length - offset);
            await stream.ReadExactlyAsync(buffer.AsMemory(0, length), ct);
            if (await db.WorkspaceFileChunks.AnyAsync(chunk => chunk.FileId == entry.Id && chunk.Offset == offset, ct)) continue;
            var chunk = new WorkspaceFileChunk { FileId = entry.Id, Offset = offset, Content = buffer.AsSpan(0, length).ToArray() };
            db.WorkspaceFileChunks.Add(chunk);
            await db.SaveChangesAsync(ct);
            db.Entry(chunk).State = EntityState.Detached;
        }
        saved.Complete = true;
        await db.SaveChangesAsync(ct);
        if (transaction is not null) await transaction.CommitAsync(ct);
    }

    private async Task RestoreAsync(WorkspaceFile entry, string path, CancellationToken ct)
    {
        if (!await db.StoredWorkspaceFiles.AsNoTracking().AnyAsync(file => file.Id == entry.Id && file.Complete, ct))
            throw new DomainException("O anexo original não está disponível. Solicite o reenvio do arquivo.", 404);
        Directory.CreateDirectory(Root);
        var temporary = PathFor(entry.Id, $".{Guid.NewGuid():N}.restore");
        try
        {
            await using (var output = new FileStream(temporary, FileMode.CreateNew, FileAccess.Write, FileShare.None, 81920, true))
            {
                await foreach (var chunk in db.WorkspaceFileChunks.AsNoTracking().Where(chunk => chunk.FileId == entry.Id).OrderBy(chunk => chunk.Offset).AsAsyncEnumerable().WithCancellation(ct))
                {
                    if (chunk.Offset != output.Position) throw new DomainException("O anexo está incompleto. Solicite o reenvio do arquivo.", 404);
                    await output.WriteAsync(chunk.Content, ct);
                }
                if (output.Position != entry.Size) throw new DomainException("O anexo está incompleto. Solicite o reenvio do arquivo.", 404);
            }
            File.Move(temporary, path, true);
        }
        finally { if (File.Exists(temporary)) File.Delete(temporary); }
    }
    private static void RequireOwner(WorkspaceFile entry, ActorContext actor)
    {
        if (!string.Equals(entry.Owner, actor.Email, StringComparison.OrdinalIgnoreCase)) throw new DomainException("Este envio pertence a outro usuário.", 403);
    }
}
