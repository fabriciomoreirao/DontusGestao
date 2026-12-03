using System.Text.Json.Nodes;
using Dontus.Operations.Application;
using Dontus.Operations.Domain;
using Dontus.Operations.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace Dontus.Operations.Tests;

public sealed class StrategicUnitNoticeTests
{
    private static OperationsDbContext Context() => new(new DbContextOptionsBuilder<OperationsDbContext>()
        .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);
    private static ActorContext Viewer => new("cs@test", "CS", "Colaborador", "CS", [new EffectivePermission("cs", true, false, false, false, false)]);
    private static ActorContext CommercialEditor => Viewer with { Permissions = [new EffectivePermission("commercial", true, false, true, false, false)] };
    private static Customer Customer() => new() { LegalName = "Clínica Teste", TradeName = "Unidade comercial", DocumentMasked = "123456", Notes = "Notas do cadastro", CreatedBy = "tests" };
    private static UpdateCustomerCommand LinkCommand(Guid customerId, Guid networkId, bool? training, string? observation) => new(
        Id: customerId, LegalName: null, TradeName: null, DocumentMasked: null, Segment: null,
        Owner: null, CsOwner: null, ClinicsCount: null, MonthlyRevenueCents: null,
        Strategic: true, StrategicNetworkId: networkId, Status: null, Project: null, ProductVersion: null,
        DueDay: null, Server: null, PaymentMethod: null, InvoiceCompany: null, GraceDays: null,
        DueDays: null, Subscription: null, Email: null, Phone: null, Website: null, Notes: null,
        Address: null, City: null, State: null, StrategicTrainingRequired: training, StrategicObservation: observation);
    private static WorkItem Network() => new()
    {
        Module = "cs",
        Title = "Rede",
        Status = "Ativo",
        RecordType = "Conta estratégica",
        CreatedBy = "tests",
        Description = """{"kind":"enterpriseNetwork","units":[{"id":"one","pendingFollowUp":true},{"id":"two","pendingFollowUp":true}],"history":[{"type":"Reunião","text":"Preservar"}]}"""
    };

    [Fact]
    public async Task Embedded_followup_evolves_and_finishes_without_creating_another_work_item()
    {
        await using var db = Context();
        var network = Network(); network.Owner = "CS"; db.Add(network); await db.SaveChangesAsync();
        var service = new OperationsService(db);
        var actor = Viewer with { Permissions = [new EffectivePermission("cs", true, false, true, false, false)] };
        foreach (var phase in new[] { "tracking", "conference", "finished" })
        {
            var document = JsonNode.Parse(network.Description)!;
            var unit = document["units"]![0]!;
            unit["followUp"] = new JsonObject
            {
                ["kind"] = "csJourney", ["track"] = "activation", ["phase"] = phase,
                ["featuresBase"] = new JsonArray("Agenda"), ["featuresActive"] = new JsonArray("Agenda"),
                ["follows"] = new JsonArray(new JsonObject { ["text"] = "Evolução preservada", ["createdAt"] = "2026-11-25T15:00:00Z" })
            };
            unit["followUpOwner"] = "CS";
            unit["status"] = phase == "finished" ? "Finalizado" : "Em acompanhamento";
            await service.UpdateWorkItemAsync(new(network.Id, network.Title, network.Owner, 0, document.ToJsonString(), null, null, network.Version), actor);
            Assert.Single(await db.WorkItems.ToArrayAsync());
            Assert.Equal(phase, JsonNode.Parse(network.Description)!["units"]![0]!["followUp"]!["phase"]!.ToString());
        }
        db.ChangeTracker.Clear();
        var saved = JsonNode.Parse((await db.WorkItems.SingleAsync()).Description)!;
        Assert.Equal("Finalizado", saved["units"]![0]!["status"]!.ToString());
        Assert.Equal("Evolução preservada", saved["units"]![0]!["followUp"]!["follows"]![0]!["text"]!.ToString());
    }

    [Fact]
    public async Task Opening_one_unit_persists_only_its_notice_and_does_not_create_an_interaction()
    {
        await using var db = Context();
        var network = Network(); db.Add(network); await db.SaveChangesAsync();
        var service = new OperationsService(db);
        await service.AcknowledgeStrategicUnitAsync(network.Id, "one", Viewer);
        var version = network.Version;
        await service.AcknowledgeStrategicUnitAsync(network.Id, "one", Viewer);
        Assert.Equal(version, network.Version);
        db.ChangeTracker.Clear();
        var saved = JsonNode.Parse((await db.WorkItems.SingleAsync()).Description)!;
        Assert.False(saved["units"]![0]!["pendingFollowUp"]!.GetValue<bool>());
        Assert.True(saved["units"]![1]!["pendingFollowUp"]!.GetValue<bool>());
        Assert.Single(saved["history"]!.AsArray());
        Assert.Equal("Preservar", saved["history"]![0]!["text"]!.ToString());
    }

    [Fact]
    public async Task Linking_a_customer_adds_a_unit_with_a_pending_notice()
    {
        await using var db = Context(); var network = Network(); db.Add(network); await db.SaveChangesAsync();
        var actor = Viewer with { Permissions = [new EffectivePermission("cs", true, true, false, false, false)] };
        var service = new OperationsService(db);
        var customerId = await service.CreateCustomerAsync(new CreateCustomerCommand(
            "Clínica Teste", "Unidade nova", "123456", null, null, null, 1, 0, true, network.Id,
            null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null), actor);
        db.ChangeTracker.Clear();
        var units = JsonNode.Parse((await db.WorkItems.SingleAsync()).Description)!["units"]!.AsArray();
        var unit = Assert.Single(units, entry => entry?["customerId"]?.ToString() == customerId.ToString());
        Assert.True(unit!["pendingFollowUp"]!.GetValue<bool>());
        Assert.Empty(unit["features"]!.AsArray());
    }

    [Fact]
    public async Task Notice_requires_cs_access_and_a_unit_from_the_selected_network()
    {
        await using var db = Context(); var network = Network(); db.Add(network); await db.SaveChangesAsync();
        var service = new OperationsService(db);
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.AcknowledgeStrategicUnitAsync(network.Id, "one", Viewer with { Permissions = [] }))).StatusCode);
        Assert.Equal(404, (await Assert.ThrowsAsync<DomainException>(() => service.AcknowledgeStrategicUnitAsync(network.Id, "missing", Viewer))).StatusCode);
        Assert.True(JsonNode.Parse(network.Description)!["units"]![0]!["pendingFollowUp"]!.GetValue<bool>());
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Commercial_link_keeps_the_training_choice_and_observation_on_the_unit(bool training)
    {
        await using var db = Context(); var network = Network(); var customer = Customer();
        db.AddRange(network, customer); await db.SaveChangesAsync();
        var service = new OperationsService(db);
        await service.UpdateCustomerAsync(LinkCommand(customer.Id, network.Id, training, "  Alinhar implantação com o gerente.  "), CommercialEditor);
        db.ChangeTracker.Clear();
        var saved = JsonNode.Parse((await db.WorkItems.SingleAsync()).Description)!;
        var unit = Assert.Single(saved["units"]!.AsArray(), entry => entry?["customerId"]?.ToString() == customer.Id.ToString())!;
        Assert.Equal(training, unit["trainingRequired"]!.GetValue<bool>());
        Assert.Equal(training, unit["trainingPending"]!.GetValue<bool>());
        Assert.True(unit["pendingFollowUp"]!.GetValue<bool>());
        Assert.Equal("Alinhar implantação com o gerente.", unit["commercialObservation"]!.ToString());
        Assert.Equal("Notas do cadastro", (await db.Customers.SingleAsync()).Notes);
        Assert.Single(await db.WorkItems.ToArrayAsync());
        await service.UpdateCustomerAsync(LinkCommand(customer.Id, network.Id, null, null) with { Notes = "Cadastro atualizado" }, CommercialEditor);
        var preserved = JsonNode.Parse((await db.WorkItems.SingleAsync()).Description)!["units"]!.AsArray().Single(entry => entry?["customerId"]?.ToString() == customer.Id.ToString())!;
        Assert.Equal(training, preserved["trainingRequired"]!.GetValue<bool>());
        Assert.Equal("Alinhar implantação com o gerente.", preserved["commercialObservation"]!.ToString());
    }

    [Fact]
    public async Task Repeated_commercial_link_updates_metadata_without_resetting_completed_followup_or_duplicating_the_unit()
    {
        await using var db = Context(); var network = Network(); var customer = Customer();
        db.AddRange(network, customer); await db.SaveChangesAsync();
        var service = new OperationsService(db);
        await service.UpdateCustomerAsync(LinkCommand(customer.Id, network.Id, true, "Primeira observação"), CommercialEditor);
        var detail = JsonNode.Parse(network.Description)!;
        var unit = detail["units"]!.AsArray().Single(entry => entry?["customerId"]?.ToString() == customer.Id.ToString())!;
        unit["trainingPending"] = false;
        unit["followUp"] = new JsonObject { ["kind"] = "csJourney", ["phase"] = "finished" };
        network.Description = detail.ToJsonString(); await db.SaveChangesAsync();
        var command = LinkCommand(customer.Id, network.Id, true, "Nova observação");
        await service.UpdateCustomerAsync(command, CommercialEditor);
        var version = network.Version;
        await service.UpdateCustomerAsync(command, CommercialEditor);
        Assert.Equal(version, network.Version);
        var units = JsonNode.Parse(network.Description)!["units"]!.AsArray();
        var saved = Assert.Single(units, entry => entry?["customerId"]?.ToString() == customer.Id.ToString())!;
        Assert.Equal("Nova observação", saved["commercialObservation"]!.ToString());
        Assert.Equal("finished", saved["followUp"]!["phase"]!.ToString());
        Assert.False(saved["trainingPending"]!.GetValue<bool>());
        Assert.Equal("Atualização interna", JsonNode.Parse(network.Description)!["history"]!.AsArray().Last()!["type"]!.ToString());
        Assert.Single(await db.WorkItems.ToArrayAsync());
    }

    [Fact]
    public async Task Commercial_link_requires_edit_permission()
    {
        await using var db = Context(); var network = Network(); var customer = Customer();
        db.AddRange(network, customer); await db.SaveChangesAsync();
        var error = await Assert.ThrowsAsync<DomainException>(() => new OperationsService(db).UpdateCustomerAsync(LinkCommand(customer.Id, network.Id, false, "Observação"), Viewer));
        Assert.Equal(403, error.StatusCode);
        Assert.Equal(2, JsonNode.Parse(network.Description)!["units"]!.AsArray().Count);
    }

    [Fact]
    public async Task Commercial_link_saves_the_lead_customer_unit_and_observation_together()
    {
        await using var db = Context(); var network = Network(); var customer = Customer();
        var lead = new WorkItem { Module = "commercial", RecordType = "Lead comercial", Title = "Oportunidade", Status = "Contato realizado", Owner = "Vendedor", CustomerId = customer.Id, CreatedBy = "tests", Description = """{"kind":"commercialLead","clientId":"123456","follows":[{"type":"Contato","text":"Preservar"}]}""" };
        db.AddRange(network, customer, lead); await db.SaveChangesAsync();
        var version = lead.Version;
        await new OperationsService(db).UpdateCustomerAsync(LinkCommand(customer.Id, network.Id, false, "Não precisa de treinamento") with { StrategicLeadId = lead.Id, StrategicLeadVersion = version }, CommercialEditor);
        db.ChangeTracker.Clear();
        var savedLead = await db.WorkItems.SingleAsync(entry => entry.Id == lead.Id);
        Assert.Equal(version + 1, savedLead.Version);
        var detail = JsonNode.Parse(savedLead.Description)!;
        Assert.Equal(network.Id.ToString(), detail["strategicNetworkId"]!.ToString());
        Assert.Equal("Preservar", detail["follows"]![0]!["text"]!.ToString());
        Assert.Equal("Conta estratégica", detail["follows"]!.AsArray().Last()!["type"]!.ToString());
        Assert.Equal(network.Id, (await db.Customers.SingleAsync()).StrategicNetworkId);
        var unit = JsonNode.Parse((await db.WorkItems.SingleAsync(entry => entry.Id == network.Id)).Description)!["units"]!.AsArray().Single(entry => entry?["customerId"]?.ToString() == customer.Id.ToString())!;
        Assert.False(unit["trainingRequired"]!.GetValue<bool>());
        Assert.Equal("Não precisa de treinamento", unit["commercialObservation"]!.ToString());
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Stale_or_mismatched_lead_does_not_partially_link_the_customer(bool otherCustomer)
    {
        await using var db = Context(); var network = Network(); var customer = Customer();
        var lead = new WorkItem { Module = "commercial", RecordType = "Lead comercial", Title = "Oportunidade", Status = "Contato realizado", CustomerId = otherCustomer ? Guid.NewGuid() : customer.Id, CreatedBy = "tests", Description = """{"kind":"commercialLead","clientId":"123456","follows":[]}""" };
        db.AddRange(network, customer, lead); await db.SaveChangesAsync();
        var command = LinkCommand(customer.Id, network.Id, false, "Observação") with { StrategicLeadId = lead.Id, StrategicLeadVersion = otherCustomer ? lead.Version : lead.Version - 1 };
        var error = await Assert.ThrowsAsync<DomainException>(() => new OperationsService(db).UpdateCustomerAsync(command, CommercialEditor));
        Assert.Equal(409, error.StatusCode);
        db.ChangeTracker.Clear();
        Assert.False((await db.Customers.SingleAsync()).Strategic);
        Assert.Equal(2, JsonNode.Parse((await db.WorkItems.SingleAsync(entry => entry.Id == network.Id)).Description)!["units"]!.AsArray().Count);
    }
}
