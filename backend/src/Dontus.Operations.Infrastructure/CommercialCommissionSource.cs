using System.Globalization;
using System.Text;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Dontus.Operations.Domain;
using Microsoft.EntityFrameworkCore;
using static Dontus.Operations.Infrastructure.CommissionConfirmationService;

namespace Dontus.Operations.Infrastructure;

internal static partial class CommercialCommissionSource
{
    internal static string Normalize(string value) => Regex.Replace(string.Concat(value.Normalize(NormalizationForm.FormD).Where(c => CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark)).Trim().ToLowerInvariant(), @"\s+", " ");
    internal static bool Won(WorkItem item, IReadOnlyList<CustomerCatalogOption> funnels, JsonObject? parsed = null)
    {
        var detail = parsed ?? Detail(item.Description);
        if (item.Module != "commercial" || Text(detail, "kind") == "directSale" || Regex.IsMatch(Normalize(item.RecordType), "reten|qualifica|configura")
            || Regex.IsMatch(Normalize(Text(detail, "flow") + " " + Text(detail, "crmFlow")), "retention|retencao|qualification|qualificacao")) return false;
        var stage = Text(detail, "stage") is { Length: > 0 } name ? name : item.Status;
        var funnel = funnels.FirstOrDefault(x => x.Name == Text(detail, "funnel"));
        if (funnel is not null)
        {
            var definition = Detail(funnel.Description);
            if (Text(definition, "f") is "q" or "r" || Regex.IsMatch(Normalize(Text(definition, "functionality")), "reten|qualifica")) return false;
            if (definition["s"] is JsonArray compact)
                foreach (var row in compact.OfType<JsonArray>().Where(row => row.Count >= 3 && row[0]?.ToString() == stage)) return row[2]?.ToString() is "1" or "true";
            if (definition["stages"] is JsonArray stages)
                foreach (var row in stages.OfType<JsonObject>().Where(row => Text(row, "name") == stage)) return Text(row, "won") == "true";
        }
        return Regex.IsMatch(Normalize(stage), "ganho|vendid|fechad|contrat|conclu");
    }
    internal static DateOnly? Date(WorkItem item, JsonObject? parsed = null) { var d = parsed ?? Detail(item.Description); return CsJourneyTimeline.ReadDate(Text(d, "wonAt") is { Length: > 0 } won ? won : Text(d, "closedAt") is { Length: > 0 } closed ? closed : Text(d, "saleDate") is { Length: > 0 } sale ? sale : item.UpdatedAt.ToString("O")); }
    internal static string Seller(WorkItem item, JsonObject? parsed = null) => Text(parsed ?? Detail(item.Description), "seller") is { Length: > 0 } seller ? seller : item.Owner;
    internal static long Value(WorkItem item, JsonObject? parsed = null)
    {
        if (item.AmountCents > 0) return item.AmountCents;
        return ((parsed ?? Detail(item.Description))["products"] as JsonArray ?? []).OfType<JsonObject>().Sum(ProductValue);
    }
    internal static long ProductValue(JsonObject product)
    {
        decimal Number(string key) => decimal.TryParse(Text(product, key), NumberStyles.Number, CultureInfo.InvariantCulture, out var n) ? n : 0;
        var unit = product.ContainsKey("unitValue") ? Number("unitValue") : Number("value");
        return checked((long)decimal.Round(Math.Max(0, unit) * Math.Max(1, Number("quantity")) * 100, 0, MidpointRounding.AwayFromZero));
    }
    internal static async Task SynchronizeWinAsync(OperationsDbContext db, WorkItem item, string? previousDescription, CancellationToken ct)
    {
        if (item.Module != "commercial") return;
        var funnels = await db.CustomerCatalogOptions.AsNoTracking().Where(x => x.Catalog == "funnelStage").ToListAsync(ct);
        var detail = Detail(item.Description);
        if (Won(item, funnels)) detail["wonAt"] = Text(Detail(previousDescription ?? "{}"), "wonAt") is { Length: > 0 } before ? before : Text(detail, "wonAt") is { Length: > 0 } stamp ? stamp : DateTimeOffset.UtcNow.ToString("O");
        else detail.Remove("wonAt");
        item.Description = detail.ToJsonString();
    }
    internal static async Task<long> PrepareAsync(OperationsDbContext db, JsonObject detail, CancellationToken ct, Calculation? calculation = null)
        => (calculation ?? await LoadCalculationAsync(db, ct)).Prepare(detail);

    internal static bool RequiresValidation(WorkItem item)
    {
        var detail = Detail(item.Description);
        return item.Module == "commissions" && Text(detail, "scope") == "commercial" && Text(detail, "manual") != "true" && Text(detail, "decision") == "approved"
            && detail["ruleSnapshot"] is JsonObject rule && rule["salesTiers"] is JsonArray;
    }
    internal static async Task ValidateDecisionAsync(OperationsDbContext db, WorkItem item, CancellationToken ct, Calculation? calculation = null)
    {
        var detail = Detail(item.Description);
        if (item.Module != "commissions" || Text(detail, "scope") != "commercial" || Text(detail, "manual") == "true" || Text(detail, "decision") != "approved"
            || detail["ruleSnapshot"] is not JsonObject rule || rule["salesTiers"] is not JsonArray tiers) return;
        var originalSale = Cents(detail, "saleValueCents"); var originalMonth = Text(detail, "competence"); var originalEmployee = Text(detail, "employeeName");
        var total = await PrepareAsync(db, detail, ct, calculation);
        using var json = System.Text.Json.JsonDocument.Parse(tiers.ToJsonString());
        var rate = CommissionSalesBands.Select(CommissionSalesBands.Parse(json.RootElement), total).Percentage;
        var offset = Cents(detail, "commissionOffsetCents"); var sale = Cents(detail, "saleValueCents");
        var expected = checked((long)(decimal.Round((offset + sale) * rate / 100, 0, MidpointRounding.AwayFromZero) - decimal.Round(offset * rate / 100, 0, MidpointRounding.AwayFromZero)));
        if (originalSale != sale || item.AmountCents != expected || originalMonth != Text(detail, "competence") || Normalize(originalEmployee) != Normalize(Text(detail, "employeeName")))
            throw new DomainException("O total mensal de vendas mudou. Revise a aprovação das comissões comerciais antes de gerar ou assinar o relatório.", 409);
    }
}
