using System.Globalization;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Dontus.Operations.Domain;
using Microsoft.EntityFrameworkCore;
using static Dontus.Operations.Infrastructure.CommissionConfirmationService;

namespace Dontus.Operations.Infrastructure;

internal static partial class CommercialCommissionSource
{
    internal sealed record EmployeeReference(Guid Id, string DisplayName);
    internal sealed record CustomerReference(Guid Id, string TradeName, string LegalName, string Status);

    // One fresh calculation per operation: reuse reads within a report, never between requests.
    internal sealed class Calculation
    {
        private sealed record Sale(WorkItem Item, JsonObject Detail, bool Won, bool Eligible, DateOnly? Day, string Seller)
        {
            private long? value;
            public long Value => value ??= CommercialCommissionSource.Value(Item, Detail);
        }
        private readonly Dictionary<Guid, Sale> sales = [];
        private readonly Dictionary<string, EmployeeReference> employees = [];
        private readonly Dictionary<(string Seller, string Month), SaleGroup> groups = [];

        private sealed class SaleGroup(Sale[] sales)
        {
            private readonly string[] ids = sales.Select(sale => sale.Item.Id.ToString()).ToArray();
            private long[]? sums;
            private long[] Sums => sums ??= PrefixSums(sales);
            public long Total => Sums[^1];
            public long Before(Guid id)
            {
                var position = Array.BinarySearch(ids, id.ToString(), StringComparer.Ordinal);
                return Sums[position < 0 ? ~position : position];
            }
            private static long[] PrefixSums(Sale[] sales)
            {
                var sums = new long[sales.Length + 1];
                for (var i = 0; i < sales.Length; i++) sums[i + 1] = checked(sums[i] + sales[i].Value);
                return sums;
            }
        }

        internal Calculation(IReadOnlyList<WorkItem> items, IReadOnlyList<CustomerCatalogOption> funnels,
            IReadOnlyList<EmployeeReference> users, IReadOnlyList<CustomerReference> customers)
        {
            foreach (var user in users) employees.TryAdd(Normalize(user.DisplayName), user);
            var byId = new Dictionary<Guid, (CustomerReference Customer, int Index)>();
            var byName = new Dictionary<string, (CustomerReference Customer, int Index)>();
            for (var i = 0; i < customers.Count; i++)
            {
                var customer = customers[i];
                byId.TryAdd(customer.Id, (customer, i));
                byName.TryAdd(Normalize(customer.TradeName), (customer, i));
                byName.TryAdd(Normalize(customer.LegalName), (customer, i));
            }
            foreach (var item in items)
            {
                var detail = Detail(item.Description);
                (CustomerReference Customer, int Index)? first = null;
                if (item.CustomerId.HasValue && byId.TryGetValue(item.CustomerId.Value, out var byIdentifier)) first = byIdentifier;
                if (byName.TryGetValue(Normalize(item.CustomerName), out var byTitle) && (first is null || byTitle.Index < first.Value.Index)) first = byTitle;
                var state = Normalize(item.Status + " " + first?.Customer.Status);
                var eligible = state.Contains("cancel") || !Regex.IsMatch(state, "inativ|deslig|perdid|sem sucesso|nao convertido");
                sales[item.Id] = new(item, detail, Won(item, funnels, detail), eligible, Date(item, detail), Seller(item, detail));
            }
            foreach (var group in sales.Values.Where(sale => sale.Won && sale.Eligible && sale.Day.HasValue)
                .GroupBy(sale => (Normalize(sale.Seller), sale.Day!.Value.ToString("yyyy-MM", CultureInfo.InvariantCulture))))
                groups[group.Key] = new(group.OrderBy(sale => sale.Item.Id.ToString(), StringComparer.Ordinal).ToArray());
        }

        internal long Prepare(JsonObject detail)
        {
            if (!Guid.TryParse(Text(detail, "sourceId"), out var id)) throw new DomainException("Vincule a comissão a uma venda do CRM Comercial.");
            if (!sales.TryGetValue(id, out var source)) throw new DomainException("Venda não encontrada no CRM Comercial.");
            if (!source.Won) throw new DomainException("A comissão comercial exige um card marcado como Ganho no CRM Comercial.");
            var day = source.Day ?? throw new DomainException("Informe uma data de ganho válida.");
            if (day > CsJourneyTimeline.ReadDate(DateTimeOffset.UtcNow.ToString("O"))) throw new DomainException("A data do ganho não pode estar no futuro.");
            var month = day.ToString("yyyy-MM", CultureInfo.InvariantCulture);
            employees.TryGetValue(Normalize(source.Seller), out var user);
            detail["employeeName"] = source.Seller;
            detail["employeeId"] = user?.Id.ToString() ?? "";
            detail["competence"] = month;
            detail["routedAt"] = $"{day:yyyy-MM-dd}T00:00:00-03:00";
            if (!source.Eligible && Text(detail, "decision") != "rejected") throw new DomainException("O cliente não atende às condições de comissionamento.");
            groups.TryGetValue((Normalize(source.Seller), month), out var group);
            var total = group?.Total ?? 0;
            var offset = group?.Before(id) ?? 0;
            var value = source.Value;
            var key = Text(detail, "sourceKey").Split(':');
            if (key.Length == 2 && int.TryParse(key[1], out var index) && source.Detail["products"] is JsonArray products && index >= 0 && index < products.Count && products[index] is JsonObject product)
            { value = ProductValue(product); offset += products.Take(index).OfType<JsonObject>().Sum(ProductValue); }
            detail["monthlySalesCents"] = total;
            detail["saleValueCents"] = value;
            detail["commissionOffsetCents"] = offset;
            return total;
        }
    }

    internal static async Task<Calculation> LoadCalculationAsync(OperationsDbContext db, CancellationToken ct)
    {
        var sales = await db.WorkItems.AsNoTracking().Where(item => item.Module == "commercial").ToListAsync(ct);
        var funnels = await db.CustomerCatalogOptions.AsNoTracking().Where(option => option.Catalog == "funnelStage").ToListAsync(ct);
        var users = await db.Users.AsNoTracking().Select(user => new EmployeeReference(user.Id, user.DisplayName)).ToListAsync(ct);
        var customers = await db.Customers.AsNoTracking().Select(customer => new CustomerReference(customer.Id, customer.TradeName, customer.LegalName, customer.Status)).ToListAsync(ct);
        return new(sales, funnels, users, customers);
    }
}
