using Dontus.Operations.Application;
using Dontus.Operations.Domain;
using Dontus.Operations.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

namespace Dontus.Operations.Tests;

public sealed class WorkspaceFileStorageTests : IDisposable
{
    private readonly string root = Path.Combine(Path.GetTempPath(), $"dontus-upload-test-{Guid.NewGuid():N}");
    private readonly OperationsDbContext db = new(new DbContextOptionsBuilder<OperationsDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);
    private static readonly ActorContext Owner = new("ana@test.local", "Ana", "Gestora", "Marketing", [new("marketing", true, true, true, false, false)]);
    private WorkspaceFileStorage Store => new(new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?> { ["WorkspaceFiles:Path"] = root }).Build(), db);

    [Fact]
    public async Task An_upload_can_begin_append_complete_and_download_on_different_instances_without_local_files()
    {
        var options = new DbContextOptionsBuilder<OperationsDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var first = new OperationsDbContext(options);
        await using var second = new OperationsDbContext(options);
        WorkspaceFileStorage Instance(OperationsDbContext context, string directory) => new(new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { ["WorkspaceFiles:Path"] = Path.Combine(root, directory) }).Build(), context);
        var ticket = await Instance(first, "first").BeginAsync(new("imagem original.png", "image/png", 5, "marketing"), Owner, default);
        await Instance(second, "second").AppendAsync(ticket.Id, 0, new MemoryStream([1, 2]), Owner, default);
        if (Directory.Exists(root)) Directory.Delete(root, true);
        first.ChangeTracker.Clear(); second.ChangeTracker.Clear();
        await Instance(first, "third").AppendAsync(ticket.Id, 2, new MemoryStream([3, 4, 5]), Owner, default);
        Assert.True((await Instance(second, "fourth").CompleteAsync(ticket.Id, Owner, default)).Complete);
        var download = await Instance(first, "fifth").DownloadAsync(ticket.Id, Owner, default);
        Assert.Equal("imagem original.png", download.File.Name);
        Assert.Equal(new byte[] { 1, 2, 3, 4, 5 }, await File.ReadAllBytesAsync(download.Path));
    }

    [Fact]
    public async Task Streams_large_files_in_chunks_and_retries_do_not_duplicate_bytes()
    {
        var store = Store;
        var bytes = new byte[6 * 1024 * 1024]; Random.Shared.NextBytes(bytes);
        var entry = await store.BeginAsync(new("video longo.mp4", "video/mp4", bytes.Length * 6L, "marketing"), Owner, default);
        for (var i = 0; i < 6; i++)
        {
            Assert.Equal((i + 1L) * bytes.Length, await store.AppendAsync(entry.Id, i * (long)bytes.Length, new MemoryStream(bytes), Owner, default));
            if (i == 0) Assert.Equal(bytes.Length, await store.AppendAsync(entry.Id, 0, new MemoryStream(bytes), Owner, default));
        }
        var completed = await store.CompleteAsync(entry.Id, Owner, default);
        Assert.True(completed.Complete);
        var download = await store.DownloadAsync(entry.Id, Owner, default);
        Assert.Equal(bytes.Length * 6L, new FileInfo(download.Path).Length);
        await using var file = File.OpenRead(download.Path); var sample = new byte[bytes.Length];
        for (var i = 0; i < 6; i++) { await file.ReadExactlyAsync(sample); Assert.Equal(bytes, sample); }
        Assert.True((await store.CompleteAsync(entry.Id, Owner, default)).Complete);
    }

    [Fact]
    public async Task Enforces_ownership_complete_length_and_source_permissions()
    {
        var store = Store; var entry = await store.BeginAsync(new("a.pdf", "application/pdf", 4, "marketing"), Owner, default);
        var other = Owner with { Email = "other@test.local" };
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => store.AppendAsync(entry.Id, 0, new MemoryStream([1]), other, default))).StatusCode);
        Assert.Equal(409, (await Assert.ThrowsAsync<DomainException>(() => store.CompleteAsync(entry.Id, Owner, default))).StatusCode);
        await Assert.ThrowsAsync<DomainException>(() => store.AppendAsync(entry.Id, 0, new MemoryStream([1, 2, 3, 4, 5]), Owner, default));
        await store.AppendAsync(entry.Id, 0, new MemoryStream([1, 2, 3, 4]), Owner, default); await store.CompleteAsync(entry.Id, Owner, default);
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => store.DownloadAsync(entry.Id, other, default))).StatusCode);
        await Assert.ThrowsAsync<DomainException>(() => store.BeginAsync(new("file", "text/plain", 1, "hr"), Owner, default));
        await Assert.ThrowsAsync<DomainException>(() => store.BeginAsync(new("file", "text/html", 1, "profile"), Owner, default));
    }

    [Fact]
    public async Task No_file_size_ceiling_is_imposed_on_the_upload_ticket()
    {
        var entry = await Store.BeginAsync(new("backup.zip", "application/zip", 5_000_000_000_000, "marketing"), Owner, default);
        Assert.Equal(5_000_000_000_000, entry.Size);
    }

    [Fact]
    public async Task Metadata_and_each_acknowledged_chunk_are_durable_before_completion_and_pending_files_stay_private()
    {
        var store = Store; var entry = await store.BeginAsync(new("planilha.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", 5, "marketing"), Owner, default);
        Assert.False((await db.StoredWorkspaceFiles.SingleAsync(file => file.Id == entry.Id)).Complete);
        Assert.Equal(3, await store.AppendAsync(entry.Id, 0, new MemoryStream([1, 2, 3]), Owner, default));
        Assert.Equal(new byte[] { 1, 2, 3 }, (await db.WorkspaceFileChunks.SingleAsync(chunk => chunk.FileId == entry.Id)).Content);
        Assert.Equal(404, (await Assert.ThrowsAsync<DomainException>(() => store.DownloadAsync(entry.Id, Owner, default))).StatusCode);
        Assert.Equal(409, (await Assert.ThrowsAsync<DomainException>(() => store.AppendAsync(entry.Id, 4, new MemoryStream([4]), Owner, default))).StatusCode);
        Assert.Equal(3, await store.AppendAsync(entry.Id, 0, new MemoryStream([1, 2, 3]), Owner, default));
        Assert.Single(db.WorkspaceFileChunks.Where(chunk => chunk.FileId == entry.Id));
        await store.AppendAsync(entry.Id, 3, new MemoryStream([4, 5]), Owner, default);
        Assert.True((await store.CompleteAsync(entry.Id, Owner, default)).Complete);
        Assert.Equal(409, (await Assert.ThrowsAsync<DomainException>(() => store.AppendAsync(entry.Id, 0, new MemoryStream([1]), Owner, default))).StatusCode);
    }

    [Fact]
    public async Task Legacy_files_are_preserved_without_waiting_for_a_user_to_open_them()
    {
        var entry = await Store.BeginAsync(new("arquivo antigo.pdf", "application/pdf", 4, "marketing"), Owner, default);
        await Store.AppendAsync(entry.Id, 0, new MemoryStream([1, 2, 3, 4]), Owner, default); await Store.CompleteAsync(entry.Id, Owner, default);
        db.WorkspaceFileChunks.RemoveRange(db.WorkspaceFileChunks); db.StoredWorkspaceFiles.RemoveRange(db.StoredWorkspaceFiles); await db.SaveChangesAsync();
        var result = await Store.PreserveLegacyFilesAsync(default);
        Assert.Equal(1, result.Preserved); Assert.Equal(0, result.Missing);
        Directory.Delete(root, true);
        Assert.Equal(new byte[] { 1, 2, 3, 4 }, await File.ReadAllBytesAsync((await Store.DownloadAsync(entry.Id, Owner, default)).Path));
    }

    [Fact]
    public async Task Public_recruitment_uploads_remain_linked_to_the_correct_form_after_cache_loss()
    {
        var process = new WorkItem { Module = "admin", RecordType = "Processo seletivo", Title = "Seleção QA", Status = "Ativo", CreatedBy = Owner.Email };
        db.WorkItems.Add(process); await db.SaveChangesAsync();
        var publicActor = new ActorContext("public-upload:token-test", "Envio público", "Público", "", [new("admin", true, true, true, false, false)]);
        var entry = await Store.BeginAsync(new("Currículo.pdf", "application/pdf", 4, "admin", process.Id), publicActor, default);
        await Store.AppendAsync(entry.Id, 0, new MemoryStream([1, 2, 3, 4]), publicActor, default);
        Directory.Delete(root, true);
        await Store.CompleteAsync(entry.Id, publicActor, default);
        Assert.Equal(entry.Id, (await Store.RequireRecruitmentFileAsync(process.Id, "/api/workspace-files/" + entry.Id, default)).Id);
        await Assert.ThrowsAsync<DomainException>(() => Store.RequireRecruitmentFileAsync(Guid.NewGuid(), "/api/workspace-files/" + entry.Id, default));
        var viewer = Owner with { Permissions = [new("admin", true, true, true, true, true)] };
        Assert.Equal(new byte[] { 1, 2, 3, 4 }, await File.ReadAllBytesAsync((await Store.DownloadAsync(entry.Id, viewer, default)).Path));
    }

    [Fact]
    public async Task Restores_the_original_name_type_and_exact_bytes_after_the_entire_disk_cache_is_lost()
    {
        var bytes = new byte[9 * 1024 * 1024 + 13]; Random.Shared.NextBytes(bytes);
        var store = Store;
        var entry = await store.BeginAsync(new("Currículo João.pdf", "application/pdf", bytes.Length, "marketing"), Owner, default);
        await store.AppendAsync(entry.Id, 0, new MemoryStream(bytes), Owner, default);
        await store.CompleteAsync(entry.Id, Owner, default);
        await store.CompleteAsync(entry.Id, Owner, default);
        Assert.Single(db.StoredWorkspaceFiles);
        Assert.Equal(2, await db.WorkspaceFileChunks.CountAsync());
        var metadata = Path.Combine(root, entry.Id.ToString("N") + ".json");
        await File.WriteAllTextAsync(metadata, "{interrompido");
        Assert.Equal(bytes, await File.ReadAllBytesAsync((await Store.DownloadAsync(entry.Id, Owner, default)).Path));
        await File.WriteAllTextAsync(metadata, System.Text.Json.JsonSerializer.Serialize(entry with { Complete = false }));
        Assert.True((await Store.DownloadAsync(entry.Id, Owner, default)).File.Complete);
        Directory.Delete(root, true);
        var other = Owner with { Email = "other@test.local" };
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => Store.DownloadAsync(entry.Id, other, default))).StatusCode);
        var (file, path) = await Store.DownloadAsync(entry.Id, Owner, default);
        Assert.Equal("Currículo João.pdf", file.Name); Assert.Equal("application/pdf", file.ContentType);
        Assert.Equal(bytes.Length, file.Size);
        Assert.Equal(bytes, await File.ReadAllBytesAsync(path));
        Assert.EndsWith(".bin", path);
    }

    [Fact]
    public async Task Preserves_legacy_disk_only_files_on_authorized_read_and_reports_missing_originals()
    {
        var store = Store;
        var entry = await store.BeginAsync(new("contrato.pdf", "application/pdf", 4, "marketing"), Owner, default);
        await store.AppendAsync(entry.Id, 0, new MemoryStream([1, 2, 3, 4]), Owner, default);
        await store.CompleteAsync(entry.Id, Owner, default);
        db.WorkspaceFileChunks.RemoveRange(db.WorkspaceFileChunks);
        db.StoredWorkspaceFiles.RemoveRange(db.StoredWorkspaceFiles);
        await db.SaveChangesAsync();
        await Store.DownloadAsync(entry.Id, Owner, default);
        Assert.True((await db.StoredWorkspaceFiles.SingleAsync()).Complete);
        Directory.Delete(root, true);
        Assert.Equal(new byte[] { 1, 2, 3, 4 }, await File.ReadAllBytesAsync((await Store.DownloadAsync(entry.Id, Owner, default)).Path));
        var lost = await store.BeginAsync(new("perdido.pdf", "application/pdf", 1, "marketing"), Owner, default);
        await store.AppendAsync(lost.Id, 0, new MemoryStream([7]), Owner, default); await store.CompleteAsync(lost.Id, Owner, default);
        db.WorkspaceFileChunks.RemoveRange(db.WorkspaceFileChunks.Where(chunk => chunk.FileId == lost.Id));
        db.StoredWorkspaceFiles.Remove(await db.StoredWorkspaceFiles.SingleAsync(file => file.Id == lost.Id));
        await db.SaveChangesAsync();
        File.Delete(Path.Combine(root, lost.Id.ToString("N") + ".bin"));
        Assert.Equal(404, (await Assert.ThrowsAsync<DomainException>(() => Store.DownloadAsync(lost.Id, Owner, default))).StatusCode);
    }
    public void Dispose() { db.Dispose(); if (Directory.Exists(root)) Directory.Delete(root, true); }
}
