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
public sealed partial class WorkspaceFileStorage(IConfiguration configuration, OperationsDbContext db, ITaskService? taskService = null, Microsoft.Extensions.Logging.ILogger<WorkspaceFileStorage>? logger = null)
{
    private static readonly ConcurrentDictionary<Guid, SemaphoreSlim> Locks = new();
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    private static readonly HashSet<string> Modules = ["marketing", "hr", "cancellations", "commercial", "cs", "lia", "support", "waitingQueue", "serviceRequests", "serviceFollowup", "notes", "reminders", "ti", "admin", "profile", "suggestions", "tasks", "goals", "referrals", "diary", "internalChat"];
    private string Root => configuration["WorkspaceFiles:Path"] ?? Path.Combine(AppContext.BaseDirectory, "workspace-files");
    private string PathFor(Guid id, string suffix) => Path.Combine(Root, id.ToString("N") + suffix);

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
                await CopyLegacyCacheAsync(entry, path, ct);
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
