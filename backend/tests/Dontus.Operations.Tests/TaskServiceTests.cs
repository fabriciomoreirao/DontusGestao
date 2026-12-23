using Dontus.Operations.Application;
using Dontus.Operations.Domain;
using Dontus.Operations.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

namespace Dontus.Operations.Tests;

public sealed class TaskServiceTests
{
    [Fact]
    public async Task Kanban_returns_ten_cards_per_batch_without_loading_task_details()
    {
        await using var db = CreateContext();
        var (service, admin) = await InitializeAsync(db);
        var department = await db.TaskDepartments.SingleAsync(entry => entry.Name == "Suporte");
        var type = await db.TaskTypes.SingleAsync();
        var ids = new List<Guid>();
        for (var number = 1; number <= 12; number++)
        {
            var created = await service.CreateAsync(new($"Demanda {number}", "Descrição", type.Id, null, null,
                department.Id, department.Id, null, null, null, null, "5511999990000", null, null, null, null, false, [], []), admin);
            ids.Add(created.Id);
        }
        await service.AddCommentAsync(new(ids[0], "Comentário carregado ao abrir", []), admin);

        var board = await service.GetBoardIndexAsync(admin);
        Assert.True(board.IsBoardIndex);
        Assert.Equal(ids.Count, board.Tasks.Count);
        Assert.All(board.Tasks, entry => Assert.Empty(entry.Comments));

        var recordPages = new RecordPages(db, new OperationsService(db), service, null!, null!, null!, null!);
        var first = await recordPages.ReadAsync(new(["taskModule", "cards"], ids.Take(10).Select(id => id.ToString()).ToArray()), admin, default);
        var next = await recordPages.ReadAsync(new(["taskModule", "cards"], ids.Skip(10).Select(id => id.ToString()).ToArray()), admin, default);
        Assert.Equal(10, first.Rows.GetArrayLength());
        Assert.Equal(2, next.Rows.GetArrayLength());
        Assert.Equal(ids, first.Keys.Concat(next.Keys).Select(Guid.Parse));
        Assert.Equal(0, first.Rows[0].GetProperty("comments").GetArrayLength());

        var detail = await recordPages.ReadAsync(new(["taskModule", "tasks"], [ids[0].ToString()]), admin, default);
        Assert.Equal(1, detail.Rows.GetArrayLength());
        Assert.Equal(1, detail.Rows[0].GetProperty("comments").GetArrayLength());

        var card = board.Tasks.Single(task => task.Id == ids[0]);
        var progress = await db.TaskStatuses.SingleAsync(status => status.Name == "Em andamento");
        await service.ChangeStatusAsync(new(card.Id, progress.Id, null, card.Version), admin);
        var changed = Assert.Single((await service.GetTaskSliceAsync(card.Id, admin)).Tasks);
        Assert.Equal(card.Id, changed.Id);
        Assert.Equal(progress.Id, changed.StatusId);
        Assert.Equal(card.Version + 1, changed.Version);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Completing_or_approving_requests_client_contact_for_creator_assignee_coordinator_and_designated_approver(bool approval)
    {
        await using var db = CreateContext(); var (service, admin) = await InitializeAsync(db);
        foreach (var link in db.UserDepartments) link.IsCoordinator = false;
        var department = await db.TaskDepartments.SingleAsync(entry => entry.Name == "Suporte");
        var type = await db.TaskTypes.SingleAsync();
        var creator = await db.Users.SingleAsync(entry => entry.Email == admin.Email);
        AppUser Add(string name) { var person = new AppUser { Email = name + "@test", DisplayName = name, CreatedBy = "tests" }; db.Users.Add(person); return person; }
        var owner = Add("notice-owner"); var coordinator = Add("notice-coordinator"); var approver = Add("notice-approver");
        db.UserDepartments.AddRange(new() { UserId = owner.Id, DepartmentId = department.Id }, new() { UserId = coordinator.Id, DepartmentId = department.Id, IsCoordinator = true });
        department.ApproverUserId = approver.Id;
        await db.SaveChangesAsync();
        ActorContext Actor(AppUser person) => new(person.Email, person.DisplayName, "Colaborador", "", [new("tasks", true, false, true, false, false)]);
        var created = await service.CreateAsync(new("Retorno ao cliente", "Descrição", type.Id, null, null, department.Id, department.Id, owner.Id, null, null, null, "5511999990000", null, null, null, null, false, [], []), admin);
        var task = await db.CorporateTasks.SingleAsync(entry => entry.Id == created.Id);
        if (approval)
            await service.ChangeStatusAsync(new(task.Id, (await db.TaskStatuses.SingleAsync(entry => entry.Name == "Aguardando aprovação")).Id, null, task.Version, true), Actor(owner));
        await service.ChangeStatusAsync(new(task.Id, (await db.TaskStatuses.SingleAsync(entry => entry.Name == "Resolvida")).Id, "Solução aprovada", task.Version), approval ? Actor(approver) : admin);
        var expected = new[] { creator.Id, owner.Id, coordinator.Id, approver.Id }.Order().ToArray();
        Assert.Equal("Avisar Cliente", task.ClientNotificationState);
        Assert.Equal(expected, (await db.TaskNotifications.Where(entry => entry.TaskId == task.Id && entry.EventType == "client_contact_requested").Select(entry => entry.RecipientUserId).ToArrayAsync()).Order().ToArray());
        Assert.Empty(db.CompanyNotices);
        Assert.Contains(db.TaskNotifications, entry => entry.TaskId == task.Id && entry.RecipientUserId == approver.Id && entry.EventType == "task_completed");
        await service.CommunicateWithClientAsync(new(task.Id, "requestContact", "Interno", "Explique a solução aprovada."), Actor(owner));
        Assert.Equal(4, await db.TaskNotifications.CountAsync(entry => entry.TaskId == task.Id && entry.EventType == "client_contact_requested"));
        Assert.All(db.TaskNotifications.Where(entry => entry.EventType == "client_contact_requested"), entry => Assert.Contains("Explique a solução", entry.Message));
        Assert.Contains(db.TaskHistory, entry => entry.EventType == "client_communication" && entry.Justification == "Explique a solução aprovada.");
        db.CompanyNotices.Add(new() { Title = $"Avisar o cliente · {task.Protocol}", Body = $"Aviso antigo\n\n[TASK_LINK:/?mod=tasks&task={task.Id}]", Audience = "Colaborador", TargetUserId = owner.Id, AuthorUserId = owner.Id, Active = true });
        await db.SaveChangesAsync();
        await service.CommunicateWithClientAsync(new(task.Id, "noNeed", "Interno", ""), Actor(owner));
        Assert.Empty(db.CompanyNotices.Where(entry => entry.Active));
    }

    [Fact]
    public async Task Client_whatsapp_is_optional_but_must_be_valid_when_informed()
    {
        await using var db = CreateContext(); var (service, admin) = await InitializeAsync(db);
        var department = await db.TaskDepartments.SingleAsync(entry => entry.Name == "Suporte");
        var type = await db.TaskTypes.SingleAsync();
        var owner = await db.Users.SingleAsync(entry => entry.Email == admin.Email);
        CreateCorporateTaskCommand Command(string whatsApp) => new("Sem cliente", "Descrição", type.Id, null, null, department.Id, department.Id, owner.Id, null, null, null, whatsApp, null, null, null, null, false, [], []);
        var withoutNumber = await service.CreateAsync(Command(""), admin);
        Assert.Equal("", (await db.CorporateTasks.SingleAsync(entry => entry.Id == withoutNumber.Id)).ClientWhatsApp);
        await Assert.ThrowsAsync<DomainException>(() => service.CreateAsync(Command("119"), admin));
    }

    [Fact]
    public async Task Current_designated_approver_can_complete_pending_tasks_after_live_reassignment_without_coordinator_membership()
    {
        await using var db = CreateContext(); var (service, admin) = await InitializeAsync(db);
        var department = await db.TaskDepartments.SingleAsync(x => x.Name == "Suporte"); var type = await db.TaskTypes.SingleAsync();
        var owner = new AppUser { Email = "owner-approval@test", DisplayName = "Responsável", CreatedBy = "tests" };
        var old = new AppUser { Email = "old-approval@test", DisplayName = "Anterior", CreatedBy = "tests" };
        var next = new AppUser { Email = "next-approval@test", DisplayName = "Novo aprovador", CreatedBy = "tests" };
        db.Users.AddRange(owner, old, next); db.UserDepartments.Add(new() { UserId = owner.Id, DepartmentId = department.Id });
        db.UserDepartments.Add(new() { UserId = old.Id, DepartmentId = department.Id, IsCoordinator = true });
        department.ApproverUserId = old.Id; await db.SaveChangesAsync();
        var created = await service.CreateAsync(new("Aprovação dinâmica", "Descrição obrigatória", type.Id, null, null, department.Id, department.Id, owner.Id, null, null, null, "5511999990000", null, null, null, null, false, [], []), admin);
        var task = await db.CorporateTasks.SingleAsync(x => x.Id == created.Id);
        ActorContext Actor(AppUser person) => new(person.Email, person.DisplayName, "Colaborador", "", [new("tasks", true, false, false, false, false)]);
        var approval = await db.TaskStatuses.SingleAsync(x => x.Name == "Aguardando aprovação");
        await service.ChangeStatusAsync(new(task.Id, approval.Id, null, task.Version, true), Actor(owner));
        Assert.Contains(await db.TaskNotifications.ToArrayAsync(), entry => entry.TaskId == task.Id && entry.RecipientUserId == old.Id && entry.EventType == "approval_requested");
        await service.SaveDepartmentAsync(new(department.Id, department.Name, department.Description, true, false, [old.Id], next.Id), admin);
        var visible = Assert.Single((await service.GetModuleAsync(Actor(next))).Tasks);
        Assert.Equal(next.Id, visible.ApproverUserId);
        var final = await db.TaskStatuses.SingleAsync(x => x.Name == "Resolvida"); final.ManualMovement = false;
        db.TaskTypeStatuses.RemoveRange(await db.TaskTypeStatuses.Where(x => x.StatusId == final.Id).ToArrayAsync()); await db.SaveChangesAsync();
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.ChangeStatusAsync(new(task.Id, final.Id, "Anterior", task.Version), Actor(old)))).StatusCode);
        await service.ChangeStatusAsync(new(task.Id, final.Id, "Aprovada", task.Version), Actor(next));
        Assert.Equal(final.Id, task.StatusId); Assert.NotNull(task.CompletedAt);
    }

    [Fact]
    public async Task Assigned_sector_coordinator_completes_directly_without_approval_request()
    {
        await using var db = CreateContext(); var (service, admin) = await InitializeAsync(db);
        var department = await db.TaskDepartments.SingleAsync(x => x.Name == "Suporte"); var type = await db.TaskTypes.SingleAsync();
        var coordinator = new AppUser { Email = "assigned-coordinator@test", DisplayName = "Coordenação responsável", CreatedBy = "tests" };
        db.Users.Add(coordinator); db.UserDepartments.Add(new() { UserId = coordinator.Id, DepartmentId = department.Id, IsCoordinator = true }); await db.SaveChangesAsync();
        var created = await service.CreateAsync(new("Conclusão direta", "Descrição", type.Id, null, null, department.Id, department.Id, coordinator.Id, null, null, null, "5511999990000", null, null, null, null, false, [], []), admin);
        var task = await db.CorporateTasks.SingleAsync(x => x.Id == created.Id);
        var actor = new ActorContext(coordinator.Email, coordinator.DisplayName, "Colaborador", "Suporte", [new("tasks", true, false, false, false, false)]);
        var approval = await db.TaskStatuses.SingleAsync(x => x.Name == "Aguardando aprovação");
        await Assert.ThrowsAsync<DomainException>(() => service.ChangeStatusAsync(new(task.Id, approval.Id, null, task.Version, true), actor));
        var final = await db.TaskStatuses.SingleAsync(x => x.Name == "Resolvida");
        await service.ChangeStatusAsync(new(task.Id, final.Id, "Concluída", task.Version), actor);
        Assert.NotNull(task.CompletedAt); Assert.Equal(final.Id, task.StatusId);
        Assert.DoesNotContain(db.TaskNotifications, entry => entry.TaskId == task.Id && entry.EventType == "approval_requested");
    }
    [Theory]
    [InlineData(false, false)]
    [InlineData(false, true)]
    [InlineData(true, false)]
    [InlineData(true, true)]
    public async Task Sector_colleagues_can_read_assigned_tasks_and_comments_without_mutation_access(bool withParticipants, bool canEdit)
    {
        await using var db = CreateContext();
        var (service, admin) = await InitializeAsync(db);
        var support = await db.TaskDepartments.SingleAsync(entry => entry.Name == "Suporte");
        var finance = await db.TaskDepartments.SingleAsync(entry => entry.Name == "Financeiro");
        var type = await db.TaskTypes.SingleAsync();
        var owner = new AppUser { Email = "sector-owner@test", DisplayName = "Responsável", CreatedBy = admin.Email };
        var observer = new AppUser { Email = "sector-observer@test", DisplayName = "Colega", CreatedBy = admin.Email };
        var participant = new AppUser { Email = "sector-participant@test", DisplayName = "Participante", CreatedBy = admin.Email };
        var outsider = new AppUser { Email = "sector-outsider@test", DisplayName = "Outro setor", CreatedBy = admin.Email };
        db.Users.AddRange(owner, observer, participant, outsider);
        db.UserDepartments.AddRange(new UserDepartment { UserId = owner.Id, DepartmentId = support.Id },
            new UserDepartment { UserId = observer.Id, DepartmentId = finance.Id, IsPrimary = true },
            new UserDepartment { UserId = observer.Id, DepartmentId = support.Id },
            new UserDepartment { UserId = outsider.Id, DepartmentId = finance.Id });
        await db.SaveChangesAsync();
        var created = await service.CreateAsync(new("Consulta do setor", "Descrição", type.Id, null, null,
            support.Id, support.Id, owner.Id, null, "123456", "Clínica", "5511999990000", null, null, null, null,
            false, withParticipants ? [participant.Id] : [], []), admin);
        ActorContext Actor(AppUser person, bool edit = true) => new(person.Email, person.DisplayName, "Colaborador", "",
            [new("tasks", true, false, edit, false, false, ["changeStatus", "changePriority", "forward"])]);
        await service.AddCommentAsync(new(created.Id, "Histórico visível ao setor", []), Actor(owner));
        var observerActor = Actor(observer, canEdit);
        var visible = Assert.Single((await service.GetModuleAsync(observerActor)).Tasks);
        Assert.Equal(created.Id, visible.Id);
        Assert.False(visible.CanModify);
        Assert.Equal("Histórico visível ao setor", Assert.Single(visible.Comments).Body);
        Assert.Empty((await service.GetModuleAsync(Actor(outsider))).Tasks);
        var task = await db.CorporateTasks.SingleAsync(entry => entry.Id == created.Id);
        // Comentar não exige participação na tarefa: basta a permissão de edição do módulo.
        if (canEdit)
            await service.AddCommentAsync(new(task.Id, "Comentário de quem não participa", []), observerActor);
        else
            Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.AddCommentAsync(new(task.Id, "Comentário sem permissão", []), observerActor))).StatusCode);
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.ChangeStatusAsync(new(task.Id, task.StatusId, "Alteração indevida", task.Version), observerActor))).StatusCode);
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.ChangePriorityAsync(new(task.Id, task.PriorityId, task.Version), observerActor))).StatusCode);
        if (withParticipants)
            await service.AddCommentAsync(new(task.Id, "Interação do participante preservada", []), Actor(participant));
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Assignee_moves_and_requests_approval_but_only_coordination_completes(bool canEdit)
    {
        await using var db = CreateContext(); var (service, admin) = await InitializeAsync(db);
        var support = await db.TaskDepartments.SingleAsync(x => x.Name == "Suporte"); var development = await db.TaskDepartments.SingleAsync(x => x.Name == "Desenvolvimento");
        var type = await db.TaskTypes.SingleAsync(); var responsible = new AppUser { Email = "responsible@test", DisplayName = "Responsável", CreatedBy = "tests" };
        var next = new AppUser { Email = "next@test", DisplayName = "Desenvolvimento", CreatedBy = "tests" }; db.Users.AddRange(responsible, next);
        db.UserDepartments.AddRange(new() { UserId = responsible.Id, DepartmentId = support.Id }, new() { UserId = next.Id, DepartmentId = development.Id }); await db.SaveChangesAsync();
        var created = await service.CreateAsync(new("Fluxo do responsável", "Descrição", type.Id, null, null, support.Id, support.Id, responsible.Id, null, null, null, "5511999999999", null, null, null, null, false, [], []), admin);
        var task = await db.CorporateTasks.SingleAsync(x => x.Id == created.Id);
        var actor = new ActorContext(responsible.Email, responsible.DisplayName, "Colaborador", "Suporte", [new("tasks", true, false, canEdit, false, false, [])]);
        var inProgress = await db.TaskStatuses.SingleAsync(x => x.Name == "Em andamento");
        await service.ChangeStatusAsync(new(task.Id, inProgress.Id, null, task.Version), actor);
        Assert.Equal(inProgress.Id, task.StatusId);
        Assert.Contains(db.TaskHistory, x => x.TaskId == task.Id && x.EventType == "status_changed");
        var cancelled = await db.TaskStatuses.SingleAsync(x => x.Name == "Cancelada");
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.ChangeStatusAsync(new(task.Id, cancelled.Id, "Teste", task.Version), actor))).StatusCode);
        var approval = await db.TaskStatuses.SingleAsync(x => x.Name == "Aguardando aprovação");
        var version = task.Version; await service.ChangeStatusAsync(new(task.Id, approval.Id, "Encaminhar", version, true), actor);
        Assert.Contains(db.TaskNotifications, x => x.TaskId == task.Id && x.EventType == "approval_requested");
        var final = await db.TaskStatuses.SingleAsync(x => x.Name == "Resolvida");
        Assert.Equal(409, (await Assert.ThrowsAsync<DomainException>(() => service.ChangeStatusAsync(new(task.Id, final.Id, "Concluir", version), actor))).StatusCode);
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.ChangeStatusAsync(new(task.Id, final.Id, "Concluir", task.Version), actor))).StatusCode);
        await service.ChangeStatusAsync(new(task.Id, final.Id, "Aprovada", task.Version), admin); Assert.NotNull(task.CompletedAt);
        await service.TransferAsync(new(task.Id, development.Id, next.Id, "Encaminhar ao desenvolvimento", false, task.Version), actor);
        Assert.Equal(development.Id, task.CurrentDepartmentId); Assert.Equal(next.Id, task.AssigneeUserId); Assert.Null(task.CompletedAt);
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.TransferAsync(new(task.Id, support.Id, responsible.Id, "Sem vínculo atual", false, task.Version), actor))).StatusCode);
    }

    [Fact]
    public async Task Configured_work_columns_accept_owner_and_approval_requires_card_action_then_local_coordinator()
    {
        await using var db = CreateContext(); var (service, admin) = await InitializeAsync(db);
        var department = await db.TaskDepartments.SingleAsync(x => x.Name == "Suporte"); var otherDepartment = await db.TaskDepartments.SingleAsync(x => x.Name == "Financeiro"); var type = await db.TaskTypes.SingleAsync();
        var owner = new AppUser { Email = "flow-owner@test", DisplayName = "Responsável", CreatedBy = "tests" };
        var coordinator = new AppUser { Email = "flow-coord@test", DisplayName = "Coordenação", CreatedBy = "tests" };
        var outsider = new AppUser { Email = "flow-outsider@test", DisplayName = "Outra coordenação", CreatedBy = "tests" };
        department.ApproverUserId = coordinator.Id;
        db.Users.AddRange(owner, coordinator, outsider);
        db.UserDepartments.AddRange(new() { UserId = owner.Id, DepartmentId = department.Id }, new() { UserId = coordinator.Id, DepartmentId = department.Id, IsCoordinator = true }, new() { UserId = outsider.Id, DepartmentId = otherDepartment.Id, IsCoordinator = true });
        var pending = new Dontus.Operations.Domain.TaskStatus { Name = "Pendente", ManualMovement = true, Active = true };
        var progress = new Dontus.Operations.Domain.TaskStatus { Name = "Em progresso", ManualMovement = true, Active = true }; db.TaskStatuses.AddRange(pending, progress); await db.SaveChangesAsync();
        var created = await service.CreateAsync(new("Fluxo aprovado", "Descrição", type.Id, null, null, department.Id, department.Id, owner.Id, null, null, null, "5511999990000", null, null, null, null, false, [], []), admin);
        var task = await db.CorporateTasks.SingleAsync(x => x.Id == created.Id);
        ActorContext Viewer(AppUser person) => new(person.Email, person.DisplayName, "Colaborador", "", [new("tasks", true, false, false, false, false, ["viewOtherDepartments"])]);
        await service.ChangeStatusAsync(new(task.Id, progress.Id, null, task.Version), Viewer(owner)); Assert.Equal(progress.Id, task.StatusId);
        await service.ChangeStatusAsync(new(task.Id, pending.Id, null, task.Version), Viewer(owner)); Assert.Equal(pending.Id, task.StatusId);
        progress.ManualMovement = false; await db.SaveChangesAsync(); await Assert.ThrowsAsync<DomainException>(() => service.ChangeStatusAsync(new(task.Id, progress.Id, null, task.Version), Viewer(owner)));
        var approval = await db.TaskStatuses.SingleAsync(x => x.Name == "Aguardando aprovação"); approval.ManualMovement = false; await db.SaveChangesAsync();
        await Assert.ThrowsAsync<DomainException>(() => service.ChangeStatusAsync(new(task.Id, approval.Id, null, task.Version), Viewer(owner)));
        await service.ChangeStatusAsync(new(task.Id, approval.Id, "Enviar", task.Version, true), Viewer(owner));
        Assert.Equal(approval.Id, task.StatusId); Assert.Null(task.CompletedAt); Assert.Contains(db.TaskNotifications, x => x.TaskId == task.Id && x.EventType == "approval_requested");
        var final = await db.TaskStatuses.SingleAsync(x => x.Name == "Resolvida");
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.ChangeStatusAsync(new(task.Id, final.Id, null, task.Version), Viewer(owner)))).StatusCode);
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.ChangeStatusAsync(new(task.Id, pending.Id, null, task.Version), Viewer(owner)))).StatusCode);
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.ChangeStatusAsync(new(task.Id, final.Id, null, task.Version), Viewer(outsider)))).StatusCode);
        await service.ChangeStatusAsync(new(task.Id, final.Id, "Aprovada", task.Version), Viewer(coordinator)); Assert.NotNull(task.CompletedAt);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Client_notice_reaches_creator_assignee_and_both_coordinations_after_transfer(bool sharedQueue)
    {
        await using var db = CreateContext(); var (service, admin) = await InitializeAsync(db);
        foreach (var membership in db.UserDepartments) membership.IsCoordinator = false;
        var support = await db.TaskDepartments.SingleAsync(x => x.Name == "Suporte"); var development = await db.TaskDepartments.SingleAsync(x => x.Name == "Desenvolvimento"); var type = await db.TaskTypes.SingleAsync();
        AppUser Add(string name, bool active = true, bool blocked = false) { var user = new AppUser { Email = $"{name}@test", DisplayName = name, Active = active, BlockedAt = blocked ? DateTimeOffset.UtcNow : null, CreatedBy = "tests" }; db.Users.Add(user); return user; }
        var creator = Add("creator"); var responsible = Add("responsible"); var originCoord = Add("origin-coord"); var finalCoord = Add("final-coord"); var outsider = Add("outsider"); var blocked = Add("blocked", blocked: true); var inactive = Add("inactive", false);
        db.UserDepartments.AddRange(new() { UserId = creator.Id, DepartmentId = support.Id }, new() { UserId = responsible.Id, DepartmentId = development.Id },
            new() { UserId = originCoord.Id, DepartmentId = support.Id, IsCoordinator = true }, new() { UserId = finalCoord.Id, DepartmentId = support.Id, IsCoordinator = true },
            new() { UserId = finalCoord.Id, DepartmentId = development.Id, IsCoordinator = true }, new() { UserId = outsider.Id, DepartmentId = support.Id },
            new() { UserId = blocked.Id, DepartmentId = support.Id, IsCoordinator = true }, new() { UserId = inactive.Id, DepartmentId = development.Id, IsCoordinator = true }); await db.SaveChangesAsync();
        ActorContext Actor(AppUser user, bool create = false, bool edit = false, string[]? capabilities = null) => new(user.Email, user.DisplayName, "Colaborador", "", [new("tasks", true, create, edit, false, false, capabilities ?? [])]);
        var created = await service.CreateAsync(new("Cliente precisa de retorno", "Descrição", type.Id, null, null, support.Id, support.Id, creator.Id, null, null, null, "5511999999999", null, null, null, null, false, [creator.Id], []), Actor(creator, true, true));
        var task = await db.CorporateTasks.SingleAsync(x => x.Id == created.Id);
        await service.TransferAsync(new(task.Id, development.Id, sharedQueue ? null : responsible.Id, "Análise do desenvolvimento", false, task.Version), Actor(creator));
        if (!sharedQueue) await service.ChangeStatusAsync(new(task.Id, (await db.TaskStatuses.SingleAsync(x => x.Name == "Resolvida")).Id, "Resolvido", task.Version), admin);
        var sender = sharedQueue ? finalCoord : responsible;
        await service.CommunicateWithClientAsync(new(task.Id, "requestContact", "Interno", "Explique a solução ao cliente."), Actor(sender));
        var expected = new[] { creator.Id, originCoord.Id, finalCoord.Id }.Concat(sharedQueue ? [] : new[] { responsible.Id }).Order().ToArray();
        var requests = await db.TaskNotifications.Where(x => x.TaskId == task.Id && x.EventType == "client_contact_requested").ToArrayAsync();
        Assert.Equal(expected, requests.Select(x => x.RecipientUserId).Order().ToArray()); Assert.Equal(expected.Length, requests.Length);
        Assert.Empty(db.CompanyNotices);
        foreach (var user in new[] { creator, originCoord, finalCoord }.Concat(sharedQueue ? [] : new[] { responsible }))
        {
            var module = await service.GetModuleAsync(Actor(user)); Assert.Contains(module.Tasks, x => x.Id == task.Id);
            Assert.Single(module.Notifications, x => x.EventType == "client_contact_requested" && !x.Read);
        }
        Assert.DoesNotContain((await service.GetModuleAsync(Actor(outsider))).Tasks, x => x.Id == task.Id);
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.CommunicateWithClientAsync(new(task.Id, "clientInformed", "Interno", "Sem acesso"), Actor(outsider)))).StatusCode);
        await service.CommunicateWithClientAsync(new(task.Id, "clientInformed", "Interno", "Cliente avisado pelo criador."), Actor(creator));
        Assert.Equal(creator.Id, task.ClientNotifiedByUserId); Assert.NotNull(task.ClientNotifiedAt);
        Assert.All(requests, entry => Assert.True(entry.Read)); Assert.Empty(db.CompanyNotices.Where(x => x.Active));
        Assert.DoesNotContain((await service.GetModuleAsync(Actor(originCoord))).Notifications, x => x.EventType == "client_contact_requested");
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Any_viewing_sector_member_can_claim_the_shared_queue_but_only_the_owner_can_reassign(bool explicitSelf)
    {
        await using var db = CreateContext();
        var (service, admin) = await InitializeAsync(db);
        var support = await db.TaskDepartments.SingleAsync(department => department.Name == "Suporte");
        var finance = await db.TaskDepartments.SingleAsync(department => department.Name == "Financeiro");
        var type = await db.TaskTypes.SingleAsync();
        var ana = new AppUser { Email = "claim-ana@test", DisplayName = "Ana", CreatedBy = admin.Email };
        var bia = new AppUser { Email = "claim-bia@test", DisplayName = "Bia", CreatedBy = admin.Email };
        var outsider = new AppUser { Email = "claim-outsider@test", DisplayName = "Outro setor", CreatedBy = admin.Email };
        db.Users.AddRange(ana, bia, outsider);
        db.UserDepartments.AddRange(new UserDepartment { UserId = ana.Id, DepartmentId = support.Id },
            new UserDepartment { UserId = bia.Id, DepartmentId = support.Id }, new UserDepartment { UserId = outsider.Id, DepartmentId = finance.Id });
        await db.SaveChangesAsync();
        var created = await service.CreateAsync(new("Assumir fila", "Contexto", type.Id, null, null, support.Id, support.Id, null, null, null, null, "5511999990000", null, null, null, null, false, [], []), admin);
        var task = await db.CorporateTasks.SingleAsync(entry => entry.Id == created.Id);
        // Existing shared-queue records remain claimable after automatic creator assignment.
        task.AssigneeUserId = null; await db.SaveChangesAsync();
        ActorContext Viewer(AppUser person) => new(person.Email, person.DisplayName, "Colaborador", "", [new("tasks", true, false, false, false, false)]);
        var anaActor = Viewer(ana);
        // A shared task can only be claimed for oneself, with normal tasks/view access.
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.AssignAsync(new(task.Id, bia.Id, task.Version), anaActor))).StatusCode);
        var noView = new ActorContext(ana.Email, ana.DisplayName, "Colaborador", "", []);
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.AssignAsync(new(task.Id, null, task.Version), noView))).StatusCode);
        var foreignViewer = new ActorContext(outsider.Email, outsider.DisplayName, "Colaborador", "", [new("tasks", true, false, false, false, false, ["viewOtherDepartments"])]);
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.AssignAsync(new(task.Id, null, task.Version), foreignViewer))).StatusCode);
        var previousVersion = task.Version;
        await service.AssignAsync(new(task.Id, explicitSelf ? ana.Id : null, task.Version), anaActor);
        Assert.Equal(ana.Id, task.AssigneeUserId);
        Assert.Equal(previousVersion + 1, task.Version);
        var manager = new ActorContext(bia.Email, bia.DisplayName, "Colaborador", "", [new("tasks", true, true, true, true, true, TaskCapabilities.All)]);
        Assert.Equal(409, (await Assert.ThrowsAsync<DomainException>(() => service.AssignAsync(new(task.Id, bia.Id, previousVersion), manager))).StatusCode);
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.AssignAsync(new(task.Id, bia.Id, task.Version), manager))).StatusCode);
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.AssignAsync(new(task.Id, bia.Id, task.Version), admin))).StatusCode);
        // Forwarding to another sector cannot bypass the reassignment restriction.
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.TransferAsync(new(task.Id, finance.Id, outsider.Id, "Tentar trocar responsável", false, task.Version), manager))).StatusCode);
        await service.AssignAsync(new(task.Id, outsider.Id, task.Version), anaActor);
        Assert.Equal(outsider.Id, task.AssigneeUserId);
        Assert.Equal(created.Id, Assert.Single((await service.GetModuleAsync(Viewer(outsider))).Tasks).Id);
    }

    [Fact]
    public async Task Concurrent_claims_do_not_overwrite_the_first_responsible()
    {
        var options = new DbContextOptionsBuilder<OperationsDbContext>().UseInMemoryDatabase($"concurrent-task-claim-{Guid.NewGuid():N}").Options;
        await using var firstDb = new OperationsDbContext(options);
        var (firstService, admin) = await InitializeAsync(firstDb);
        var department = await firstDb.TaskDepartments.SingleAsync(entry => entry.Name == "Suporte");
        var type = await firstDb.TaskTypes.SingleAsync();
        var ana = new AppUser { Email = "first-claim@test", DisplayName = "Ana", CreatedBy = admin.Email };
        var bia = new AppUser { Email = "second-claim@test", DisplayName = "Bia", CreatedBy = admin.Email };
        firstDb.Users.AddRange(ana, bia);
        firstDb.UserDepartments.AddRange(new UserDepartment { UserId = ana.Id, DepartmentId = department.Id }, new UserDepartment { UserId = bia.Id, DepartmentId = department.Id });
        await firstDb.SaveChangesAsync();
        var created = await firstService.CreateAsync(new("Disputa de fila", "Contexto", type.Id, null, null, department.Id, department.Id, null, null, null, null, "5511999990000", null, null, null, null, false, [], []), admin);
        (await firstDb.CorporateTasks.SingleAsync(entry => entry.Id == created.Id)).AssigneeUserId = null; await firstDb.SaveChangesAsync();
        await using var secondDb = new OperationsDbContext(options);
        var stale = await secondDb.CorporateTasks.SingleAsync(entry => entry.Id == created.Id);
        ActorContext Viewer(AppUser person) => new(person.Email, person.DisplayName, "Colaborador", "", [new("tasks", true, false, false, false, false)]);
        await firstService.AssignAsync(new(created.Id, ana.Id, stale.Version), Viewer(ana));
        var secondService = new TaskService(secondDb);
        await Assert.ThrowsAsync<DbUpdateConcurrencyException>(() => secondService.AssignAsync(new(created.Id, bia.Id, stale.Version), Viewer(bia)));
        Assert.Equal(ana.Id, (await firstDb.CorporateTasks.AsNoTracking().SingleAsync(entry => entry.Id == created.Id)).AssigneeUserId);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Current_assignee_can_reassign_across_departments_without_extra_capability(bool canEdit)
    {
        await using var db = CreateContext(); var (service, admin) = await InitializeAsync(db);
        var support = await db.TaskDepartments.SingleAsync(x => x.Name == "Suporte");
        var finance = await db.TaskDepartments.SingleAsync(x => x.Name == "Financeiro");
        var type = await db.TaskTypes.SingleAsync();
        var ana = new AppUser { Email = "ana@test", DisplayName = "Ana", CreatedBy = admin.Email };
        var bia = new AppUser { Email = "bia@test", DisplayName = "Bia", CreatedBy = admin.Email };
        var outsider = new AppUser { Email = "outside@test", DisplayName = "Outro setor", CreatedBy = admin.Email };
        var blocked = new AppUser { Email = "blocked@test", DisplayName = "Bloqueado", BlockedAt = DateTimeOffset.UtcNow, CreatedBy = admin.Email };
        db.Users.AddRange(ana, bia, outsider, blocked);
        db.UserDepartments.AddRange(new UserDepartment { UserId = ana.Id, DepartmentId = support.Id }, new UserDepartment { UserId = bia.Id, DepartmentId = finance.Id }, new UserDepartment { UserId = outsider.Id, DepartmentId = finance.Id }, new UserDepartment { UserId = blocked.Id, DepartmentId = support.Id });
        await db.SaveChangesAsync();
        var id = (await service.CreateAsync(new("Trocar responsável", "Contexto", type.Id, null, null, support.Id, support.Id, ana.Id, null, "123456", "Clínica", "5511999990000", null, null, null, null, false, [], []), admin)).Id;
        var task = await db.CorporateTasks.SingleAsync(x => x.Id == id);
        var actor = new ActorContext(ana.Email, ana.DisplayName, "Colaborador", "Suporte", [new("tasks", true, false, canEdit, false, false)]);
        await Assert.ThrowsAsync<DomainException>(() => service.AssignAsync(new(id, blocked.Id, task.Version), actor));
        Assert.Equal(409, (await Assert.ThrowsAsync<DomainException>(() => service.AssignAsync(new(id, bia.Id, task.Version + 1), actor))).StatusCode);
        await service.AssignAsync(new(id, bia.Id, task.Version), actor);
        Assert.Equal(bia.Id, task.AssigneeUserId);
        Assert.Contains(db.TaskHistory, x => x.TaskId == id && x.EventType == "assignee_changed");
        Assert.Contains(db.TaskNotifications, x => x.TaskId == id && x.RecipientUserId == bia.Id && x.EventType == "assigned");
        var biaActor = new ActorContext(bia.Email, bia.DisplayName, "Colaborador", "Financeiro", [new("tasks", true, false, false, false, false)]);
        Assert.Equal(id, Assert.Single((await service.GetModuleAsync(biaActor)).Tasks).Id);
        var progress = await db.TaskStatuses.SingleAsync(status => status.Name == "Em andamento");
        await service.ChangeStatusAsync(new(id, progress.Id, null, task.Version), biaActor);
        Assert.Equal(progress.Id, task.StatusId);
        Assert.False((await service.GetModuleAsync(actor)).Collaborators.Single(collaborator => collaborator.Id == blocked.Id).Active);
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.AssignAsync(new(id, ana.Id, task.Version), actor))).StatusCode);
    }

    [Fact]
    public async Task Shared_department_queue_is_visible_and_notifies_members_without_participation_or_extra_capabilities()
    {
        await using var db = CreateContext(); var (service, admin) = await InitializeAsync(db);
        var support = await db.TaskDepartments.SingleAsync(x => x.Name == "Suporte");
        var finance = await db.TaskDepartments.SingleAsync(x => x.Name == "Financeiro");
        var type = await db.TaskTypes.SingleAsync();
        var ana = new AppUser { Email = "ana@test", DisplayName = "Ana", CreatedBy = admin.Email };
        var bia = new AppUser { Email = "bia@test", DisplayName = "Bia", CreatedBy = admin.Email };
        var outsider = new AppUser { Email = "outside@test", DisplayName = "Outro", CreatedBy = admin.Email };
        db.Users.AddRange(ana, bia, outsider);
        db.UserDepartments.AddRange(new UserDepartment { UserId = ana.Id, DepartmentId = support.Id }, new UserDepartment { UserId = bia.Id, DepartmentId = support.Id }, new UserDepartment { UserId = bia.Id, DepartmentId = finance.Id }, new UserDepartment { UserId = outsider.Id, DepartmentId = finance.Id });
        await db.SaveChangesAsync();
        var created = await service.CreateAsync(new("Fila compartilhada", "Contexto", type.Id, null, null, support.Id, support.Id, null, null, "123456", "Clínica", "5511999990000", null, null, null, null, false, [], []), admin);
        var initialTask = await db.CorporateTasks.SingleAsync(entry => entry.Id == created.Id);
        // Simulate records already persisted in the legacy shared queue.
        initialTask.AssigneeUserId = null;
        var adminId = (await db.Users.SingleAsync(person => person.Email == admin.Email)).Id;
        foreach (var recipient in new[] { ana, bia }) db.TaskNotifications.Add(new() { TaskId = initialTask.Id, RecipientUserId = recipient.Id, ActorUserId = adminId, EventType = "assigned", Message = "Tarefa na fila compartilhada" });
        await db.SaveChangesAsync();
        ActorContext Actor(AppUser user) => new(user.Email, user.DisplayName, "Colaborador", "", [new("tasks", true, false, true, false, false)]);
        foreach (var user in new[] { ana, bia })
        {
            var module = await service.GetModuleAsync(Actor(user));
            Assert.Equal(created.Id, Assert.Single(module.Tasks).Id);
            Assert.Equal("assigned", Assert.Single(module.Notifications).EventType);
        }
        Assert.Empty((await service.GetModuleAsync(Actor(outsider))).Tasks);
        await service.AddCommentAsync(new(created.Id, "Comentário da fila", []), Actor(ana));
        Assert.Contains((await service.GetModuleAsync(Actor(bia))).Notifications, x => x.EventType == "comment_added");
        var task = await db.CorporateTasks.SingleAsync();
        await service.TransferAsync(new(task.Id, finance.Id, null, "Encaminhamento para o Financeiro", false, task.Version), admin);
        foreach (var user in new[] { bia, outsider })
        {
            var module = await service.GetModuleAsync(Actor(user)); Assert.Single(module.Tasks);
            Assert.Contains(module.Notifications, x => x.EventType == "transferred");
        }
        Assert.Empty((await service.GetModuleAsync(Actor(ana))).Tasks);
        Assert.Empty((await service.GetModuleAsync(Actor(ana))).Notifications);
    }

    [Theory]
    [InlineData("planilha.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")]
    [InlineData("documento.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document")]
    [InlineData("imagem.png", "image/png")]
    [InlineData("documento.pdf", "application/pdf")]
    [InlineData("dados.csv", "text/csv")]
    [InlineData("arquivos.zip", "application/zip")]
    [InlineData("arte.svg", "image/svg+xml")]
    [InlineData("pagina.html", "text/html")]
    [InlineData("backup.7z", "application/octet-stream")]
    public async Task S3_denial_preserves_the_complete_file_in_private_storage_and_on_the_reopened_card(string name, string type)
    {
        await using var db = CreateContext();
        var (service, actor) = await InitializeAsync(db, new DeniedTaskFileStorage());
        var department = await db.TaskDepartments.SingleAsync(x => x.Name == "Suporte");
        var taskType = await db.TaskTypes.SingleAsync();
        var taskId = (await service.CreateAsync(new("Anexo persistente", "Teste de contingência", taskType.Id, null, null,
            department.Id, department.Id, null, null, null, null, "5511999990000", null, null, null, null, false, [], []), actor)).Id;
        var bytes = "conteúdo privado completo do arquivo"u8.ToArray();
        await using var content = new MemoryStream(bytes);
        var id = await service.UploadAttachmentAsync(new(taskId, null, name, type, bytes.Length, content), actor);
        db.ChangeTracker.Clear();
        var reopened = new TaskService(db, new DeniedTaskFileStorage());
        var module = await reopened.GetModuleAsync(actor);
        var saved = Assert.Single(module.Tasks.Single(x => x.Id == taskId).Attachments);
        Assert.Equal(id, saved.Id); Assert.Equal(name, saved.FileName);
        Assert.DoesNotContain(Convert.ToBase64String(bytes), System.Text.Json.JsonSerializer.Serialize(module));
        var download = await reopened.GetAttachmentDownloadAsync(id, actor);
        Assert.Equal(bytes, download.Content); Assert.Equal(type, download.ContentType); Assert.Equal(name, download.FileName);
        var blockedActor = actor with { Permissions = [new("tasks", false, false, false, false, false)], FullAccess = false };
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => reopened.GetAttachmentDownloadAsync(id, blockedActor))).StatusCode);
        await reopened.DeleteAttachmentAsync(id, actor);
        Assert.Empty(db.TaskAttachments); Assert.Empty(db.TaskAttachmentContents);
    }

    [Fact]
    public async Task Task_creators_can_include_files_without_permission_to_edit_other_tasks()
    {
        await using var db = CreateContext(); var (service, admin) = await InitializeAsync(db);
        var actor = admin with { Permissions = [new("tasks", true, true, false, false, false)], FullAccess = false };
        var department = await db.TaskDepartments.SingleAsync(x => x.Name == "Suporte"); var type = await db.TaskTypes.SingleAsync();
        var id = (await service.CreateAsync(new("Arquivo na criação", "Descrição", type.Id, null, null, department.Id, department.Id,
            null, null, null, null, "5511999990000", null, null, null, null, false, [], []), actor)).Id;
        await using var content = new MemoryStream([1, 2, 3]);
        var file = await service.UploadAttachmentAsync(new(id, null, "arquivo.pdf", "application/pdf", content.Length, content), actor);
        Assert.NotNull((await service.GetAttachmentDownloadAsync(file, actor)).Content);
        var reader = actor with { Permissions = [new("tasks", true, false, false, false, false)] };
        content.Position = 0;
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.UploadAttachmentAsync(
            new(id, null, "outro.pdf", "application/pdf", content.Length, content), reader))).StatusCode);
    }

    [Fact]
    public async Task Attachment_size_mismatch_is_rejected_without_persisting_partial_content()
    {
        await using var db = CreateContext(); var (service, actor) = await InitializeAsync(db, new DeniedTaskFileStorage());
        var department = await db.TaskDepartments.SingleAsync(x => x.Name == "Suporte"); var type = await db.TaskTypes.SingleAsync();
        var taskId = (await service.CreateAsync(new("Anexo", "Descrição", type.Id, null, null, department.Id, department.Id,
            null, null, null, null, "5511999990000", null, null, null, null, false, [], []), actor)).Id;
        await using var content = new MemoryStream([1, 2, 3]);
        await Assert.ThrowsAsync<DomainException>(() => service.UploadAttachmentAsync(new(taskId, null, "arquivo.pdf", "application/pdf", 10, content), actor));
        Assert.Empty(db.TaskAttachments); Assert.Empty(db.TaskAttachmentContents);
    }

    private sealed class DeniedTaskFileStorage : ITaskFileStorage
    {
        public async Task StoreAsync(string key, Stream content, string type, long size, CancellationToken cancellationToken = default)
        {
            await content.ReadExactlyAsync(new byte[2], cancellationToken);
            throw new DomainException("AccessDenied: s3:PutObject", 503);
        }
        public Task DeleteAsync(string key, CancellationToken cancellationToken = default) => throw new InvalidOperationException("Database files must not call S3 delete.");
        public string CreateDownloadUrl(string key, string name, string type) => throw new InvalidOperationException("Database files must not call S3 download.");
    }

    [Fact]
    public async Task Only_the_assignee_receives_arrivals_and_comments_and_ordinary_updates_stay_silent()
    {
        await using var db = CreateContext();
        var (service, actor) = await InitializeAsync(db);
        var support = await db.TaskDepartments.SingleAsync(entry => entry.Name == "Suporte");
        var type = await db.TaskTypes.SingleAsync();
        var responsible = new AppUser { Email = "responsavel@dontus.local", DisplayName = "Responsável", CreatedBy = actor.Email };
        var mentioned = new AppUser { Email = "participante@dontus.local", DisplayName = "Participante", CreatedBy = actor.Email };
        db.Users.AddRange(responsible, mentioned);
        db.UserDepartments.Add(new UserDepartment { UserId = responsible.Id, DepartmentId = support.Id });
        await db.SaveChangesAsync();
        var created = await service.CreateAsync(new CreateCorporateTaskCommand("Tarefa recebida", "Contexto", type.Id, null, null,
            support.Id, support.Id, responsible.Id, null, "1001", null, "5511999990000", null, null, null, null, false, [], []), actor);
        var arrival = Assert.Single(db.TaskNotifications);
        Assert.Equal(responsible.Id, arrival.RecipientUserId);
        Assert.Equal("assigned", arrival.EventType);
        var task = await db.CorporateTasks.SingleAsync();
        await service.UpdateAsync(new UpdateCorporateTaskCommand(task.Id, "Título atualizado", task.Description, type.Id, null,
            "1001", null, task.ClientWhatsApp, false, [], task.Version), actor);
        Assert.Single(db.TaskNotifications);
        await service.AddCommentAsync(new(task.Id, "Confira este comentário", [responsible.Id, mentioned.Id]), actor);
        var commentNotice = Assert.Single(db.TaskNotifications.Where(entry => entry.EventType == "comment_added"));
        Assert.Equal(responsible.Id, commentNotice.RecipientUserId);
        Assert.DoesNotContain(db.TaskNotifications, entry => entry.RecipientUserId == mentioned.Id);
        await service.AddCommentAsync(new(task.Id, "Resposta do responsável", []), actor with { Email = responsible.Email, DisplayName = responsible.DisplayName });
        Assert.Equal(2, await db.TaskNotifications.CountAsync());
    }

    [Fact]
    public async Task Creates_task_with_catalog_sla_notification_and_immutable_history()
    {
        await using var db = CreateContext();
        var (service, actor) = await InitializeAsync(db);
        var support = await db.TaskDepartments.SingleAsync(x => x.Name == "Suporte");
        var type = await db.TaskTypes.SingleAsync();
        var assignee = await db.Users.SingleAsync();

        var createdTask = await service.CreateAsync(new CreateCorporateTaskCommand(
            "Cliente não consegue emitir relatório",
            "A emissão apresenta erro e precisa ser analisada.",
            type.Id,
            null,
            null,
            support.Id,
            support.Id,
            assignee.Id,
            null,
            "230229",
            "Clínica exemplo",
            "5511999990000",
            null,
            "Evidência registrada",
            null,
            null,
            false,
            [], []), actor);
        var taskId = createdTask.Id;

        var task = await db.CorporateTasks.SingleAsync(x => x.Id == taskId);
        Assert.Null(task.SlaDueAt);
        Assert.Matches(@"^T\d{6}$", task.Protocol);
        Assert.Single(await db.TaskHistory.Where(x => x.TaskId == taskId).ToListAsync());
        Assert.Empty(await db.TaskNotifications.Where(x => x.TaskId == taskId).ToListAsync());

        var module = await service.GetModuleAsync(actor);
        Assert.Single(module.Tasks);
        Assert.Equal("Suporte", module.Tasks.Single().DepartmentName);
    }

    [Fact]
    public async Task Creates_task_for_an_active_assignee_from_another_department()
    {
        await using var db = CreateContext();
        var (service, actor) = await InitializeAsync(db);
        var support = await db.TaskDepartments.SingleAsync(x => x.Name == "Suporte");
        var type = await db.TaskTypes.SingleAsync();
        var outsider = new AppUser
        {
            Email = "externo@dontus.local",
            DisplayName = "Usuário externo",
            CreatedBy = actor.Email,
        };
        db.Users.Add(outsider);
        var finance = await db.TaskDepartments.SingleAsync(department => department.Name == "Financeiro");
        db.UserDepartments.Add(new UserDepartment { UserId = outsider.Id, DepartmentId = finance.Id });
        await db.SaveChangesAsync();

        var created = await service.CreateAsync(
            new CreateCorporateTaskCommand(
                "Tarefa de outro setor", "Descrição", type.Id, null, null,
                support.Id, support.Id, outsider.Id, null, null, null, "5511999990000", null, null, null, null, false, [], []),
            actor);

        var outsiderActor = new ActorContext(outsider.Email, outsider.DisplayName, "Colaborador", "Financeiro", [new("tasks", true, false, false, false, false)]);
        var visible = Assert.Single((await service.GetModuleAsync(outsiderActor)).Tasks);
        Assert.Equal(created.Id, visible.Id);
        Assert.Equal(support.Id, visible.CurrentDepartmentId);
        Assert.Equal(outsider.Id, visible.AssigneeUserId);
    }

    [Fact]
    public async Task Status_change_requires_capability_and_records_the_transition()
    {
        await using var db = CreateContext();
        var (service, admin) = await InitializeAsync(db);
        var support = await db.TaskDepartments.SingleAsync(x => x.Name == "Suporte");
        var type = await db.TaskTypes.SingleAsync();
        var taskId = (await service.CreateAsync(new CreateCorporateTaskCommand(
            "Analisar protocolo", "Descrição suficiente", type.Id, null, null,
            support.Id, support.Id, null, null, null, null, "5511999990000", null, null, null, null, false, [], []), admin)).Id;
        var task = await db.CorporateTasks.SingleAsync(x => x.Id == taskId);
        var next = await db.TaskStatuses.SingleAsync(x => x.Name == "Em andamento");

        var participant = new AppUser { Email = "status-participant@test", DisplayName = "Participante", CreatedBy = "tests" }; db.Users.Add(participant);
        db.TaskParticipants.Add(new TaskParticipant { TaskId = task.Id, UserId = participant.Id }); await db.SaveChangesAsync();
        var readOnly = admin with
        {
            Email = participant.Email,
            DisplayName = participant.DisplayName,
            FullAccess = false,
            Permissions =
            [
                new EffectivePermission("tasks", true, false, true, false, false, [])
            ]
        };
        var denied = await Assert.ThrowsAsync<DomainException>(() => service.ChangeStatusAsync(
            new ChangeTaskStatusCommand(task.Id, next.Id, null, task.Version), readOnly));
        Assert.Equal(403, denied.StatusCode);

        await service.ChangeStatusAsync(
            new ChangeTaskStatusCommand(task.Id, next.Id, null, task.Version), admin);
        Assert.Equal(next.Id, (await db.CorporateTasks.SingleAsync(x => x.Id == task.Id)).StatusId);
        Assert.Equal(2, await db.TaskHistory.CountAsync(x => x.TaskId == task.Id));
    }

    [Fact]
    public async Task Creates_collaborator_with_department_and_coordination_membership()
    {
        await using var db = CreateContext();
        var (service, actor) = await InitializeAsync(db);
        var support = await db.TaskDepartments.SingleAsync(x => x.Name == "Suporte");

        var collaboratorId = await service.CreateCollaboratorAsync(
            new CreateTaskCollaboratorCommand(
                "Maria Oliveira", "MARIA@DONTUS.LOCAL", "(11) 99999-0000",
                "Analista de suporte", true, [support.Id], [support.Id]), actor);

        var collaborator = await db.Users.SingleAsync(x => x.Id == collaboratorId);
        var membership = await db.UserDepartments.SingleAsync(x => x.UserId == collaboratorId);
        Assert.Equal("maria@dontus.local", collaborator.Email);
        Assert.Equal("Suporte", collaborator.Department);
        Assert.True(membership.IsPrimary);
        Assert.True(membership.IsCoordinator);
    }

    [Fact]
    public async Task Rejects_collaborator_coordination_outside_selected_departments()
    {
        await using var db = CreateContext();
        var (service, actor) = await InitializeAsync(db);
        var support = await db.TaskDepartments.SingleAsync(x => x.Name == "Suporte");

        var exception = await Assert.ThrowsAsync<DomainException>(() =>
            service.CreateCollaboratorAsync(
                new CreateTaskCollaboratorCommand(
                    "Maria Oliveira", "maria@dontus.local", "", "", true, [], [support.Id]), actor));

        Assert.Contains("só pode coordenar", exception.Message);
    }

    [Theory]
    [InlineData("evidencia.pdf", "application/pdf")]
    [InlineData("gravacao.webm", "video/webm")]
    [InlineData("gravacao.mp4", "video/mp4")]
    public async Task Uploads_private_attachment_and_records_metadata_and_history(string fileName, string contentType)
    {
        await using var db = CreateContext();
        var storage = new FakeTaskFileStorage();
        var (service, actor) = await InitializeAsync(db, storage);
        var support = await db.TaskDepartments.SingleAsync(x => x.Name == "Suporte");
        var type = await db.TaskTypes.SingleAsync();
        var taskId = (await service.CreateAsync(new CreateCorporateTaskCommand(
            "Analisar evidência", "Descrição suficiente", type.Id, null, null,
            support.Id, support.Id, null, null, null, null, "5511999990000", null, null, null, null, false, [], []), actor)).Id;
        await using var content = new MemoryStream("conteúdo do anexo"u8.ToArray());

        var attachmentId = await service.UploadAttachmentAsync(
            new UploadTaskAttachmentCommand(
                taskId, null, fileName, contentType, content.Length, content), actor);

        var attachment = await db.TaskAttachments.SingleAsync(x => x.Id == attachmentId);
        var download = await service.GetAttachmentDownloadAsync(attachmentId, actor);
        Assert.Equal(fileName, attachment.FileName);
        Assert.Equal(content.Length, attachment.SizeBytes);
        Assert.Equal(attachment.StorageKey, storage.StoredKey);
        Assert.Contains(attachment.StorageKey, download.Url);
        Assert.Contains(await db.TaskHistory.ToListAsync(),
            entry => entry.TaskId == taskId && entry.EventType == "attachment_added");
        var saved = Assert.Single((await service.GetModuleAsync(actor)).Tasks.Single(task => task.Id == taskId).Attachments);
        Assert.Equal(fileName, saved.FileName);
        Assert.Equal($"/api/task-files/{attachmentId}", saved.Url);
    }

    [Theory]
    [InlineData(1, "2026-10-26T16:00:00Z")]
    [InlineData(5, "2026-10-30T16:00:00Z")]
    [InlineData(15, "2026-11-13T16:00:00Z")]
    public async Task Registered_sla_days_can_be_selected_in_other_departments_and_start_at_task_creation(int days, string deadline)
    {
        await using var db = CreateContext(); var (service, actor) = await InitializeAsync(db);
        var support = await db.TaskDepartments.SingleAsync(x => x.Name == "Suporte");
        var other = new TaskDepartment { Name = "Outro setor" }; db.TaskDepartments.Add(other); await db.SaveChangesAsync();
        var type = await db.TaskTypes.SingleAsync();
        var id = (await service.CreateAsync(new("Demanda", "Contexto", type.Id, null, null, support.Id, support.Id,
            null, null, null, null, "5511999990000", null, null, null, null, false, [], []), actor)).Id;
        var task = await db.CorporateTasks.SingleAsync(x => x.Id == id);
        task.CreatedAt = DateTimeOffset.Parse("2026-10-26T08:00:00Z"); await db.SaveChangesAsync();
        var slaId = await service.SaveSlaPolicyAsync(new(null, $"{days} dias úteis", other.Id, null, null, 0, 0, days * 480,
            [1, 2, 3, 4, 5], "08:00", "16:00", 0, 0, true, [], true), actor);
        await service.ChangeSlaAsync(new(id, slaId, task.Version), actor);
        var saved = (await service.GetModuleAsync(actor)).Tasks.Single(x => x.Id == id);
        Assert.Equal(slaId, saved.SlaPolicyId); Assert.Equal(DateTimeOffset.Parse(deadline), saved.SlaDueAt);
        (await db.TaskSlaPolicies.SingleAsync(x => x.Id == slaId)).Active = false; await db.SaveChangesAsync();
        await Assert.ThrowsAsync<DomainException>(() => service.ChangeSlaAsync(new(id, slaId, task.Version), actor));
    }

    [Fact]
    public async Task Transfer_moves_task_exclusively_to_destination_department()
    {
        await using var db = CreateContext();
        var (service, actor) = await InitializeAsync(db);
        var support = await db.TaskDepartments.SingleAsync(x => x.Name == "Suporte");
        var type = await db.TaskTypes.SingleAsync();
        var destination = new TaskDepartment
        {
            Name = "Financeiro",
            Description = "Demandas financeiras",
            Active = true,
        };
        db.TaskDepartments.Add(destination);
        db.TaskTypeDepartments.Add(new TaskTypeDepartment
        {
            TaskTypeId = type.Id,
            DepartmentId = destination.Id,
        });
        await db.SaveChangesAsync();

        var created = await service.CreateAsync(new CreateCorporateTaskCommand(
            "Conferir repasse", "Validar o repasse do contrato.", type.Id, null, null,
            support.Id, support.Id, null, null, null, null, "5511999990000",
            null, null, null, null, false, [], []), actor);
        var task = await db.CorporateTasks.SingleAsync(x => x.Id == created.Id);

        await service.TransferAsync(new TransferTaskCommand(
            task.Id, destination.Id, null, "Análise do setor financeiro", true, task.Version), actor);

        var transferred = await db.CorporateTasks.SingleAsync(x => x.Id == task.Id);
        var module = await service.GetModuleAsync(actor);
        Assert.Equal(destination.Id, transferred.CurrentDepartmentId);
        Assert.Equal("Financeiro", module.Tasks.Single(x => x.Id == task.Id).DepartmentName);
        Assert.Single(await db.TaskTransfers.Where(x => x.TaskId == task.Id).ToListAsync());
    }

    [Fact]
    public async Task Comment_preserves_line_breaks_and_emojis()
    {
        await using var db = CreateContext();
        var (service, actor) = await InitializeAsync(db);
        var support = await db.TaskDepartments.SingleAsync(x => x.Name == "Suporte");
        var type = await db.TaskTypes.SingleAsync();
        var created = await service.CreateAsync(new CreateCorporateTaskCommand(
            "Revisar retorno", "Descrição suficiente", type.Id, null, null,
            support.Id, support.Id, null, null, null, null, "5511999990000",
            null, null, null, null, false, [], []), actor);
        const string body = "  **Primeira atualização**\n\n\tCliente retornou com sucesso ✅😀\n";

        await service.AddCommentAsync(new AddTaskCommentCommand(created.Id, body, []), actor);

        var module = await service.GetModuleAsync(actor);
        Assert.Contains(
            module.Tasks.Single(x => x.Id == created.Id).Comments,
            comment => comment.Body == body);
        var commentId = module.Tasks.Single(x => x.Id == created.Id).Comments.Single().Id;
        var edited = body + "\n  Segunda atualização";
        await service.UpdateCommentAsync(new UpdateTaskCommentCommand(created.Id, commentId, edited), actor);
        Assert.Equal(edited, (await service.GetModuleAsync(actor)).Tasks.Single(x => x.Id == created.Id).Comments.Single().Body);
    }

    [Fact]
    public async Task Only_creator_or_assignee_can_update_or_delete_task()
    {
        await using var db = CreateContext();
        var (service, actor) = await InitializeAsync(db);
        var support = await db.TaskDepartments.SingleAsync(x => x.Name == "Suporte");
        var type = await db.TaskTypes.SingleAsync();
        var created = await service.CreateAsync(new CreateCorporateTaskCommand(
            "Título inicial", "Descrição inicial", type.Id, null, null,
            support.Id, support.Id, null, null, "1001", null, "5511999990000",
            null, null, null, null, false, [], []), actor);
        var task = await db.CorporateTasks.SingleAsync(x => x.Id == created.Id);

        await service.UpdateAsync(new UpdateCorporateTaskCommand(
            task.Id, "Título atualizado", "Descrição atualizada", type.Id, null,
            "1001", null, "5511988880000", false, [], task.Version), actor);
        task = await db.CorporateTasks.SingleAsync(x => x.Id == created.Id);
        Assert.Equal("Título atualizado", task.Title);

        var outsider = new AppUser
        {
            Email = "outro@dontus.local",
            DisplayName = "Outro usuário",
            CreatedBy = "tests@dontus.local"
        };
        db.Users.Add(outsider);
        await db.SaveChangesAsync();
        var outsiderActor = actor with { Email = outsider.Email, DisplayName = outsider.DisplayName };
        var denied = await Assert.ThrowsAsync<DomainException>(() => service.UpdateAsync(
            new UpdateCorporateTaskCommand(task.Id, task.Title, task.Description, type.Id, null,
                task.CustomerCode, null, task.ClientWhatsApp, false, [], task.Version), outsiderActor));
        Assert.Equal(403, denied.StatusCode);

        await service.DeleteAsync(new DeleteCorporateTaskCommand(task.Id, task.Version), actor);
        Assert.False(await db.CorporateTasks.AnyAsync(x => x.Id == task.Id));
    }

    [Theory]
    [InlineData(1)]
    [InlineData(3)]
    [InlineData(30)]
    public async Task Sla_days_can_be_saved_and_changed_without_losing_the_deadline(int days)
    {
        await using var db = CreateContext(); var (service, actor) = await InitializeAsync(db);
        var department = await db.TaskDepartments.FirstAsync(x => x.Active);
        var command = new SaveTaskSlaPolicyCommand(null, $"{days} dias úteis", department.Id, null, null, 0, 0, days * 480,
            [1, 2, 3, 4, 5], "08:00", "16:00", 0, 0, true, [], true);
        var id = await service.SaveSlaPolicyAsync(command, actor);
        Assert.Equal(days * 480, (await db.TaskSlaPolicies.SingleAsync(x => x.Id == id)).CompletionMinutes);
        await service.SaveSlaPolicyAsync(command with { Id = id, Name = "Prazo alterado", CompletionMinutes = (days + 1) * 480 }, actor);
        Assert.Equal((days + 1) * 480, (await service.GetModuleAsync(actor)).SlaPolicies.Single(x => x.Id == id).CompletionMinutes);
    }

    [Fact]
    public async Task Startup_preserves_inactive_priorities_and_does_not_restore_deleted_status_options()
    {
        await using var db = CreateContext(); var (service, _) = await InitializeAsync(db);
        var priority = await db.TaskPriorities.SingleAsync(x => x.Name == "Não definida"); priority.Active = false;
        var status = await db.TaskStatuses.SingleAsync(x => x.Name == "Aguardando aprovação");
        db.TaskTypeStatuses.RemoveRange(await db.TaskTypeStatuses.Where(x => x.StatusId == status.Id).ToListAsync());
        db.TaskSlaPauseStatuses.RemoveRange(await db.TaskSlaPauseStatuses.Where(x => x.StatusId == status.Id).ToListAsync());
        db.TaskStatuses.Remove(status); await db.SaveChangesAsync(); await service.InitializeAsync();
        Assert.False(priority.Active); Assert.False(await db.TaskStatuses.AnyAsync(x => x.Name == "Aguardando aprovação"));
    }

    [Fact]
    public async Task Employee_department_type_and_stages_are_available_to_a_full_access_user_without_memberships()
    {
        await using var db = CreateContext(); var (service, actor) = await InitializeAsync(db);
        var access = new AccessControlService(db, new ConfigurationBuilder().Build(), new RecordingPasswordEmailSender());
        var departmentId = await access.SaveEmployeeDepartmentAsync(new(null, "Setor criado em Colaboradores", "Compartilhado com tarefas", true), actor);
        db.UserDepartments.RemoveRange(await db.UserDepartments.ToListAsync()); await db.SaveChangesAsync();
        var initialId = await service.SaveStatusAsync(new(null, "Pendente configurada", null, 1, "Pendente configurada", true, false, true, true, false, true), actor);
        var finalId = await service.SaveStatusAsync(new(null, "Final configurada", null, 2, "Final configurada", false, true, false, true, false, true), actor);
        var typeId = await service.SaveTypeAsync(new(null, "Backup configurado", "", null, null, initialId, [departmentId], [initialId, finalId], true), actor);
        var module = await service.GetModuleAsync(actor);
        Assert.Contains(module.Departments, department => department.Id == departmentId && department.Active);
        var type = Assert.Single(module.Types, type => type.Id == typeId);
        Assert.Contains(departmentId, type.DepartmentIds); Assert.Equal(initialId, type.InitialStatusId); Assert.Contains(finalId, type.AllowedStatusIds);
        var created = await service.CreateAsync(new("Tarefa no novo setor", "Contexto", typeId, null, null, departmentId, departmentId, null,
            null, "150001", null, "5511999990000", null, null, null, null, false, [], []), actor);
        var task = Assert.Single((await service.GetModuleAsync(actor)).Tasks, task => task.Id == created.Id);
        Assert.Equal("Backup configurado", task.TypeName); Assert.Equal("Pendente configurada", task.StatusName);
        Assert.Equal("Setor criado em Colaboradores", task.DepartmentName);
    }

    [Fact]
    public async Task A_retired_initial_reference_is_repaired_to_the_unique_configured_initial_without_moving_existing_tasks()
    {
        await using var db = CreateContext(); var (service, actor) = await InitializeAsync(db);
        var type = await db.TaskTypes.SingleAsync(); var departmentId = (await db.TaskTypeDepartments.SingleAsync()).DepartmentId;
        var existing = await service.CreateAsync(new("Histórico preservado", "Contexto", type.Id, null, null, departmentId, departmentId, null,
            null, "150001", null, "5511999990000", null, null, null, null, false, [], []), actor);
        var oldId = type.InitialStatusId; (await db.TaskStatuses.SingleAsync(status => status.Id == oldId)).Active = false;
        await db.SaveChangesAsync();
        var configured = await service.SaveStatusAsync(new(null, "Pendente", null, 1, "Pendente", true, false, true, true, false, true), actor);
        await service.InitializeAsync();
        Assert.Equal(configured, type.InitialStatusId);
        Assert.True(await db.TaskTypeStatuses.AnyAsync(link => link.TaskTypeId == type.Id && link.StatusId == configured));
        Assert.Equal(oldId, (await db.CorporateTasks.SingleAsync(task => task.Id == existing.Id)).StatusId);
        Assert.False((await db.TaskStatuses.SingleAsync(status => status.Id == oldId)).Active);
        Assert.Single(db.AuditEvents.Where(entry => entry.Action == "RepairTaskTypeInitialStatus"));
        var version = type.Version; await service.InitializeAsync(); Assert.Equal(version, type.Version);
        Assert.Single(db.AuditEvents.Where(entry => entry.Action == "RepairTaskTypeInitialStatus"));
        var created = await service.CreateAsync(new("Novo fluxo", "Contexto", type.Id, null, null, departmentId, departmentId, null,
            null, "150001", null, "5511999990000", null, null, null, null, false, [], []), actor);
        Assert.Equal(configured, (await db.CorporateTasks.SingleAsync(task => task.Id == created.Id)).StatusId);
    }

    [Fact]
    public async Task An_ambiguous_initial_configuration_is_not_guessed_or_reactivated()
    {
        await using var db = CreateContext(); var (service, actor) = await InitializeAsync(db);
        var type = await db.TaskTypes.SingleAsync(); var oldId = type.InitialStatusId;
        (await db.TaskStatuses.SingleAsync(status => status.Id == oldId)).Active = false; await db.SaveChangesAsync();
        foreach (var name in new[] { "Inicial A", "Inicial B" })
            await service.SaveStatusAsync(new(null, name, null, 1, name, true, false, true, true, false, true), actor);
        await service.InitializeAsync(); Assert.Equal(oldId, type.InitialStatusId);
        Assert.False((await db.TaskStatuses.SingleAsync(status => status.Id == oldId)).Active);
        Assert.Empty(db.AuditEvents.Where(entry => entry.Action == "RepairTaskTypeInitialStatus"));
    }

    [Fact]
    public async Task A_type_for_multiple_departments_requires_a_shared_initial_stage()
    {
        await using var db = CreateContext(); var (service, actor) = await InitializeAsync(db);
        var departments = await db.TaskDepartments.Where(department => department.Active).Take(2).Select(department => department.Id).ToArrayAsync();
        var scoped = await service.SaveStatusAsync(new(null, "Inicial restrita", departments[0], 1, "Inicial restrita", true, false, true, true, false, true), actor);
        await Assert.ThrowsAsync<DomainException>(() => service.SaveTypeAsync(new(null, "Tipo compartilhado", "", null, null, scoped, departments, [scoped], true), actor));
    }

    [Fact]
    public async Task A_coordinator_selected_in_employee_departments_becomes_the_task_approver_and_survives_catalog_toggles()
    {
        await using var db = CreateContext(); var (tasks, actor) = await InitializeAsync(db);
        var support = await db.TaskDepartments.SingleAsync(entry => entry.Name == "Suporte");
        var coordinator = new AppUser { Email = "coordinator@test.local", DisplayName = "Coordenação escolhida", CreatedBy = "tests" };
        db.Users.Add(coordinator); await db.SaveChangesAsync();
        var access = new AccessControlService(db, new ConfigurationBuilder().Build(), new RecordingPasswordEmailSender());
        await access.SaveEmployeeDepartmentAsync(new(support.Id, support.Name, support.Description, true, [coordinator.Id], coordinator.Id), actor);
        Assert.Contains((await access.GetManagementAsync(actor)).Departments.Single(entry => entry.Id == support.Id).CoordinatorUserIds!, id => id == coordinator.Id);
        await access.SaveEmployeeDepartmentAsync(new(support.Id, support.Name, support.Description, false), actor);
        await access.SaveEmployeeDepartmentAsync(new(support.Id, support.Name, support.Description, true), actor);
        Assert.True((await db.UserDepartments.SingleAsync(entry => entry.UserId == coordinator.Id && entry.DepartmentId == support.Id)).IsCoordinator);
        var type = await db.TaskTypes.SingleAsync();
        var created = await tasks.CreateAsync(new("Nova solicitação", "Descrição", type.Id, null, null, support.Id, support.Id, null,
            null, "123456", "Clínica", "5511999999999", null, null, null, null, false, [coordinator.Id], []), actor);
        Assert.Empty(await db.TaskComments.Where(entry => entry.TaskId == created.Id).ToArrayAsync());
        Assert.Equal(coordinator.Id, (await tasks.GetModuleAsync(actor)).Tasks.Single(entry => entry.Id == created.Id).ApproverUserId);
        Assert.Contains(await db.TaskParticipants.Where(entry => entry.TaskId == created.Id).ToArrayAsync(), entry => entry.UserId == coordinator.Id);
        var next = new AppUser { Email = "next-approver@test.local", DisplayName = "Próximo aprovador", CreatedBy = "tests" };
        db.Users.Add(next); await db.SaveChangesAsync();
        await access.SaveEmployeeDepartmentAsync(new(support.Id, support.Name, support.Description, true, [coordinator.Id], next.Id), actor);
        Assert.Equal(next.Id, (await tasks.GetModuleAsync(actor)).Tasks.Single(entry => entry.Id == created.Id).ApproverUserId);
        await access.SaveEmployeeDepartmentAsync(new(support.Id, support.Name, support.Description, true, [coordinator.Id, next.Id], next.Id), actor);
        Assert.Equal(next.Id, (await tasks.GetModuleAsync(actor)).Tasks.Single(entry => entry.Id == created.Id).ApproverUserId);
        db.TaskComments.AddRange(new TaskComment { TaskId = created.Id, AuthorUserId = coordinator.Id, Body = $"[APROVADOR:{coordinator.Id}]" },
            new TaskComment { TaskId = created.Id, AuthorUserId = coordinator.Id, Body = "Contato realizado com o cliente." });
        await db.SaveChangesAsync();
        Assert.Equal("Contato realizado com o cliente.", Assert.Single((await tasks.GetModuleAsync(actor)).Tasks.Single(entry => entry.Id == created.Id).Comments).Body);
        await access.SaveEmployeeDepartmentAsync(new(support.Id, support.Name, support.Description, true, []), actor);
        Assert.False((await db.UserDepartments.SingleAsync(entry => entry.UserId == coordinator.Id && entry.DepartmentId == support.Id)).IsCoordinator);
    }

    [Fact]
    public async Task Completion_notifies_creator_owner_coordinators_and_commenters_once_and_keeps_the_result_visible()
    {
        await using var db = CreateContext(); var (service, admin) = await InitializeAsync(db);
        var support = await db.TaskDepartments.SingleAsync(entry => entry.Name == "Suporte"); var type = await db.TaskTypes.SingleAsync();
        var owner = new AppUser { Email = "completion-owner@test", DisplayName = "Responsável", CreatedBy = admin.Email };
        var commenter = new AppUser { Email = "completion-commenter@test", DisplayName = "Comentou", CreatedBy = admin.Email };
        var coordinator = new AppUser { Email = "completion-coord@test", DisplayName = "Coordenação", CreatedBy = admin.Email };
        var blocked = new AppUser { Email = "completion-blocked@test", DisplayName = "Bloqueado", BlockedAt = DateTimeOffset.UtcNow, CreatedBy = admin.Email };
        db.Users.AddRange(owner, commenter, coordinator, blocked);
        db.UserDepartments.AddRange(new UserDepartment { UserId = owner.Id, DepartmentId = support.Id }, new UserDepartment { UserId = commenter.Id, DepartmentId = support.Id }, new UserDepartment { UserId = coordinator.Id, DepartmentId = support.Id, IsCoordinator = true }); await db.SaveChangesAsync();
        var created = await service.CreateAsync(new("Conclusão notificada", "Contexto", type.Id, null, null, support.Id, support.Id, null, null, null, null, "5511999990000", null, null, null, null, false, [], []), admin);
        var task = await db.CorporateTasks.SingleAsync(entry => entry.Id == created.Id);
        var creatorId = (await db.Users.SingleAsync(entry => entry.Email == admin.Email)).Id;
        foreach (var id in new[] { commenter.Id, commenter.Id, owner.Id, coordinator.Id, creatorId, blocked.Id }) db.TaskComments.Add(new TaskComment { TaskId = task.Id, AuthorUserId = id, Body = "Histórico de contato" }); await db.SaveChangesAsync();
        ActorContext Viewer(AppUser person) => new(person.Email, person.DisplayName, "Colaborador", "", [new("tasks", true, false, false, false, false)]);
        await service.AssignAsync(new(task.Id, owner.Id, task.Version), admin);
        Assert.False(Assert.Single((await service.GetModuleAsync(Viewer(commenter))).Tasks).CanModify);
        var final = await db.TaskStatuses.SingleAsync(status => status.Name == "Resolvida");
        await service.ChangeStatusAsync(new(task.Id, final.Id, null, task.Version), admin);
        var expected = new[] { creatorId, owner.Id, coordinator.Id, commenter.Id }.Order().ToArray();
        Assert.Equal(expected, (await db.TaskNotifications.Where(entry => entry.TaskId == task.Id && entry.EventType == "task_completed").Select(entry => entry.RecipientUserId).ToArrayAsync()).Order().ToArray());
        var commentModule = await service.GetModuleAsync(Viewer(commenter)); Assert.Equal(created.Id, Assert.Single(commentModule.Tasks).Id);
        Assert.Single(commentModule.Notifications, entry => entry.EventType == "task_completed"); Assert.Single((await service.GetModuleAsync(Viewer(owner))).Notifications, entry => entry.EventType == "task_completed");
        await service.ChangeStatusAsync(new(task.Id, final.Id, null, task.Version), admin);
        Assert.Equal(expected.Length, await db.TaskNotifications.CountAsync(entry => entry.TaskId == task.Id && entry.EventType == "task_completed"));
    }

    [Fact]
    public async Task Assigned_developer_can_read_only_the_linked_parent_and_its_video_without_task_module_permission()
    {
        await using var db = CreateContext(); var (service, admin) = await InitializeAsync(db); var department = await db.TaskDepartments.SingleAsync(entry => entry.Name == "Suporte"); var type = await db.TaskTypes.SingleAsync();
        var task = await service.CreateAsync(new("Matriz privada", "Descrição", type.Id, null, null, department.Id, department.Id, null, null, null, null, "5511999990000", null, null, null, null, false, [], []), admin);
        var developer = new AppUser { Email = "linked-developer@test", DisplayName = "TI responsável", CreatedBy = admin.Email }; var outsider = new AppUser { Email = "unlinked-developer@test", DisplayName = "Outro TI", CreatedBy = admin.Email }; db.AddRange(developer, outsider);
        db.Add(new WorkItem { Module = "ti", RecordType = "Tarefa de desenvolvimento", Title = "Subtarefa", Status = "Ajuste", CreatedBy = admin.Email, Description = System.Text.Json.JsonSerializer.Serialize(new { kind = "developmentTask", sourceTaskId = task.Id, executor = developer.DisplayName }) }); await db.SaveChangesAsync();
        using var bytes = new MemoryStream([1, 2, 3, 4]); var file = await service.UploadAttachmentAsync(new(task.Id, null, "evidencia.mp4", "video/mp4", 4, bytes), admin);
        ActorContext Viewer(AppUser user) => new(user.Email, user.DisplayName, "Colaborador", "TI", [new("ti", true, false, false, false, false)]);
        Assert.Equal(task.Id, Assert.Single((await service.GetModuleAsync(Viewer(developer))).Tasks).Id); Assert.NotNull((await service.GetAttachmentDownloadAsync(file, Viewer(developer))).Content);
        Assert.Empty((await service.GetModuleAsync(Viewer(outsider))).Tasks); Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.GetAttachmentDownloadAsync(file, Viewer(outsider)))).StatusCode);
    }

    [Fact]
    public async Task Creation_assigns_creator_and_priority_alert_targets_only_current_workflow_stakeholders()
    {
        await using var db = CreateContext(); var (service, admin) = await InitializeAsync(db);
        var department = await db.TaskDepartments.SingleAsync(entry => entry.Name == "Suporte");
        var type = await db.TaskTypes.SingleAsync();
        var creator = new AppUser { Email = "priority-creator@test", DisplayName = "Criador", CreatedBy = admin.Email };
        var coordinator = new AppUser { Email = "priority-coord@test", DisplayName = "Coordenação", CreatedBy = admin.Email };
        var approver = new AppUser { Email = "priority-approver@test", DisplayName = "Aprovador", CreatedBy = admin.Email };
        var outsider = new AppUser { Email = "priority-outsider@test", DisplayName = "Outro setor", CreatedBy = admin.Email };
        db.Users.AddRange(creator, coordinator, approver, outsider);
        db.UserDepartments.AddRange(new() { UserId = creator.Id, DepartmentId = department.Id }, new() { UserId = coordinator.Id, DepartmentId = department.Id, IsCoordinator = true });
        department.ApproverUserId = approver.Id; await db.SaveChangesAsync();
        ActorContext Actor(AppUser person) => new(person.Email, person.DisplayName, "Colaborador", "Suporte", [new("tasks", true, true, true, false, false)]);
        var created = await service.CreateAsync(new("Tarefa prioritária", "Contexto", type.Id, null, null, department.Id, department.Id, null, null, null, null, "5511999990000", null, null, null, null, false, [], []), Actor(creator));
        var task = await db.CorporateTasks.SingleAsync(entry => entry.Id == created.Id);
        Assert.Equal(creator.Id, task.AssigneeUserId);
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.GeneratePriorityAlertAsync(task.Id, task.Version, Actor(creator)))).StatusCode);
        Assert.Empty(await db.TaskNotifications.Where(entry => entry.EventType == "priority_requested").ToArrayAsync());
        await service.GeneratePriorityAlertAsync(task.Id, task.Version, Actor(coordinator));
        var recipients = await db.TaskNotifications.Where(entry => entry.TaskId == task.Id && entry.EventType == "priority_requested").Select(entry => entry.RecipientUserId).ToArrayAsync();
        var expected = (await db.UserDepartments.Where(link => link.DepartmentId == department.Id && link.IsCoordinator).Select(link => link.UserId).ToArrayAsync()).Concat(new[] { creator.Id, approver.Id }).Distinct().Order();
        Assert.Equal(expected, recipients.Order());
        Assert.DoesNotContain(outsider.Id, recipients);
        foreach (var person in new[] { creator, coordinator, approver })
            Assert.Contains((await service.GetModuleAsync(Actor(person))).Notifications, entry => entry.EventType == "priority_requested");
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.GeneratePriorityAlertAsync(task.Id, task.Version, Actor(outsider)))).StatusCode);
        Assert.Equal(409, (await Assert.ThrowsAsync<DomainException>(() => service.GeneratePriorityAlertAsync(task.Id, task.Version - 1, Actor(coordinator)))).StatusCode);
        var projected = (await service.GetModuleAsync(Actor(creator))).Tasks.Single(entry => entry.Id == task.Id);
        Assert.Equal(coordinator.DisplayName, projected.History.Single(entry => entry.EventType == "priority_requested").ActorName);
        await service.AssignAsync(new(task.Id, approver.Id, task.Version), Actor(creator));
        Assert.Equal(approver.Id, task.AssigneeUserId);
    }

    [Fact]
    public async Task Updating_sla_days_recalculates_linked_tasks_from_creation_and_preserves_unrelated_deadlines()
    {
        await using var db = CreateContext(); var (service, actor) = await InitializeAsync(db);
        var department = await db.TaskDepartments.SingleAsync(entry => entry.Name == "Suporte");
        var type = await db.TaskTypes.SingleAsync();
        var command = new SaveTaskSlaPolicyCommand(null, "1 dia útil", department.Id, null, null, 0, 0, 480, [1, 2, 3, 4, 5], "08:00", "16:00", 0, 0, true, [], true);
        var slaId = await service.SaveSlaPolicyAsync(command, actor);
        async Task<CorporateTask> Create(string title, Guid? policy, string creation)
        {
            var result = await service.CreateAsync(new(title, "Contexto", type.Id, null, null, department.Id, department.Id, null, null, null, null, "5511999990000", null, null, null, policy, false, [], []), actor);
            var task = await db.CorporateTasks.SingleAsync(entry => entry.Id == result.Id); task.CreatedAt = DateTimeOffset.Parse(creation); await db.SaveChangesAsync();
            await service.ChangeSlaAsync(new(task.Id, policy, task.Version), actor); return task;
        }
        var friday = await Create("Sexta-feira", slaId, "2026-10-23T08:00:00Z");
        var monday = await Create("Segunda-feira", slaId, "2026-10-26T08:00:00Z");
        var unrelated = await Create("Outro SLA", null, "2026-10-23T08:00:00Z");
        var oldVersion = friday.Version; var otherVersion = unrelated.Version;
        await service.SaveSlaPolicyAsync(command with { Id = slaId, Name = "3 dias úteis", CompletionMinutes = 3 * 480 }, actor);
        Assert.Equal(DateTimeOffset.Parse("2026-10-27T16:00:00Z"), friday.SlaDueAt);
        Assert.Equal(DateTimeOffset.Parse("2026-10-28T16:00:00Z"), monday.SlaDueAt);
        Assert.Equal(DateTimeOffset.Parse("2026-10-23T08:00:00Z"), friday.CreatedAt);
        Assert.Equal(oldVersion + 1, friday.Version); Assert.Equal(otherVersion, unrelated.Version); Assert.Null(unrelated.SlaDueAt);
        Assert.Equal(2, await db.TaskHistory.CountAsync(entry => entry.EventType == "sla_recalculated"));
        var projected = (await service.GetModuleAsync(actor)).Tasks.Single(entry => entry.Id == friday.Id);
        Assert.Equal(friday.SlaDueAt, projected.SlaDueAt); Assert.Equal(friday.Version, projected.Version);
        await service.SaveSlaPolicyAsync(command with { Id = slaId, Name = "Prazo renomeado", CompletionMinutes = 3 * 480 }, actor);
        Assert.Equal(oldVersion + 1, friday.Version);
        await service.SaveSlaPolicyAsync(command with { Id = slaId, Name = "2 dias úteis", CompletionMinutes = 2 * 480 }, actor);
        Assert.Equal(DateTimeOffset.Parse("2026-10-26T16:00:00Z"), friday.SlaDueAt);
        Assert.Equal(oldVersion + 2, friday.Version);
        friday.SlaDueAt = DateTimeOffset.Parse("2026-10-23T16:00:00Z"); await db.SaveChangesAsync();
        await service.SaveSlaPolicyAsync(command with { Id = slaId, Name = "2 dias úteis", CompletionMinutes = 2 * 480 }, actor);
        Assert.Equal(DateTimeOffset.Parse("2026-10-26T16:00:00Z"), friday.SlaDueAt);
        Assert.Equal(oldVersion + 3, friday.Version);
    }

    [Fact]
    public async Task Task_management_permission_alone_does_not_authorize_priority_requests()
    {
        await using var db = CreateContext(); var (service, actor) = await InitializeAsync(db);
        var department = await db.TaskDepartments.SingleAsync(entry => entry.Name == "Suporte"); var type = await db.TaskTypes.SingleAsync();
        var manager = new AppUser { Email = "priority-manager@test", DisplayName = "Gestor sem coordenação", CreatedBy = actor.Email }; db.Users.Add(manager); await db.SaveChangesAsync();
        var result = await service.CreateAsync(new("Permissão de prioridade", "Contexto", type.Id, null, null, department.Id, department.Id, null, null, null, null, "5511999990000", null, null, null, null, false, [], []), actor);
        var task = await db.CorporateTasks.SingleAsync(entry => entry.Id == result.Id);
        var managerActor = new ActorContext(manager.Email, manager.DisplayName, "Coordenador", "Suporte", [new("tasks", true, true, true, true, true, TaskCapabilities.All)]);
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.GeneratePriorityAlertAsync(task.Id, task.Version, managerActor))).StatusCode);
        manager.IsCoordinator = true; await db.SaveChangesAsync();
        await service.GeneratePriorityAlertAsync(task.Id, task.Version, managerActor);
        Assert.Contains(await db.TaskHistory.ToArrayAsync(), entry => entry.EventType == "priority_requested" && entry.ActorUserId == manager.Id);
    }

    [Fact]
    public async Task Creator_can_edit_details_with_version_validation_and_history()
    {
        await using var db = CreateContext(); var (service, actor) = await InitializeAsync(db);
        var department = await db.TaskDepartments.SingleAsync(x => x.Name == "Suporte");
        var type = await db.TaskTypes.SingleAsync();
        var created = await service.CreateAsync(new CreateCorporateTaskCommand(
            "Tarefa", "Descrição inicial", type.Id, null, null, department.Id, department.Id,
            null, null, "1001", null, "5511999990000", null, null, null, null, false, [], []), actor);
        var task = await db.CorporateTasks.SingleAsync(x => x.Id == created.Id);
        actor = actor with { FullAccess = false, Permissions = [new EffectivePermission("tasks", true, false, false, false, false)] };
        var version = task.Version;
        await service.UpdateDetailsAsync(new UpdateTaskDetailsCommand(task.Id, "description", "Nova descrição", null, version), actor);
        Assert.Equal("Nova descrição", task.Description);
        Assert.Equal(version + 1, task.Version);
        var stale = await Assert.ThrowsAsync<DomainException>(() => service.UpdateDetailsAsync(
            new UpdateTaskDetailsCommand(task.Id, "description", "Sobrescrita", null, version), actor));
        Assert.Equal(409, stale.StatusCode);
        var due = DateTimeOffset.UtcNow.AddDays(2);
        task.SlaDueAt = DateTimeOffset.UtcNow.AddDays(1);
        await service.UpdateDetailsAsync(new UpdateTaskDetailsCommand(task.Id, "dueAt", null, due, task.Version), actor);
        Assert.Equal(due, task.DueAt); Assert.Equal(due, task.SlaDueAt);
        var outsider = new AppUser { Email = "outsider-details@dontus.local", DisplayName = "Outro", CreatedBy = actor.Email };
        db.Users.Add(outsider); await db.SaveChangesAsync();
        var denied = await Assert.ThrowsAsync<DomainException>(() => service.UpdateDetailsAsync(
            new UpdateTaskDetailsCommand(task.Id, "description", "Não autorizado", null, task.Version), actor with { Email = outsider.Email }));
        Assert.Equal(403, denied.StatusCode);
        var invalid = await Assert.ThrowsAsync<DomainException>(() => service.UpdateDetailsAsync(
            new UpdateTaskDetailsCommand(task.Id, "description", " ", null, task.Version), actor));
        Assert.Equal("Nova descrição", task.Description);
        Assert.Contains(await db.TaskHistory.ToArrayAsync(), x => x.TaskId == task.Id && x.EventType == "details_changed");
    }

    [Theory]
    [InlineData("")]
    [InlineData("Texto com dois anexos")]
    public async Task Attachment_only_comment_supports_upload_and_deletion_but_rejects_empty_messages(string body)
    {
        await using var db = CreateContext(); var (service, actor) = await InitializeAsync(db);
        var department = await db.TaskDepartments.SingleAsync(x => x.Name == "Suporte");
        var type = await db.TaskTypes.SingleAsync();
        var task = await service.CreateAsync(new CreateCorporateTaskCommand(
            "Anexos", "Contexto", type.Id, null, null, department.Id, department.Id,
            null, null, "1001", null, "5511999990000", null, null, null, null, false, [], []), actor);
        await Assert.ThrowsAsync<DomainException>(() => service.AddCommentAsync(new(task.Id, "", []), actor));
        var commentId = await service.AddCommentAsync(new(task.Id, body, [], true, 2), actor);
        Assert.DoesNotContain((await service.GetModuleAsync(actor)).Tasks.Single(x => x.Id == task.Id).Comments, x => x.Id == commentId);
        await Assert.ThrowsAsync<DomainException>(() => service.PublishCommentAsync(task.Id, commentId, actor));
        Assert.False(await db.TaskHistory.AnyAsync(x => x.TaskId == task.Id && x.EventType == "comment_added"));
        await using var content = new MemoryStream(new byte[] { 1, 2, 3 });
        var attachmentId = await service.UploadAttachmentAsync(new(task.Id, commentId, "arquivo.txt", "text/plain", 3, content), actor);
        Assert.DoesNotContain((await service.GetModuleAsync(actor)).Tasks.Single(x => x.Id == task.Id).Comments, x => x.Id == commentId);
        await Assert.ThrowsAsync<DomainException>(() => service.PublishCommentAsync(task.Id, commentId, actor));
        await using var secondContent = new MemoryStream(new byte[] { 4, 5, 6 });
        await service.UploadAttachmentAsync(new(task.Id, commentId, "segundo.txt", "text/plain", 3, secondContent), actor);
        await service.PublishCommentAsync(task.Id, commentId, actor);
        await service.PublishCommentAsync(task.Id, commentId, actor);
        Assert.Equal(1, await db.TaskHistory.CountAsync(x => x.TaskId == task.Id && x.EventType == "comment_added"));
        var comment = (await service.GetModuleAsync(actor)).Tasks.Single(x => x.Id == task.Id).Comments.Single(x => x.Id == commentId);
        Assert.Equal(body, comment.Body);
        Assert.Contains(comment.Attachments, x => x.Id == attachmentId);
        await service.DeleteAttachmentAsync(attachmentId, actor);
        Assert.False(await db.TaskAttachments.AnyAsync(x => x.Id == attachmentId));
    }

    [Fact]
    public async Task Attachments_and_comments_of_other_people_cannot_be_changed_but_each_person_manages_their_own()
    {
        await using var db = CreateContext(); var (service, admin) = await InitializeAsync(db);
        var support = await db.TaskDepartments.SingleAsync(x => x.Name == "Suporte"); var type = await db.TaskTypes.SingleAsync();
        var owner = new AppUser { Email = "att-owner@test", DisplayName = "Responsável", CreatedBy = "tests" };
        var observer = new AppUser { Email = "att-observer@test", DisplayName = "Colega do setor", CreatedBy = "tests" };
        db.Users.AddRange(owner, observer);
        db.UserDepartments.AddRange(new UserDepartment { UserId = owner.Id, DepartmentId = support.Id }, new UserDepartment { UserId = observer.Id, DepartmentId = support.Id });
        await db.SaveChangesAsync();
        var task = await service.CreateAsync(new("Anexos de cada um", "Descrição", type.Id, null, null, support.Id, support.Id, owner.Id, null, "123456", "Clínica", "5511999990000", null, null, null, null, false, [], []), admin);
        ActorContext Actor(AppUser person) => new(person.Email, person.DisplayName, "Colaborador", "",
            [new("tasks", true, false, true, false, false)]);
        var (ownerActor, observerActor) = (Actor(owner), Actor(observer));

        await using var taskFileContent = new MemoryStream([1, 2, 3]);
        var ownerTaskFile = await service.UploadAttachmentAsync(new(task.Id, null, "do-responsavel.pdf", "application/pdf", 3, taskFileContent), ownerActor);
        var commentId = await service.AddCommentAsync(new(task.Id, "Comentário do colega", [], true, 1), observerActor);
        await using var commentFileContent = new MemoryStream([4, 5, 6]);
        var observerFile = await service.UploadAttachmentAsync(new(task.Id, commentId, "do-colega.txt", "text/plain", 3, commentFileContent), observerActor);
        await service.PublishCommentAsync(task.Id, commentId, observerActor);

        var saved = (await service.GetModuleAsync(ownerActor)).Tasks.Single(x => x.Id == task.Id);
        Assert.Equal(observer.Id, Assert.Single(saved.Comments.Single(x => x.Id == commentId).Attachments).UploadedByUserId);
        Assert.Equal(owner.Id, Assert.Single(saved.Attachments).UploadedByUserId);

        // Ninguém edita, anexa nem apaga o que é de outra pessoa.
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.UpdateCommentAsync(new(task.Id, commentId, "Editado por outro"), ownerActor))).StatusCode);
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.DeleteAttachmentAsync(observerFile, ownerActor))).StatusCode);
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.DeleteAttachmentAsync(ownerTaskFile, observerActor))).StatusCode);
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.DeleteAttachmentAsync(observerFile, admin))).StatusCode);
        await using var intruder = new MemoryStream([7, 8, 9]);
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.UploadAttachmentAsync(new(task.Id, commentId, "intruso.txt", "text/plain", 3, intruder), ownerActor))).StatusCode);
        Assert.Equal(2, await db.TaskAttachments.CountAsync(x => x.TaskId == task.Id));

        // Cada um apaga o próprio, mesmo quem não participa da tarefa.
        await service.DeleteAttachmentAsync(observerFile, observerActor);
        await service.DeleteAttachmentAsync(ownerTaskFile, ownerActor);
        Assert.Empty(db.TaskAttachments.Where(x => x.TaskId == task.Id));
    }

    [Fact]
    public async Task A_task_in_the_dev_board_is_only_concluded_from_the_last_column_and_notifies_the_requester()
    {
        await using var db = CreateContext(); var s = await DevelopmentScenarioAsync(db);
        await s.Service.SendToDevelopmentAsync(new(s.Task.Id, s.Release.Id, null, null, s.Task.Version), s.CoordinatorActor);
        var resolved = await db.TaskStatuses.SingleAsync(x => x.Name == "Resolvida");

        var blocked = await Assert.ThrowsAsync<DomainException>(() =>
            s.Service.ChangeStatusAsync(new(s.Task.Id, resolved.Id, "Pronto", s.Task.Version), s.Admin));
        Assert.Contains("Em produção", blocked.Message);
        Assert.Null(s.Task.CompletedAt);

        await s.Service.MoveDevelopmentAsync(new(s.Task.Id, "Em produção", s.Task.Version), s.DeveloperActor);
        Assert.Contains(await db.TaskNotifications.ToArrayAsync(), x => x.TaskId == s.Task.Id && x.EventType == "development_ready");

        await s.Service.ChangeStatusAsync(new(s.Task.Id, resolved.Id, "Pronto", s.Task.Version), s.Admin);
        Assert.NotNull(s.Task.CompletedAt);
    }

    [Fact]
    public async Task Sending_moves_the_task_to_the_development_department_and_leaving_the_board_keeps_it_there()
    {
        await using var db = CreateContext(); var s = await DevelopmentScenarioAsync(db);
        var support = await db.TaskDepartments.SingleAsync(x => x.Name == "Suporte");
        var development = await db.TaskDepartments.SingleAsync(x => x.Name == TaskService.DevelopmentDepartmentName);
        var type = await db.TaskTypes.SingleAsync();
        if (!await db.TaskTypeDepartments.AnyAsync(x => x.TaskTypeId == type.Id && x.DepartmentId == support.Id))
        { db.TaskTypeDepartments.Add(new() { TaskTypeId = type.Id, DepartmentId = support.Id }); await db.SaveChangesAsync(); }
        // O coordenador de Desenvolvimento é o responsável: é assim que a tarefa chega a ele para validação.
        var created = await s.Service.CreateAsync(new("Pedido do suporte", "Descrição", type.Id, null, null, support.Id, support.Id, s.Coordinator.Id, null, null, null, "5511999990000", null, null, null, null, false, [], []), s.Admin);
        var task = await db.CorporateTasks.SingleAsync(x => x.Id == created.Id);
        Assert.Equal(support.Id, task.CurrentDepartmentId);

        await s.Service.SendToDevelopmentAsync(new(task.Id, s.Release.Id, s.Developer.Id, null, task.Version), s.CoordinatorActor);

        // Quem deixou de ser responsável continua na tarefa como colaborador e mantém o acesso.
        Assert.Equal(s.Developer.Id, task.AssigneeUserId);
        Assert.True(await db.TaskParticipants.AnyAsync(x => x.TaskId == task.Id && x.UserId == s.Coordinator.Id));
        Assert.Contains((await s.Service.GetModuleAsync(s.CoordinatorActor)).Tasks, x => x.Id == task.Id);
        // Passando a responsabilidade adiante, o desenvolvedor também permanece como colaborador.
        await s.Service.AssignAsync(new(task.Id, s.Coordinator.Id, task.Version), s.DeveloperActor);
        Assert.True(await db.TaskParticipants.AnyAsync(x => x.TaskId == task.Id && x.UserId == s.Developer.Id));

        Assert.Equal(development.Id, task.CurrentDepartmentId);
        Assert.Equal(support.Id, task.SourceDepartmentId);
        Assert.Null(task.CompletedAt);
        Assert.False(task.Cancelled);
        Assert.Equal(TaskService.DevelopmentFirstStage, task.DevelopmentStage);
        Assert.Contains(await db.TaskHistory.ToArrayAsync(), x => x.TaskId == task.Id && x.Summary.Contains("setor alterado"));

        await s.Service.RemoveFromDevelopmentAsync(new(task.Id, task.Version), s.DeveloperActor);
        Assert.Equal("", task.DevelopmentStage);
        Assert.Equal(development.Id, task.CurrentDepartmentId);
    }

    [Fact]
    public async Task Cancelling_a_task_removes_it_from_the_dev_board()
    {
        await using var db = CreateContext(); var s = await DevelopmentScenarioAsync(db);
        await s.Service.SendToDevelopmentAsync(new(s.Task.Id, s.Release.Id, null, null, s.Task.Version), s.CoordinatorActor);
        var cancelled = await db.TaskStatuses.FirstAsync(x => x.Name.Contains("Cancel"));

        await s.Service.ChangeStatusAsync(new(s.Task.Id, cancelled.Id, "Não será feito", s.Task.Version), s.Admin);

        Assert.True(s.Task.Cancelled);
        Assert.Equal("", s.Task.DevelopmentStage);
        Assert.Null(s.Task.DevelopmentVersionId);
    }

    [Fact]
    public async Task Development_team_changes_the_version_or_removes_the_task_from_the_board()
    {
        await using var db = CreateContext(); var s = await DevelopmentScenarioAsync(db);
        var next = new WorkItem { Module = "ti", RecordType = "Versão", Title = "202612.0002", Status = "Planejada", CreatedBy = "tests",
            Description = "{\"kind\":\"developmentRelease\"}" };
        db.WorkItems.Add(next); await db.SaveChangesAsync();
        await s.Service.SendToDevelopmentAsync(new(s.Task.Id, s.Release.Id, null, null, s.Task.Version), s.CoordinatorActor);
        var viewer = new ActorContext("v@test", "Leitor", "Colaborador", "", [new("tasks", true, false, false, false, false), new("ti", true, false, false, false, false)]);

        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() =>
            s.Service.ChangeDevelopmentVersionAsync(new(s.Task.Id, next.Id, s.Task.Version), viewer))).StatusCode);
        await Assert.ThrowsAsync<DomainException>(() =>
            s.Service.ChangeDevelopmentVersionAsync(new(s.Task.Id, Guid.NewGuid(), s.Task.Version), s.DeveloperActor));

        await s.Service.ChangeDevelopmentVersionAsync(new(s.Task.Id, next.Id, s.Task.Version), s.DeveloperActor);
        Assert.Equal(next.Id, s.Task.DevelopmentVersionId);
        Assert.Equal(TaskService.DevelopmentFirstStage, s.Task.DevelopmentStage);

        await s.Service.RemoveFromDevelopmentAsync(new(s.Task.Id, s.Task.Version), s.DeveloperActor);
        Assert.Equal("", s.Task.DevelopmentStage);
        Assert.Null(s.Task.DevelopmentVersionId);
        Assert.Null(s.Task.CompletedAt);
        await Assert.ThrowsAsync<DomainException>(() =>
            s.Service.RemoveFromDevelopmentAsync(new(s.Task.Id, s.Task.Version), s.DeveloperActor));
    }

    [Fact]
    public async Task Closing_a_version_moves_only_the_pending_tasks_and_a_version_with_tasks_cannot_be_deleted()
    {
        await using var db = CreateContext(); var s = await DevelopmentScenarioAsync(db);
        var next = new WorkItem { Module = "ti", RecordType = "Versão", Title = "202612.0002", Status = "Planejada", CreatedBy = "tests",
            Description = "{\"kind\":\"developmentRelease\"}" };
        db.WorkItems.Add(next); await db.SaveChangesAsync();
        await s.Service.SendToDevelopmentAsync(new(s.Task.Id, s.Release.Id, null, null, s.Task.Version), s.CoordinatorActor);

        await Assert.ThrowsAsync<DomainException>(() =>
            s.Service.MoveDevelopmentTasksAsync(new(s.Release.Id, s.Release.Id), s.DeveloperActor));
        await s.Service.MoveDevelopmentTasksAsync(new(s.Release.Id, next.Id), s.DeveloperActor);
        Assert.Equal(next.Id, s.Task.DevelopmentVersionId);
        // Já não há pendentes na versão de origem.
        await Assert.ThrowsAsync<DomainException>(() =>
            s.Service.MoveDevelopmentTasksAsync(new(s.Release.Id, next.Id), s.DeveloperActor));

        var operations = new OperationsService(db);
        var deleteError = await Assert.ThrowsAsync<DomainException>(() => operations.DeleteWorkItemAsync(next.Id, s.Admin));
        Assert.Contains("dev board", deleteError.Message);
        await operations.DeleteWorkItemAsync(s.Release.Id, s.Admin);
        Assert.False(await db.WorkItems.AnyAsync(x => x.Id == s.Release.Id));
    }

    [Fact]
    public async Task Completing_a_version_moves_open_tasks_to_the_last_column_and_completes_them()
    {
        await using var db = CreateContext(); var s = await DevelopmentScenarioAsync(db);
        await s.Service.SendToDevelopmentAsync(new(s.Task.Id, s.Release.Id, null, null, s.Task.Version), s.CoordinatorActor);

        // Concluir em lote dispensa a aprovação: só quem gerencia tarefas pode.
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() =>
            s.Service.CompleteDevelopmentVersionAsync(new(s.Release.Id), s.DeveloperActor))).StatusCode);
        await Assert.ThrowsAsync<DomainException>(() =>
            s.Service.CompleteDevelopmentVersionAsync(new(Guid.NewGuid()), s.Admin));
        Assert.Null(s.Task.CompletedAt);

        Assert.Equal(1, await s.Service.CompleteDevelopmentVersionAsync(new(s.Release.Id), s.Admin));

        Assert.NotNull(s.Task.CompletedAt);
        Assert.False(s.Task.Cancelled);
        Assert.Equal("Em produção", s.Task.DevelopmentStage);
        var status = await db.TaskStatuses.SingleAsync(x => x.Id == s.Task.StatusId);
        Assert.True(status.IsFinal);
        var history = await db.TaskHistory.Where(x => x.TaskId == s.Task.Id).ToArrayAsync();
        Assert.Contains(history, x => x.EventType == "development_moved");
        Assert.Contains(history, x => x.EventType == "completed");

        // Já não há tarefas abertas: não conclui nada de novo.
        Assert.Equal(0, await s.Service.CompleteDevelopmentVersionAsync(new(s.Release.Id), s.Admin));

        // Versão concluída não recebe mais tarefas.
        s.Release.Description = "{\"kind\":\"developmentRelease\",\"status\":\"Concluída\"}";
        await db.SaveChangesAsync();
        var department = await db.TaskDepartments.SingleAsync(x => x.Name == TaskService.DevelopmentDepartmentName);
        var created = await s.Service.CreateAsync(NewTask("Outra entrega", (await db.TaskTypes.SingleAsync()).Id, department.Id), s.Admin);
        var other = await db.CorporateTasks.SingleAsync(x => x.Id == created.Id);
        var error = await Assert.ThrowsAsync<DomainException>(() => s.Service.SendToDevelopmentAsync(
            new(other.Id, s.Release.Id, null, null, other.Version), s.CoordinatorActor));
        Assert.Contains("concluída", error.Message);
        Assert.Equal(0, await s.Service.CompleteDevelopmentVersionAsync(new(s.Release.Id), s.Admin));
    }

    private static CreateCorporateTaskCommand NewTask(string title, Guid typeId, Guid departmentId) =>
        new(title, "Descrição", typeId, null, null, departmentId, departmentId, null, null, null, null, "5511999990000", null, null, null, null, false, [], []);

    private sealed record DevelopmentScenario(
        TaskService Service, ActorContext Admin, CorporateTask Task, AppUser Coordinator, AppUser Developer,
        ActorContext CoordinatorActor, ActorContext DeveloperActor, WorkItem Release);

    // Tarefa no setor Desenvolvimento, um coordenador e um desenvolvedor do setor e uma versão cadastrada.
    private static async Task<DevelopmentScenario> DevelopmentScenarioAsync(OperationsDbContext db)
    {
        var (service, admin) = await InitializeAsync(db);
        var developmentDepartment = await db.TaskDepartments.SingleAsync(x => x.Name == TaskService.DevelopmentDepartmentName);
        var type = await db.TaskTypes.SingleAsync();
        if (!await db.TaskTypeDepartments.AnyAsync(x => x.TaskTypeId == type.Id && x.DepartmentId == developmentDepartment.Id))
            db.TaskTypeDepartments.Add(new() { TaskTypeId = type.Id, DepartmentId = developmentDepartment.Id });
        var coordinator = new AppUser { Email = "dev-coord@test", DisplayName = "Coordenador Dev", CreatedBy = "tests" };
        var developer = new AppUser { Email = "dev-member@test", DisplayName = "Desenvolvedor", CreatedBy = "tests" };
        db.Users.AddRange(coordinator, developer);
        db.UserDepartments.AddRange(
            new() { UserId = coordinator.Id, DepartmentId = developmentDepartment.Id, IsCoordinator = true },
            new() { UserId = developer.Id, DepartmentId = developmentDepartment.Id });
        var release = new WorkItem { Module = "ti", RecordType = "Versão", Title = "202612.0001", Status = "Planejada", CreatedBy = "tests",
            Description = "{\"kind\":\"developmentRelease\"}" };
        db.WorkItems.Add(release);
        await db.SaveChangesAsync();
        var created = await service.CreateAsync(NewTask("Erro na agenda", type.Id, developmentDepartment.Id), admin);
        var task = await db.CorporateTasks.SingleAsync(x => x.Id == created.Id);
        var coordinatorActor = new ActorContext(coordinator.Email, coordinator.DisplayName, "Colaborador", "", [new("tasks", true, false, true, false, false), new("ti", true, false, true, false, false)]);
        var developerActor = new ActorContext(developer.Email, developer.DisplayName, "Colaborador", "", [new("tasks", true, false, true, false, false), new("ti", true, false, true, false, false)]);
        return new(service, admin, task, coordinator, developer, coordinatorActor, developerActor, release);
    }

    [Fact]
    public async Task New_tasks_do_not_enter_the_dev_board_until_the_coordinator_sends_them()
    {
        await using var db = CreateContext(); var s = await DevelopmentScenarioAsync(db);

        Assert.Equal("", s.Task.DevelopmentStage);
        Assert.Null(s.Task.DevelopmentVersionId);
        Assert.True((await s.Service.GetModuleAsync(s.CoordinatorActor)).CanManageDevelopment);
        Assert.False((await s.Service.GetModuleAsync(s.DeveloperActor)).CanManageDevelopment);
        await Assert.ThrowsAsync<DomainException>(() => s.Service.MoveDevelopmentAsync(new(s.Task.Id, "Ajuste", s.Task.Version), s.Admin));
    }

    [Fact]
    public async Task Coordinator_sends_the_task_to_the_version_board_with_an_optional_assignee()
    {
        await using var db = CreateContext(); var s = await DevelopmentScenarioAsync(db);
        var statusBefore = s.Task.StatusId;
        var departmentBefore = s.Task.CurrentDepartmentId;
        var workItemsBefore = await db.WorkItems.CountAsync();

        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => s.Service.SendToDevelopmentAsync(
            new(s.Task.Id, s.Release.Id, null, null, s.Task.Version), s.DeveloperActor))).StatusCode);
        await Assert.ThrowsAsync<DomainException>(() => s.Service.SendToDevelopmentAsync(
            new(s.Task.Id, Guid.NewGuid(), null, null, s.Task.Version), s.CoordinatorActor));
        Assert.Equal(409, (await Assert.ThrowsAsync<DomainException>(() => s.Service.SendToDevelopmentAsync(
            new(s.Task.Id, s.Release.Id, null, null, s.Task.Version - 1), s.CoordinatorActor))).StatusCode);

        await s.Service.SendToDevelopmentAsync(new(s.Task.Id, s.Release.Id, s.Developer.Id, null, s.Task.Version), s.CoordinatorActor);

        Assert.Equal(TaskService.DevelopmentFirstStage, s.Task.DevelopmentStage);
        Assert.Equal(s.Release.Id, s.Task.DevelopmentVersionId);
        Assert.Equal(s.Developer.Id, s.Task.AssigneeUserId);
        Assert.Null(s.Task.CompletedAt);
        Assert.Equal(statusBefore, s.Task.StatusId);
        Assert.Equal(departmentBefore, s.Task.CurrentDepartmentId);
        Assert.Equal(workItemsBefore, await db.WorkItems.CountAsync());
        Assert.Contains(await db.TaskHistory.ToArrayAsync(), x => x.TaskId == s.Task.Id && x.EventType == "development_sent");
        await Assert.ThrowsAsync<DomainException>(() => s.Service.SendToDevelopmentAsync(
            new(s.Task.Id, s.Release.Id, null, null, s.Task.Version), s.CoordinatorActor));
    }

    [Fact]
    public async Task Sending_without_assignee_keeps_the_current_one_and_the_team_moves_the_card()
    {
        await using var db = CreateContext(); var s = await DevelopmentScenarioAsync(db);
        var assigneeBefore = s.Task.AssigneeUserId;
        await s.Service.SendToDevelopmentAsync(new(s.Task.Id, s.Release.Id, null, null, s.Task.Version), s.CoordinatorActor);
        Assert.Equal(assigneeBefore, s.Task.AssigneeUserId);

        // A equipe de TI vê a tarefa no board e move entre colunas.
        var visible = Assert.Single((await s.Service.GetModuleAsync(s.DeveloperActor)).Tasks, x => x.Id == s.Task.Id);
        Assert.True(visible.IsDevelopment);
        Assert.Equal(s.Release.Id, visible.DevelopmentVersionId);
        Assert.Equal(409, (await Assert.ThrowsAsync<DomainException>(() =>
            s.Service.MoveDevelopmentAsync(new(s.Task.Id, "Desenvolvimento", s.Task.Version - 1), s.DeveloperActor))).StatusCode);
        await s.Service.MoveDevelopmentAsync(new(s.Task.Id, "Desenvolvimento", s.Task.Version), s.DeveloperActor);
        Assert.Equal("Desenvolvimento", s.Task.DevelopmentStage);
        Assert.Contains(await db.TaskHistory.ToArrayAsync(), x => x.TaskId == s.Task.Id && x.EventType == "development_moved");

        // Quem só vê Desenvolvimento não movimenta.
        var viewer = new AppUser { Email = "dev-viewer@test", DisplayName = "Leitor", CreatedBy = "tests" };
        db.Users.Add(viewer); await db.SaveChangesAsync();
        var viewerActor = new ActorContext(viewer.Email, viewer.DisplayName, "Colaborador", "", [new("tasks", true, false, false, false, false), new("ti", true, false, false, false, false)]);
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() =>
            s.Service.MoveDevelopmentAsync(new(s.Task.Id, "Correção", s.Task.Version), viewerActor))).StatusCode);
    }

    private static async Task<(TaskService Service, ActorContext Actor)> InitializeAsync(
        OperationsDbContext db,
        ITaskFileStorage? storage = null)
    {
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["AccessControl:BootstrapAdminEmail"] = "gestor@dontus.local",
                ["AccessControl:BootstrapAdminName"] = "Gestor Dontus",
            }).Build();
        var access = new AccessControlService(db, configuration, new RecordingPasswordEmailSender());
        await access.InitializeAsync();
        var service = new TaskService(db, storage);
        await service.InitializeAsync();
        var actor = await access.ResolveActorAsync(new AuthenticatedIdentity("gestor@dontus.local", "Gestor"));
        return (service, actor);
    }

    private static OperationsDbContext CreateContext()
    {
        var options = new DbContextOptionsBuilder<OperationsDbContext>()
            .UseInMemoryDatabase($"dontus-task-tests-{Guid.NewGuid():N}")
            .Options;
        return new OperationsDbContext(options);
    }

    private sealed class FakeTaskFileStorage : ITaskFileStorage
    {
        public string StoredKey { get; private set; } = "";

        public async Task StoreAsync(
            string key,
            Stream content,
            string contentType,
            long sizeBytes,
            CancellationToken cancellationToken = default)
        {
            StoredKey = key;
            await content.CopyToAsync(Stream.Null, cancellationToken);
        }

        public Task DeleteAsync(string key, CancellationToken cancellationToken = default) =>
            Task.CompletedTask;

        public string CreateDownloadUrl(string key, string fileName, string contentType) =>
            $"https://files.local/{key}";
    }
}
