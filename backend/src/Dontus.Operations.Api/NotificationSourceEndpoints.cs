using System.Security.Cryptography;
using System.Text.Json;
using Dontus.Operations.Application;
using Dontus.Operations.Infrastructure;

public static class NotificationSourceEndpoints
{
    private static readonly string[] SourceFields =
    [
        "user", "items", "customers", "access", "waitingQueueDirectory",
        "noticesModule", "agendaModule", "suggestionModule", "internalChatModule",
    ];

    public static void MapNotificationSource(this WebApplication app)
    {
        app.MapGet("/api/operations/notification-source", async (
            HttpContext context, IAccessControlService access, OperationsWorkspaceCache workspace,
            RealtimeBroker realtime, CancellationToken ct) =>
        {
            var identity = context.User.ToIdentity();
            var actor = await access.ResolveActorAsync(identity, ct);
            string Revision(string cursor) => "\"" + Convert.ToHexString(SHA256.HashData(
                JsonSerializer.SerializeToUtf8Bytes(new { identity.SessionId, actor, cursor }))) + "\"";

            context.Response.Headers.CacheControl = "private, no-store";
            if (realtime.Available && context.Request.Headers.IfNoneMatch == Revision(realtime.Cursor))
                return Results.StatusCode(StatusCodes.Status304NotModified);

            var cached = await workspace.GetAsync(identity, actor, ct: ct);
            if (realtime.Available)
                context.Response.Headers.ETag = Revision(cached.Cursor);
            using var document = JsonDocument.Parse(cached.Json);
            var root = document.RootElement;
            var source = SelectFields(root, SourceFields);
            if (root.TryGetProperty("taskModule", out var tasks) && tasks.ValueKind == JsonValueKind.Object)
            {
                var taskSource = SelectFields(tasks, ["notifications", "collaborators"]);
                if (tasks.TryGetProperty("tasks", out var taskRows))
                    taskSource["tasks"] = taskRows.EnumerateArray()
                        .Select(task => SelectFields(task, ["id", "assigneeUserId", "assigneeName", "protocol", "title", "customerName", "customerCode"]))
                        .ToArray();
                source["taskModule"] = taskSource;
            }
            return Results.Ok(source);
        }).RequireAuthorization().RequireRateLimiting("operations");
    }

    private static Dictionary<string, object> SelectFields(JsonElement value, string[] keys)
    {
        var result = new Dictionary<string, object>(StringComparer.Ordinal);
        foreach (var key in keys)
            if (value.TryGetProperty(key, out var field)) result[key] = field.Clone();
        return result;
    }
}
