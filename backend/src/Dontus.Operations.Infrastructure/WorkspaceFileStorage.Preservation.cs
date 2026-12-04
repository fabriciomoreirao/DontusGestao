using System.Text.Json;
using Dontus.Operations.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Dontus.Operations.Infrastructure;

public sealed partial class WorkspaceFileStorage
{
    public async Task<(int Preserved, int Missing)> PreserveLegacyFilesAsync(CancellationToken ct)
    {
        var preserved = 0; var missing = 0;
        foreach (var directory in CacheRoots())
        {
            if (!Directory.Exists(directory)) continue;
            foreach (var batch in Directory.EnumerateFiles(directory, "*.json", SearchOption.TopDirectoryOnly).Chunk(128))
            {
                var candidates = batch.Where(path => Guid.TryParseExact(Path.GetFileNameWithoutExtension(path), "N", out _))
                    .ToDictionary(path => Guid.ParseExact(Path.GetFileNameWithoutExtension(path), "N"), path => path);
                var ids = candidates.Keys.ToArray();
                var durable = (await db.StoredWorkspaceFiles.AsNoTracking().Where(file => ids.Contains(file.Id) && file.Complete).Select(file => file.Id).ToListAsync(ct)).ToHashSet();
                foreach (var (id, metadataPath) in candidates.Where(candidate => !durable.Contains(candidate.Key)))
                {
                    ct.ThrowIfCancellationRequested();
                    try
                    {
                        var metadata = JsonSerializer.Deserialize<WorkspaceFile>(await File.ReadAllTextAsync(metadataPath, ct), Json);
                        if (metadata?.Id != id || !metadata.Complete || !Modules.Contains(metadata.Module)) continue;
                        var binary = Path.Combine(directory, id.ToString("N") + ".bin");
                        if (!File.Exists(binary) || new FileInfo(binary).Length != metadata.Size) { missing++; continue; }
                        var gate = Locks.GetOrAdd(id, _ => new SemaphoreSlim(1, 1));
                        await gate.WaitAsync(ct);
                        try { await PersistAsync(await ReadAsync(id, ct), binary, ct); preserved++; }
                        finally { gate.Release(); }
                    }
                    catch (Exception error) when (error is JsonException or IOException or UnauthorizedAccessException or DomainException)
                    { missing++; logger?.LogWarning(error, "Could not preserve legacy workspace file {FileId}.", id); }
                }
            }
        }
        return (preserved, missing);
    }

    private async Task CopyLegacyCacheAsync(WorkspaceFile entry, string target, CancellationToken ct)
    {
        foreach (var directory in CacheRoots())
        {
            var source = Path.Combine(directory, entry.Id.ToString("N") + ".bin");
            if (Path.GetFullPath(source) == Path.GetFullPath(target) || !File.Exists(source) || new FileInfo(source).Length != entry.Size) continue;
            Directory.CreateDirectory(Root);
            var temporary = PathFor(entry.Id, $".{Guid.NewGuid():N}.legacy");
            try
            {
                await using (var input = new FileStream(source, FileMode.Open, FileAccess.Read, FileShare.Read, 81920, true))
                await using (var output = new FileStream(temporary, FileMode.CreateNew, FileAccess.Write, FileShare.None, 81920, true))
                    await input.CopyToAsync(output, ct);
                if (new FileInfo(temporary).Length != entry.Size) throw new DomainException("O anexo original está incompleto.", 409);
                File.Move(temporary, target, true);
                return;
            }
            finally { if (File.Exists(temporary)) File.Delete(temporary); }
        }
    }
}
