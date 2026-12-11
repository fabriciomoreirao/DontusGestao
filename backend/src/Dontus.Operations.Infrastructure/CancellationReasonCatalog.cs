using System.Text;
using System.Text.RegularExpressions;
using Dontus.Operations.Application;
using Dontus.Operations.Domain;
using Microsoft.EntityFrameworkCore;

namespace Dontus.Operations.Infrastructure;

internal static partial class CancellationReasonCatalog
{
    internal const string Key = "cancellationReason";

    internal static async Task AddPreviousNamesAsync(
        OperationsDbContext db, List<CustomerCatalogOptionDto> entries, CancellationToken ct)
    {
        var ids = entries.Where(entry => entry.Catalog == Key).Select(entry => entry.Id.ToString()).ToArray();
        if (ids.Length == 0) return;

        // Catalog edits already record the option ID and name in audit, including edits made before reasonId existed.
        var edits = await db.AuditEvents.AsNoTracking()
            .Where(entry => entry.Resource == "customerCatalog" && ids.Contains(entry.ResourceId) &&
                (entry.Action == "Create" || entry.Action == "Update"))
            .Select(entry => new { entry.ResourceId, entry.DetailsJson })
            .ToListAsync(ct);
        var namesById = edits
            .Select(entry => new { entry.ResourceId, Detail = CommissionConfirmationService.Detail(entry.DetailsJson) })
            .ToLookup(entry => entry.ResourceId, entry => entry.Detail);

        for (var index = 0; index < entries.Count; index++)
        {
            var entry = entries[index];
            if (entry.Catalog != Key) continue;
            var names = namesById[entry.Id.ToString()]
                .SelectMany(edit => new[]
                {
                    CommissionConfirmationService.Text(edit, "Name"),
                    CommissionConfirmationService.Text(edit, "PreviousName"),
                })
                .Where(name => !string.IsNullOrWhiteSpace(name) && name != entry.Name)
                .Distinct(StringComparer.Ordinal)
                .ToArray();
            if (names.Length > 0) entries[index] = entry with { PreviousNames = names };
        }
    }

    internal static async Task<bool> IsDuplicateAsync(
        OperationsDbContext db, IQueryable<CustomerCatalogOption> options, string name, CancellationToken ct)
    {
        var key = NormalizeName(name);
        var entries = await options.Select(option => new CustomerCatalogOptionDto(
            option.Id, option.Catalog, option.Name, option.Description, option.Active)).ToListAsync(ct);
        if (entries.Any(option => NormalizeName(option.Name) == key)) return true;

        await AddPreviousNamesAsync(db, entries, ct);
        return entries.Any(option => option.PreviousNames?.Any(previous => NormalizeName(previous) == key) == true);
    }

    private static string NormalizeName(string name)
    {
        var text = LeadingSymbols().Replace(name, "").Normalize(NormalizationForm.FormD);
        var key = Whitespace().Replace(Diacritics().Replace(text, "").Trim(), " ").ToLowerInvariant();
        return key == "financeiro" ? "problemas financeiros" : key;
    }

    [GeneratedRegex(@"^(?:[0-9#*]\uFE0F?\u20E3|[^\p{L}\p{N}])+")]
    private static partial Regex LeadingSymbols();
    [GeneratedRegex(@"\p{M}")]
    private static partial Regex Diacritics();
    [GeneratedRegex(@"\s+")]
    private static partial Regex Whitespace();
}
