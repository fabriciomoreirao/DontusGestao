using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Nodes;
using Dontus.Operations.Application;
using Microsoft.EntityFrameworkCore;

namespace Dontus.Operations.Infrastructure;

/// <summary>
/// Move arquivos antigos que ficaram gravados em base64 dentro do JSON dos registros
/// (comentários no formato <c>[[DONTUS_FILES:[...]]]</c>) para o armazenamento de anexos,
/// trocando o conteúdo pelo link <c>/api/workspace-files/{id}</c>. Comentários novos já
/// sobem pelo armazenamento; isto só limpa o legado, que deixava cada salvamento do card
/// reenviar e reprocessar megabytes de imagem.
/// </summary>
public sealed class InlineCommentFileExtraction(OperationsDbContext db, WorkspaceFileStorage storage)
{
    private const string Marker = "[[DONTUS_FILES:";
    private const string WorkspacePrefix = "/api/workspace-files/";
    private static readonly JsonSerializerOptions Output = new() { Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping };

    public sealed record Result(int Records, int Files, long BytesBefore, long BytesAfter, int Skipped, bool DryRun);

    public async Task<Result> RunAsync(IReadOnlyCollection<string> modules, bool dryRun, CancellationToken ct)
    {
        var actor = new ActorContext("maintenance:inline-files", "Manutenção de anexos", "Maintenance", "", [], FullAccess: true);
        var ids = await db.WorkItems.AsNoTracking()
            .Where(item => modules.Contains(item.Module) && item.Description.Contains(";base64,") && item.Description.Contains(Marker))
            .Select(item => item.Id).ToListAsync(ct);
        int records = 0, files = 0, skipped = 0;
        long before = 0, after = 0;
        foreach (var id in ids)
        {
            ct.ThrowIfCancellationRequested();
            var item = await db.WorkItems.SingleAsync(entry => entry.Id == id, ct);
            JsonNode? root;
            try { root = JsonNode.Parse(item.Description); }
            catch (JsonException) { skipped++; continue; }
            if (root is null) { skipped++; continue; }
            var moved = 0;
            var changed = await RewriteAsync(root, async (name, type, bytes) =>
            {
                moved++;
                if (dryRun) return WorkspacePrefix + Guid.Empty;
                var entry = await storage.BeginAsync(new WorkspaceUpload(name, type, bytes.Length, item.Module, item.Id), actor, ct);
                await storage.AppendAsync(entry.Id, 0, new MemoryStream(bytes), actor, ct);
                await storage.CompleteAsync(entry.Id, actor, ct);
                return WorkspacePrefix + entry.Id;
            });
            if (!changed) continue;
            var description = root.ToJsonString(Output);
            records++;
            files += moved;
            before += item.Description.Length;
            after += description.Length;
            if (dryRun) { db.Entry(item).State = EntityState.Detached; continue; }
            item.Description = description;
            // Abas abertas com a versão antiga recebem conflito em vez de regravar as imagens em base64.
            item.Version++;
            await db.SaveChangesAsync(ct);
            db.Entry(item).State = EntityState.Detached;
        }
        return new Result(records, files, before, after, skipped, dryRun);
    }

    private static async Task<bool> RewriteAsync(JsonNode node, Func<string, string, byte[], Task<string>> store)
    {
        var changed = false;
        switch (node)
        {
            case JsonObject obj:
                foreach (var key in obj.Select(pair => pair.Key).ToArray())
                {
                    var child = obj[key];
                    if (child is JsonValue value && value.TryGetValue<string>(out var text))
                    {
                        var rewritten = await RewriteCommentAsync(text, store);
                        if (rewritten is not null) { obj[key] = rewritten; changed = true; }
                    }
                    else if (child is not null && await RewriteAsync(child, store)) changed = true;
                }
                break;
            case JsonArray array:
                for (var index = 0; index < array.Count; index++)
                {
                    var child = array[index];
                    if (child is JsonValue value && value.TryGetValue<string>(out var text))
                    {
                        var rewritten = await RewriteCommentAsync(text, store);
                        if (rewritten is not null) { array[index] = rewritten; changed = true; }
                    }
                    else if (child is not null && await RewriteAsync(child, store)) changed = true;
                }
                break;
        }
        return changed;
    }

    private static string? Text(JsonNode? node) => node is JsonValue value && value.TryGetValue<string>(out var text) ? text : null;

    /// <summary>Mesmo formato que lib/comment-files.ts (splitComment/joinComment).</summary>
    private static async Task<string?> RewriteCommentAsync(string text, Func<string, string, byte[], Task<string>> store)
    {
        var index = text.LastIndexOf(Marker, StringComparison.Ordinal);
        if (index < 0 || !text.EndsWith("]]", StringComparison.Ordinal) || !text.Contains(";base64,", StringComparison.Ordinal)) return null;
        JsonArray? list;
        try { list = JsonNode.Parse(text[(index + Marker.Length)..^2]) as JsonArray; }
        catch (JsonException) { return null; }
        if (list is null) return null;
        var changed = false;
        foreach (var file in list.OfType<JsonObject>())
        {
            var url = Text(file["dataUrl"]);
            if (url is null || !url.StartsWith("data:", StringComparison.Ordinal)) continue;
            var comma = url.IndexOf(',');
            if (comma < 0 || !url[..comma].EndsWith(";base64", StringComparison.Ordinal)) continue;
            byte[] bytes;
            try { bytes = Convert.FromBase64String(url[(comma + 1)..]); }
            catch (FormatException) { continue; }
            if (bytes.Length == 0) continue;
            var name = Text(file["name"]) is { Length: > 0 } given ? given : "anexo";
            var type = Text(file["type"]) is { Length: > 0 } mime ? mime : url[5..(comma - 7)];
            file["dataUrl"] = await store(name, type, bytes);
            file["size"] = bytes.Length;
            changed = true;
        }
        return changed ? text[..index] + Marker + list.ToJsonString(Output) + "]]" : null;
    }
}
