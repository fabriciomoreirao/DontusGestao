using System.Security.Cryptography;
using System.Text.RegularExpressions;
using Dontus.Operations.Application;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Dontus.Operations.Infrastructure;

public sealed class WorkspaceFileAudit(OperationsDbContext db, WorkspaceFileStorage storage, IServiceScopeFactory scopes)
{
    public async Task<object> RunAsync(CancellationToken ct)
    {
        var legacy = await storage.PreserveLegacyFilesAsync(ct);
        var actor = new ActorContext("storage-audit:" + Guid.NewGuid().ToString("N"), "Storage audit", "Maintenance", "", [new("marketing", true, true, true, false, false)]);
        var bytes = Convert.FromBase64String("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jF1cAAAAASUVORK5CYII=");
        Guid? sampleId = null; string? cachePath = null;
        try
        {
            var entry = await storage.BeginAsync(new("storage-audit.png", "image/png", bytes.Length, "marketing"), actor, ct);
            sampleId = entry.Id;
            await storage.AppendAsync(entry.Id, 0, new MemoryStream(bytes[..17]), actor, ct);
            await storage.AppendAsync(entry.Id, 17, new MemoryStream(bytes[17..]), actor, ct);
            await storage.CompleteAsync(entry.Id, actor, ct);
            var original = await storage.DownloadAsync(entry.Id, actor, ct);
            cachePath = original.Path;
            DeleteSampleCache(entry.Id, cachePath);
            using var otherScope = scopes.CreateScope();
            var recovered = await otherScope.ServiceProvider.GetRequiredService<WorkspaceFileStorage>().DownloadAsync(entry.Id, actor, ct);
            var content = await File.ReadAllBytesAsync(recovered.Path, ct);
            if (recovered.File.Name != entry.Name || recovered.File.ContentType != entry.ContentType || !SHA256.HashData(content).SequenceEqual(SHA256.HashData(bytes)))
                throw new InvalidOperationException("The recovered audit file differs from the original.");
        }
        finally
        {
            if (sampleId.HasValue)
            {
                if (cachePath is not null) DeleteSampleCache(sampleId.Value, cachePath);
                var sample = await db.StoredWorkspaceFiles.SingleOrDefaultAsync(file => file.Id == sampleId.Value, CancellationToken.None);
                if (sample is not null) { db.StoredWorkspaceFiles.Remove(sample); await db.SaveChangesAsync(CancellationToken.None); }
            }
        }
        var durableIds = (await db.StoredWorkspaceFiles.AsNoTracking().Where(file => file.Complete).Select(file => file.Id).ToListAsync(ct)).ToHashSet();
        var references = new HashSet<Guid>();
        const string prefix = "/api/workspace-files/";
        var sources = new IQueryable<string>[] {
            db.WorkItems.AsNoTracking().Where(item => item.Description.Contains(prefix)).Select(item => item.Description),
            db.TaskComments.AsNoTracking().Where(comment => comment.Body.Contains(prefix)).Select(comment => comment.Body),
            db.SuggestionComments.AsNoTracking().Where(comment => comment.Body.Contains(prefix)).Select(comment => comment.Body),
            db.InternalChatMessages.AsNoTracking().Where(message => message.DeletedAt == null && message.Body.Contains(prefix)).Select(message => message.Body)
        };
        foreach (var source in sources)
            await foreach (var text in source.AsAsyncEnumerable().WithCancellation(ct))
                foreach (Match match in Regex.Matches(text, @"/api/workspace-files/([a-fA-F0-9-]{36})"))
                    if (Guid.TryParse(match.Groups[1].Value, out var id)) references.Add(id);
        return new { UploadVerified = true, CacheRecoveryVerified = true, LegacyPreserved = legacy.Preserved, LegacyMissing = legacy.Missing,
            DurableFiles = durableIds.Count, ReferencedFiles = references.Count, ReferencesWithoutDatabaseCopy = references.Count(id => !durableIds.Contains(id)) };
    }

    private static void DeleteSampleCache(Guid id, string binary)
    {
        if (Path.GetFileNameWithoutExtension(binary) != id.ToString("N")) throw new InvalidOperationException("Unexpected audit cache path.");
        foreach (var suffix in new[] { ".bin", ".json", ".part" })
        {
            var path = Path.ChangeExtension(binary, suffix);
            if (File.Exists(path)) File.Delete(path);
        }
    }
}
