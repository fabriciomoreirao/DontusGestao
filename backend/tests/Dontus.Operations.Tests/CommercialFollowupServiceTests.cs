using System.Text.Json.Nodes;
using Dontus.Operations.Application;
using Dontus.Operations.Domain;
using Dontus.Operations.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace Dontus.Operations.Tests;

public sealed class CommercialFollowupServiceTests
{
    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Activation_preserves_the_commercial_observation_with_or_without_a_booking(bool scheduled)
    {
        await using var db = Context();
        var (lead, actor, calendar) = await Seed(db);
        var type = new AgendaType { Name = "Reunião" };
        db.AddRange(type, new AgendaStatus { Name = "Agendado" });
        await db.SaveChangesAsync();
        var user = await db.Users.SingleAsync();
        const string observation = "Cliente precisa priorizar a agenda.\nAlinhar com a gerente.";
        var command = new SendCommercialFollowupCommand(lead.Id, lead.Version, "activation", "123456", "Essencial", "CS",
            scheduled ? calendar.Id : null, scheduled ? user.Id : null,
            scheduled ? DateTimeOffset.Parse("2026-11-27T14:00:00-03:00") : null,
            "Instrução exclusiva do compromisso", scheduled ? type.Id : null, observation);
        var journeyId = await Service(db).SendAsync(command, actor);
        db.ChangeTracker.Clear();
        var journey = await db.WorkItems.SingleAsync(item => item.Id == journeyId);
        Assert.Equal(observation, JsonNode.Parse(journey.Description)!["saleObservation"]!.ToString());
        var source = await db.WorkItems.SingleAsync(item => item.Id == lead.Id);
        Assert.Equal(observation, JsonNode.Parse(source.Description)!["saleObservation"]!.ToString());
        Assert.Equal(scheduled ? 1 : 0, await db.AgendaCommitments.CountAsync());
        if (scheduled) Assert.Equal("Instrução exclusiva do compromisso", (await db.AgendaCommitments.SingleAsync()).Description);
    }

    [Fact]
    public async Task Sending_from_a_different_commercial_card_can_create_another_lia_journey_for_the_same_client()
    {
        await using var db = Context();
        var (firstLead, actor, _) = await Seed(db);
        firstLead.Description = """{"kind":"commercialLead","stage":"Ganho","products":[{"product":"LIA","plan":"Essencial"}]}""";
        var secondLead = new WorkItem { Module = "commercial", RecordType = firstLead.RecordType, Title = "Outro projeto", Owner = firstLead.Owner, Status = firstLead.Status, Description = firstLead.Description, CreatedBy = actor.Email };
        db.WorkItems.Add(secondLead); await db.SaveChangesAsync();
        foreach (var lead in new[] { firstLead, secondLead })
            await Service(db).SendAsync(new(lead.Id, lead.Version, "lia", "123456", "Essencial", "CS", null, null, null, null), actor);
        var cards = await db.WorkItems.Where(item => item.Module == "lia").ToArrayAsync();
        Assert.Equal(2, cards.Length);
        Assert.All(cards, item => Assert.Equal("123456", JsonNode.Parse(item.Description)!["clientId"]!.ToString()));
        Assert.Equal(409, (await Assert.ThrowsAsync<DomainException>(() => Service(db).SendAsync(new(firstLead.Id, firstLead.Version, "lia", "123456", "Essencial", "CS", null, null, null, null), actor))).StatusCode);
    }

    [Theory]
    [InlineData("activation")]
    [InlineData("retention")]
    [InlineData("lia")]
    public async Task Sending_without_a_booking_only_routes_the_won_card_without_requiring_version_or_client_id(string track)
    {
        await using var db = Context();
        var (lead, actor, _) = await Seed(db);
        if (track == "lia")
        {
            var source = JsonNode.Parse(lead.Description)!;
            source["products"] = new JsonArray(new JsonObject { ["product"] = "LIA", ["plan"] = "Essencial" });
            lead.Description = source.ToJsonString();
            await db.SaveChangesAsync();
        }
        var result = await Service(db).SendAsync(new(lead.Id, lead.Version, track, null, null, "Coordenação CS", null, null, null, null), actor);
        var journey = await db.WorkItems.SingleAsync(x => x.Id == result);
        var detail = JsonNode.Parse(journey.Description)!;
        Assert.Equal(track == "lia" ? "lia" : "cs", journey.Module);
        if (track != "lia") Assert.Equal(track, detail["track"]?.ToString());
        Assert.Empty(await db.AgendaCommitments.ToArrayAsync());
        Assert.Equal("sent", JsonNode.Parse(lead.Description)!["onboarding"]!["status"]?.ToString());
        Assert.Equal("false", JsonNode.Parse(lead.Description)!["notifyPublicWin"]?.ToString().ToLowerInvariant());
    }

    [Theory]
    [InlineData("activation")]
    [InlineData("retention")]
    public async Task Scheduling_uses_the_selected_active_type_without_requiring_training_and_links_the_journey(string track)
    {
        await using var db = Context();
        var (lead, actor, calendar) = await Seed(db);
        var type = new AgendaType { Name = "Kick off personalizado" };
        var status = new AgendaStatus { Name = "Agendado" };
        db.AddRange(type, status, new AgendaType { Name = "Apresentação comercial" }, new AgendaStatus { Name = "Aguardando" });
        await db.SaveChangesAsync();
        var responsible = await db.Users.SingleAsync();
        var start = DateTimeOffset.Parse("2026-11-27T14:00:00-03:00");
        var result = await Service(db).SendAsync(new(lead.Id, lead.Version, track, "123456", "Essencial", "Coordenação CS",
            calendar.Id, responsible.Id, start, "Preparar reunião", type.Id), actor);
        var booking = Assert.Single(await db.AgendaCommitments.ToArrayAsync());
        Assert.Equal(type.Id, booking.AgendaTypeId); Assert.Equal(status.Id, booking.AgendaStatusId);
        Assert.Equal(start, booking.StartsAt); Assert.Equal(start.AddHours(1), booking.EndsAt);
        Assert.Equal("Kick off (Essencial) - ID: 123456", booking.Title);
        var detail = JsonNode.Parse((await db.WorkItems.SingleAsync(x => x.Id == result)).Description)!;
        Assert.Equal(booking.Id.ToString(), detail["firstMeetingCommitmentId"]?.ToString());
        Assert.Equal("scheduled", detail["scheduling"]?.ToString());
        var sent = JsonNode.Parse(lead.Description)!["onboarding"]!;
        Assert.Equal("123456", sent["clientId"]?.ToString()); Assert.Equal("Essencial", sent["version"]?.ToString());
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task An_inactive_selected_type_or_missing_scheduled_status_returns_an_error_before_creating_records(bool missingStatus)
    {
        await using var db = Context();
        var (lead, actor, calendar) = await Seed(db);
        var type = new AgendaType { Name = "Reunião", Active = missingStatus };
        db.Add(type);
        db.Add(new AgendaStatus { Name = "Agendado", Active = !missingStatus });
        await db.SaveChangesAsync();
        var user = await db.Users.SingleAsync();
        var error = await Assert.ThrowsAsync<DomainException>(() => Service(db).SendAsync(new(lead.Id, lead.Version, "activation", "123456", "Essencial", "CS",
            calendar.Id, user.Id, DateTimeOffset.Parse("2026-11-27T14:00:00-03:00"), null, type.Id), actor));
        Assert.Contains(missingStatus ? "Agendado" : "tipo de agendamento", error.Message);
        Assert.Empty(await db.AgendaCommitments.ToArrayAsync()); Assert.Single(await db.WorkItems.ToArrayAsync());
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Missing_or_unknown_type_does_not_fall_back_to_training(bool unknown)
    {
        await using var db = Context();
        var (lead, actor, calendar) = await Seed(db);
        db.AddRange(new AgendaType { Name = "Treinamento" }, new AgendaStatus { Name = "Agendado" });
        await db.SaveChangesAsync();
        var user = await db.Users.SingleAsync();
        var error = await Assert.ThrowsAsync<DomainException>(() => Service(db).SendAsync(new(lead.Id, lead.Version, "activation", "123456", "Essencial", "CS",
            calendar.Id, user.Id, DateTimeOffset.Parse("2026-11-27T14:00:00-03:00"), null, unknown ? Guid.NewGuid() : null), actor));
        Assert.Equal(400, error.StatusCode);
        Assert.Contains("tipo de agendamento", error.Message);
        Assert.Empty(await db.AgendaCommitments.ToArrayAsync());
        Assert.Single(await db.WorkItems.ToArrayAsync());
    }

    [Theory]
    [InlineData("12345", "Essencial")]
    [InlineData("123456", "")]
    public async Task Scheduled_handoff_validates_client_details_before_writing(string clientId, string version)
    {
        await using var db = Context();
        var (lead, actor, calendar) = await Seed(db);
        var user = await db.Users.SingleAsync();
        await Assert.ThrowsAsync<DomainException>(() => Service(db).SendAsync(new(lead.Id, lead.Version, "activation", clientId, version, "CS",
            calendar.Id, user.Id, DateTimeOffset.Parse("2026-11-27T14:00:00-03:00"), null), actor));
        Assert.Empty(await db.AgendaCommitments.ToArrayAsync()); Assert.Single(await db.WorkItems.ToArrayAsync());
    }

    [Fact]
    public async Task Sending_preserves_existing_customer_details_when_the_commercial_fields_are_empty()
    {
        await using var db = Context();
        var (lead, actor, _) = await Seed(db);
        var customer = new Customer { LegalName = "Cliente QA", TradeName = "Cliente QA", DocumentMasked = "234567", ProductVersion = "Completa", CreatedBy = actor.Email };
        db.Add(customer); lead.CustomerId = customer.Id; await db.SaveChangesAsync();
        var result = await Service(db).SendAsync(new(lead.Id, lead.Version, "activation", null, null, "Coordenação CS", null, null, null, null), actor);
        Assert.Equal("234567", JsonNode.Parse((await db.WorkItems.SingleAsync(x => x.Id == result)).Description)!["clientId"]?.ToString());
        Assert.Equal("Completa", customer.ProductVersion); Assert.Equal("Coordenação CS", customer.CsOwner);
        Assert.Equal("Cliente", customer.Status);
    }

    [Fact]
    public async Task The_existing_retention_contact_forwarding_keeps_its_completion_stage_and_client_details()
    {
        await using var db = Context();
        var (lead, actor, _) = await Seed(db);
        lead.RecordType = "Lead de retenção";
        lead.Status = "Em espera";
        lead.Description = "{\"kind\":\"commercialLead\",\"stage\":\"Em espera\",\"funnel\":\"Retenção QA\"}";
        db.Add(new CustomerCatalogOption { Catalog = "funnelStage", Name = "Retenção QA", Description = "{\"f\":\"r\",\"s\":[[\"Em espera\",\"#2563eb\",false],[\"Concluído com sucesso\",\"#22c55e\",true]]}" });
        await db.SaveChangesAsync();
        await Service(db).SendAsync(new(lead.Id, lead.Version, "retention", "123456", "Completa", "CS", null, null, null, null), actor);
        var sent = JsonNode.Parse(lead.Description)!;
        Assert.Equal("Concluído com sucesso", sent["stage"]?.ToString());
        Assert.Equal("123456", sent["onboarding"]!["clientId"]?.ToString());
        Assert.Single(await db.WorkItems.Where(x => x.Module == "cs").ToArrayAsync());
        Assert.Empty(await db.AgendaCommitments.ToArrayAsync());
    }

    [Fact]
    public async Task A_second_send_without_client_id_does_not_duplicate_the_same_origin_journey()
    {
        await using var db = Context();
        var (lead, actor, _) = await Seed(db);
        var command = new SendCommercialFollowupCommand(lead.Id, lead.Version, "activation", null, null, "CS", null, null, null, null);
        await Service(db).SendAsync(command, actor);
        command = command with { LeadVersion = lead.Version };
        Assert.Equal(409, (await Assert.ThrowsAsync<DomainException>(() => Service(db).SendAsync(command, actor))).StatusCode);
        Assert.Single(await db.WorkItems.Where(x => x.Module == "cs").ToArrayAsync());
        Assert.Empty(await db.AgendaCommitments.ToArrayAsync());
    }

    [Fact]
    public async Task A_stale_card_or_missing_commercial_permission_cannot_send_anything()
    {
        await using var db = Context();
        var (lead, actor, _) = await Seed(db);
        var command = new SendCommercialFollowupCommand(lead.Id, lead.Version - 1, "activation", null, null, "CS", null, null, null, null);
        Assert.Equal(409, (await Assert.ThrowsAsync<DomainException>(() => Service(db).SendAsync(command, actor))).StatusCode);
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => Service(db).SendAsync(command, actor with { FullAccess = false }))).StatusCode);
        Assert.Single(await db.WorkItems.ToArrayAsync());
    }

    private sealed class Clock : TimeProvider { public override DateTimeOffset GetUtcNow() => DateTimeOffset.Parse("2026-11-26T12:00:00Z"); }
    private static CommercialFollowupService Service(OperationsDbContext db) => new(db, new OperationsService(db), new AgendaService(db, new Clock()));
    private static OperationsDbContext Context() => new(new DbContextOptionsBuilder<OperationsDbContext>().UseInMemoryDatabase("commercial-followup-" + Guid.NewGuid()).Options);
    private static async Task<(WorkItem Lead, ActorContext Actor, AgendaCalendar Calendar)> Seed(OperationsDbContext db)
    {
        var user = new AppUser { Email = "comercial-qa@test", DisplayName = "Responsável QA", CreatedBy = "tests" };
        var department = new TaskDepartment { Name = "Sucesso do Cliente" };
        var calendar = new AgendaCalendar { Name = "Sucesso do Cliente", DepartmentId = department.Id };
        var lead = new WorkItem { Module = "commercial", RecordType = "Lead comercial", Title = "Cliente QA", CustomerName = "Cliente QA", Owner = user.DisplayName,
            Status = "Ganho", Description = "{\"kind\":\"commercialLead\",\"stage\":\"Ganho\",\"notifyPublicWin\":false}", CreatedBy = user.Email };
        db.AddRange(user, department, calendar, lead);
        db.UserAgendaCalendarAccesses.Add(new UserAgendaCalendarAccess { UserId = user.Id, CalendarId = calendar.Id });
        await db.SaveChangesAsync();
        return (lead, new(user.Email, user.DisplayName, "Administrador", "Comercial", FullAccess: true), calendar);
    }
}
