using System.Net.Http.Headers;
using System.Text.Json;
using Dontus.Operations.Application;
using Dontus.Operations.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Dontus.Operations.Infrastructure;

public sealed partial class WorkspaceFileStorage
{
    private const int ChunkBytes = 8 * 1024 * 1024;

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
        if (entry.SourceId.HasValue) await RequireSourceAsync(entry, actor, ct);
        await EnsureStoredAsync(entry, ct);
        await WriteMetadataCacheAsync(entry, ct);
        return entry;
    }

    public async Task<long> AppendAsync(Guid id, long offset, Stream content, ActorContext actor, CancellationToken ct)
    {
        if (offset < 0) throw new DomainException("A posição do envio é inválida.");
        var entry = await ReadAsync(id, ct);
        RequireOwner(entry, actor);
        if (entry.Complete) throw new DomainException("Este envio já foi concluído.", 409);
        if (offset > entry.Size) throw new DomainException("A posição do envio mudou. Tente novamente.", 409);
        // Keep a replayable request outside the transaction so a database retry never loses the input stream.
        await using var spool = await SpoolChunkAsync(content, entry.Size - offset, ct);
        var gate = Locks.GetOrAdd(id, _ => new SemaphoreSlim(1, 1));
        await gate.WaitAsync(ct);
        try
        {
            return await WithDatabaseLockAsync(id, async () =>
            {
                var current = await ReadAsync(id, ct);
                RequireOwner(current, actor);
                if (current.Complete) throw new DomainException("Este envio já foi concluído.", 409);
                var (_, created) = await EnsureStoredAsync(current, ct);
                if (created) await ImportLegacyUploadAsync(current, ct);
                var last = await db.WorkspaceFileChunks.AsNoTracking().Where(chunk => chunk.FileId == id)
                    .OrderByDescending(chunk => chunk.Offset).Select(chunk => new { chunk.Offset, Length = chunk.Content.Length }).FirstOrDefaultAsync(ct);
                var received = last is null ? 0 : checked(last.Offset + last.Length);
                if (offset < received) return received;
                if (offset != received) throw new DomainException("A posição do envio mudou. Tente novamente.", 409);
                if (spool.Length == 0) throw new DomainException("O trecho enviado está vazio.");
                spool.Position = 0;
                var buffer = new byte[ChunkBytes];
                while (spool.Position < spool.Length)
                {
                    var count = (int)Math.Min(buffer.Length, spool.Length - spool.Position);
                    await spool.ReadExactlyAsync(buffer.AsMemory(0, count), ct);
                    var chunk = new WorkspaceFileChunk { FileId = id, Offset = received, Content = buffer.AsSpan(0, count).ToArray() };
                    db.WorkspaceFileChunks.Add(chunk);
                    await db.SaveChangesAsync(ct);
                    db.Entry(chunk).State = EntityState.Detached;
                    received = checked(received + count);
                }
                return received;
            }, ct);
        }
        finally { gate.Release(); }
    }

    public async Task<WorkspaceFile> CompleteAsync(Guid id, ActorContext actor, CancellationToken ct)
    {
        var gate = Locks.GetOrAdd(id, _ => new SemaphoreSlim(1, 1));
        await gate.WaitAsync(ct);
        try
        {
            var entry = await WithDatabaseLockAsync(id, async () =>
            {
                var current = await ReadAsync(id, ct);
                RequireOwner(current, actor);
                var (saved, created) = await EnsureStoredAsync(current, ct);
                if (!saved.Complete)
                {
                    if (created) await ImportLegacyUploadAsync(current, ct);
                    await ValidateChunksAsync(current, ct);
                    saved.Complete = true;
                    await db.SaveChangesAsync(ct);
                }
                return ToFile(saved);
            }, ct);
            await WriteMetadataCacheAsync(entry, ct);
            try
            {
                var path = PathFor(id, ".bin");
                if (!File.Exists(path) || new FileInfo(path).Length != entry.Size) await RestoreAsync(entry, path, ct);
            }
            catch (Exception error) when (error is IOException or UnauthorizedAccessException)
            {
                logger?.LogWarning(error, "Workspace file {FileId} is durable; its local cache could not be prepared.", id);
            }
            return entry;
        }
        finally { gate.Release(); }
    }

    private static WorkspaceFile ToFile(StoredWorkspaceFile entry) => new(entry.Id, entry.Name, entry.ContentType, entry.Size, entry.Module, entry.SourceId, entry.Owner, entry.CreatedAt, entry.Complete);

    private async Task<WorkspaceFile> ReadAsync(Guid id, CancellationToken ct)
    {
        var saved = await db.StoredWorkspaceFiles.AsNoTracking().SingleOrDefaultAsync(entry => entry.Id == id, ct);
        if (saved is not null) return ToFile(saved);
        foreach (var directory in CacheRoots())
        {
            var path = Path.Combine(directory, id.ToString("N") + ".json");
            if (!File.Exists(path)) continue;
            try
            {
                var cached = JsonSerializer.Deserialize<WorkspaceFile>(await File.ReadAllTextAsync(path, ct), Json);
                if (cached is not null && cached.Id == id && Modules.Contains(cached.Module) && cached.Size > 0 && !string.IsNullOrWhiteSpace(cached.Owner)) return cached;
            }
            catch (Exception error) when (error is JsonException or IOException or UnauthorizedAccessException) { /* Another durable or legacy copy may exist. */ }
        }
        throw new DomainException("Arquivo não encontrado. Solicite o reenvio do anexo original.", 404);
    }

    private async Task<(StoredWorkspaceFile File, bool Created)> EnsureStoredAsync(WorkspaceFile entry, CancellationToken ct)
    {
        var saved = await db.StoredWorkspaceFiles.SingleOrDefaultAsync(file => file.Id == entry.Id, ct);
        if (saved is not null) return (saved, false);
        saved = new StoredWorkspaceFile { Id = entry.Id, Name = entry.Name, ContentType = entry.ContentType, Size = entry.Size, Module = entry.Module, SourceId = entry.SourceId, Owner = entry.Owner, CreatedAt = entry.CreatedAt };
        db.StoredWorkspaceFiles.Add(saved);
        await db.SaveChangesAsync(ct);
        return (saved, true);
    }

    private Task PersistAsync(WorkspaceFile entry, string path, CancellationToken ct) => WithDatabaseLockAsync(entry.Id, async () =>
    {
        var (saved, _) = await EnsureStoredAsync(entry, ct);
        if (saved.Complete) return true;
        if (!File.Exists(path) || new FileInfo(path).Length != entry.Size) throw new DomainException("O anexo original não está disponível. Solicite o reenvio do arquivo.", 404);
        await CopyCacheToDatabaseAsync(entry, path, ct);
        await ValidateChunksAsync(entry, ct);
        saved.Complete = true;
        await db.SaveChangesAsync(ct);
        return true;
    }, ct);

    private async Task<T> WithDatabaseLockAsync<T>(Guid id, Func<Task<T>> operation, CancellationToken ct)
    {
        async Task<T> ExecuteAsync()
        {
            foreach (var tracked in db.ChangeTracker.Entries().Where(tracked => tracked.Entity is StoredWorkspaceFile file && file.Id == id
                || tracked.Entity is WorkspaceFileChunk chunk && chunk.FileId == id).ToArray()) tracked.State = EntityState.Detached;
            await using var transaction = db.Database.IsRelational() && db.Database.CurrentTransaction is null ? await db.Database.BeginTransactionAsync(ct) : null;
            if (db.Database.ProviderName == "Npgsql.EntityFrameworkCore.PostgreSQL")
                await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock({BitConverter.ToInt64(id.ToByteArray(), 0)})", ct);
            var result = await operation();
            if (transaction is not null) await transaction.CommitAsync(ct);
            return result;
        }
        return db.Database.CurrentTransaction is null ? await db.Database.CreateExecutionStrategy().ExecuteAsync(ExecuteAsync) : await ExecuteAsync();
    }

    private async Task ValidateChunksAsync(WorkspaceFile entry, CancellationToken ct)
    {
        var pieces = await db.WorkspaceFileChunks.AsNoTracking().Where(chunk => chunk.FileId == entry.Id).OrderBy(chunk => chunk.Offset)
            .Select(chunk => new { chunk.Offset, Length = chunk.Content.Length }).ToListAsync(ct);
        long received = 0;
        foreach (var piece in pieces)
        {
            if (piece.Offset != received || piece.Length <= 0 || received > entry.Size - piece.Length)
                throw new DomainException("O arquivo ainda não foi recebido por completo.", 409);
            received += piece.Length;
        }
        if (received != entry.Size) throw new DomainException("O arquivo ainda não foi recebido por completo.", 409);
    }

    private async Task ImportLegacyUploadAsync(WorkspaceFile entry, CancellationToken ct)
    {
        foreach (var directory in CacheRoots())
            foreach (var suffix in new[] { ".bin", ".part" })
            {
                var path = Path.Combine(directory, entry.Id.ToString("N") + suffix);
                if (File.Exists(path)) { await CopyCacheToDatabaseAsync(entry, path, ct); return; }
            }
    }

    private async Task CopyCacheToDatabaseAsync(WorkspaceFile entry, string path, CancellationToken ct)
    {
        await using var input = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read, 81920, true);
        if (input.Length > entry.Size) throw new DomainException("O tamanho do anexo não corresponde ao informado.");
        var buffer = new byte[ChunkBytes];
        while (input.Position < input.Length)
        {
            var offset = input.Position;
            var count = (int)Math.Min(buffer.Length, input.Length - offset);
            await input.ReadExactlyAsync(buffer.AsMemory(0, count), ct);
            if (await db.WorkspaceFileChunks.AnyAsync(chunk => chunk.FileId == entry.Id && chunk.Offset == offset, ct)) continue;
            var chunk = new WorkspaceFileChunk { FileId = entry.Id, Offset = offset, Content = buffer.AsSpan(0, count).ToArray() };
            db.WorkspaceFileChunks.Add(chunk);
            await db.SaveChangesAsync(ct);
            db.Entry(chunk).State = EntityState.Detached;
        }
    }

    private static async Task<FileStream> SpoolChunkAsync(Stream input, long maximum, CancellationToken ct)
    {
        var output = new FileStream(Path.Combine(Path.GetTempPath(), $"dontus-workspace-{Guid.NewGuid():N}.upload"), FileMode.CreateNew,
            FileAccess.ReadWrite, FileShare.None, 81920, FileOptions.Asynchronous | FileOptions.DeleteOnClose);
        try
        {
            var buffer = new byte[81920];
            int read;
            while ((read = await input.ReadAsync(buffer, ct)) > 0)
            {
                if (output.Length > maximum - read) throw new DomainException("O envio excede o tamanho informado.");
                await output.WriteAsync(buffer.AsMemory(0, read), ct);
            }
            output.Position = 0;
            return output;
        }
        catch { await output.DisposeAsync(); throw; }
    }

    private IEnumerable<string> CacheRoots() => new[] { Root, configuration["WorkspaceFiles:LegacyPath"], Path.Combine(AppContext.BaseDirectory, "workspace-files") }
        .Where(path => !string.IsNullOrWhiteSpace(path)).Select(path => Path.GetFullPath(path!)).Distinct(StringComparer.Ordinal);

    private async Task WriteMetadataCacheAsync(WorkspaceFile entry, CancellationToken ct)
    {
        try
        {
            Directory.CreateDirectory(Root);
            await File.WriteAllTextAsync(PathFor(entry.Id, ".json"), JsonSerializer.Serialize(entry, Json), ct);
        }
        catch (Exception error) when (error is IOException or UnauthorizedAccessException)
        { logger?.LogWarning(error, "Workspace file {FileId} is durable; its metadata cache could not be written.", entry.Id); }
    }
}
