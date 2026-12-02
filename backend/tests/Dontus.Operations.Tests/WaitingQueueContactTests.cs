using System.Text.Json.Nodes;
using Dontus.Operations.Application;
using Dontus.Operations.Domain;
using Dontus.Operations.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace Dontus.Operations.Tests;

public sealed class WaitingQueueContactTests
{
    private static OperationsDbContext Context() => new(new DbContextOptionsBuilder<OperationsDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);
    private static ActorContext Actor(bool destination = true, bool edit = true) => new("queue@test", "Pessoa Teste", "Colaborador", "Suporte",
        [new("waitingQueue", true, false, edit, false, false), new("lia", true, destination, false, false, false)]);
    private static async Task<(WorkItem source, AppUser user)> Seed(OperationsDbContext db, bool linked)
    {
        var department = new TaskDepartment { Name = "Suporte", Description = linked ? "[[dontus-fila:linked]]" : "" };
        var user = new AppUser { Email = "queue@test", DisplayName = "Pessoa Teste", Department = department.Name, CreatedBy = "teste" };
        var source = new WorkItem { Module = "waitingQueue", RecordType = "Encaminhamento", Title = "Clínica da fila", CustomerName = "Clínica", Owner = "Fila compartilhada", Status = "Novo", CreatedBy = "teste",
            Description = new JsonObject { ["kind"] = "waitingQueue", ["state"] = "waiting", ["departmentId"] = department.Id.ToString(), ["clientId"] = "123456", ["queueMode"] = "conventional" }.ToJsonString() };
        db.TaskDepartments.Add(department); db.Users.Add(user); db.WorkItems.Add(source); await db.SaveChangesAsync(); return (source, user);
    }
    private static CreateWorkItemCommand Destination() => new("lia", "Acompanhamento LIA", "Cliente", null, "Cliente", "Pessoa Teste", "Suporte", "Média", null, null, 0,
        "{\"kind\":\"liaJourney\",\"clientId\":\"123456\"}", [], null, null);

    [Fact]
    public async Task Linked_department_configuration_overrides_legacy_record_mode_and_retries_do_not_duplicate_destination()
    {
        await using var db = Context(); var (source, user) = await Seed(db, true);
        var service = new WaitingQueueContactService(db, new OperationsService(db));
        var id = await service.ContactAsync(source.Id, source.Version, user.Id, "lia", Destination(), Actor());
        Assert.Equal(id, await service.ContactAsync(source.Id, source.Version, user.Id, "lia", Destination(), Actor()));
        var destination = Assert.Single(db.WorkItems.Where(item => item.Module == "lia"));
        Assert.Equal(source.Id, destination.OriginId); Assert.Equal(source.Title, destination.Title);
        var updated = JsonNode.Parse((await db.WorkItems.SingleAsync(item => item.Id == source.Id)).Description)!;
        Assert.Equal("linked", updated["queueMode"]!.ToString()); Assert.Equal("contacted", updated["state"]!.ToString());
        Assert.Equal(id.ToString(), updated["linkedWorkItemId"]!.ToString());
    }
    [Fact]
    public async Task Invalid_destination_or_missing_permission_does_not_mark_the_queue_as_contacted()
    {
        await using var db = Context(); var (source, user) = await Seed(db, true);
        var service = new WaitingQueueContactService(db, new OperationsService(db));
        await Assert.ThrowsAsync<DomainException>(() => service.ContactAsync(source.Id, source.Version, user.Id, "", null, Actor()));
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.ContactAsync(source.Id, source.Version, user.Id, "lia", Destination(), Actor(false)))).StatusCode);
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.ContactAsync(source.Id, source.Version, user.Id, "lia", Destination(), Actor(edit: false)))).StatusCode);
        Assert.Equal(409, (await Assert.ThrowsAsync<DomainException>(() => service.ContactAsync(source.Id, 999, user.Id, "lia", Destination(), Actor()))).StatusCode);
        Assert.Empty(db.WorkItems.Where(item => item.Module == "lia"));
        Assert.Equal("waiting", JsonNode.Parse((await db.WorkItems.SingleAsync(item => item.Id == source.Id)).Description)!["state"]!.ToString());
    }
    [Fact]
    public async Task Conventional_department_keeps_contact_without_destination_and_rejects_other_sector_responsible()
    {
        await using var db = Context(); var (source, user) = await Seed(db, false);
        var other = new AppUser { Email = "other@test", DisplayName = "Outro", Department = "Comercial", CreatedBy = "teste" }; db.Users.Add(other); await db.SaveChangesAsync();
        var service = new WaitingQueueContactService(db, new OperationsService(db));
        await Assert.ThrowsAsync<DomainException>(() => service.ContactAsync(source.Id, source.Version, other.Id, "", null, Actor()));
        await Assert.ThrowsAsync<DomainException>(() => service.ContactAsync(source.Id, source.Version, user.Id, "lia", Destination(), Actor()));
        Assert.Equal(source.Id, await service.ContactAsync(source.Id, source.Version, user.Id, "", null, Actor()));
        Assert.Empty(db.WorkItems.Where(item => item.Module == "lia"));
        Assert.Equal("contacted", JsonNode.Parse((await db.WorkItems.SingleAsync(item => item.Id == source.Id)).Description)!["state"]!.ToString());
    }
}
