using Dontus.Operations.Domain;
using Microsoft.EntityFrameworkCore;
using static Dontus.Operations.Infrastructure.CommissionConfirmationService;

namespace Dontus.Operations.Infrastructure;

/// <summary>
/// O formulário da LIA vale por cliente (ID Dontus), não por card: um mesmo cliente
/// pode ganhar mais de um card (inserção manual, CRM, fila, cancelamentos) e o link
/// respondido em um deles deve valer para os demais.
/// </summary>
internal static class LiaClientFormLinks
{
    internal static string ClientId(string? description) => Text(Detail(description ?? "{}"), "clientId").Trim();

    /// <summary>Cards LIA do mesmo ID Dontus, incluindo o próprio. Sem ID, só o próprio card.</summary>
    internal static async Task<IReadOnlyList<Guid>> SameClientItemIdsAsync(OperationsDbContext db, Guid workItemId, CancellationToken ct)
    {
        var description = await db.WorkItems.AsNoTracking().Where(x => x.Id == workItemId).Select(x => x.Description).SingleOrDefaultAsync(ct);
        var clientId = ClientId(description);
        if (clientId.Length == 0) return [workItemId];
        var candidates = await db.WorkItems.AsNoTracking()
            .Where(x => x.Module == "lia" && x.Description.Contains(clientId))
            .Select(x => new { x.Id, x.Description }).ToListAsync(ct);
        return candidates.Where(x => ClientId(x.Description) == clientId).Select(x => x.Id)
            .Append(workItemId).Distinct().ToList();
    }

    internal static async Task<bool> HasRequestAsync(OperationsDbContext db, Guid workItemId, CancellationToken ct)
    {
        var ids = await SameClientItemIdsAsync(db, workItemId, ct);
        return await db.LiaFormRequests.AnyAsync(x => ids.Contains(x.WorkItemId), ct);
    }
}
