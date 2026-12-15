using Dontus.Operations.Application;
using Dontus.Operations.Domain;
using Dontus.Operations.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace Dontus.Operations.Tests;

public sealed class CancellationReasonTests
{
    private static readonly ActorContext Manager = new("gestor@test.local", "Gestor", "Administrador", "Operação", [], FullAccess: true);

    [Fact]
    public async Task Catalog_exposes_previous_names_after_renaming_a_cancellation_reason()
    {
        await using var db = CreateContext();
        var service = new OperationsService(db);
        var id = await service.SaveCustomerCatalogAsync(null, "cancellationReason", "🔄 Troca de software", null, true, Manager);
        await service.SaveCustomerCatalogAsync(id, "cancellationReason", "Mudança de sistema", null, false, Manager);

        var reader = Manager with { FullAccess = false, Permissions = [new EffectivePermission("cancellations", true, false, false, false, false)] };
        var catalog = Assert.Single((await service.GetCustomerModuleAsync(reader)).Catalogs);
        Assert.Equal(id, catalog.Id);
        Assert.False(catalog.Active);
        Assert.Equal("Mudança de sistema", catalog.Name);
        Assert.Equal("🔄 Troca de software", Assert.Single(catalog.PreviousNames!));
        var duplicate = await Assert.ThrowsAsync<DomainException>(() =>
            service.SaveCustomerCatalogAsync(null, "cancellationReason", "Troca de software", null, true, Manager));
        Assert.Equal(409, duplicate.StatusCode);
    }

    [Fact]
    public async Task Catalog_rejects_a_second_cancellation_reason_differing_only_by_emoji()
    {
        await using var db = CreateContext();
        var service = new OperationsService(db);
        var id = await service.SaveCustomerCatalogAsync(null, "cancellationReason", "🔄 Mudança de sistema", null, true, Manager);
        var duplicate = await Assert.ThrowsAsync<DomainException>(() =>
            service.SaveCustomerCatalogAsync(null, "cancellationReason", "mudança de sistema", null, true, Manager));
        Assert.Equal(409, duplicate.StatusCode);
        await service.SaveCustomerCatalogAsync(id, "cancellationReason", "Mudança de sistema", null, true, Manager);
        Assert.Single(await db.CustomerCatalogOptions.ToListAsync());
    }

    private static OperationsDbContext CreateContext() => new(
        new DbContextOptionsBuilder<OperationsDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);
}
