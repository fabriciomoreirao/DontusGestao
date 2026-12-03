using Dontus.Operations.Application;
using Dontus.Operations.Domain;
using Dontus.Operations.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

namespace Dontus.Operations.Tests;

public sealed class AccessControlServiceTests
{
    [Theory]
    [InlineData(7)]
    [InlineData(45)]
    [InlineData(400)]
    public async Task Creates_and_edits_employees_with_future_start_dates_and_preserves_them_in_hr(int daysAhead)
    {
        await using var db = CreateContext(); var service = CreateService(db); await service.InitializeAsync();
        var admin = await service.ResolveActorAsync(new AuthenticatedIdentity("gestor@dontus.local", "Gestor"));
        var department = await service.SaveEmployeeDepartmentAsync(new(null, "Admissão futura", "", true), admin);
        var level = await service.SaveEmployeeLevelAsync(new(null, "Nível futuro", "", true), admin);
        var future = DateOnly.FromDateTime(DateTime.UtcNow).AddDays(daysAhead);
        var command = new CreateEmployeeCommand("Colaborador futuro", "futuro@test.local", new(1995, 3, 11), future, [department], level, null, "Analista", false, []);
        var created = await service.CreateEmployeeAsync(command, admin);
        Assert.Equal(future, (await db.Users.SingleAsync(user => user.Id == created.Id)).StartedAt);
        var record = await db.WorkItems.SingleAsync(item => item.Module == "hr" && item.OriginId == created.Id);
        using (var detail = System.Text.Json.JsonDocument.Parse(record.Description))
            Assert.Equal(future.ToString("yyyy-MM-dd"), detail.RootElement.GetProperty("startedAt").GetString());
        var updated = future.AddDays(15);
        await service.UpdateEmployeeAsync(new(created.Id, command.DisplayName, command.Email, command.BirthDate, updated, [department], level, null, "Analista", false, [], true), admin);
        Assert.Equal(updated, (await service.GetManagementAsync(admin)).Employees.Single(user => user.Id == created.Id).StartedAt);
        using (var detail = System.Text.Json.JsonDocument.Parse(record.Description))
            Assert.Equal(updated.ToString("yyyy-MM-dd"), detail.RootElement.GetProperty("startedAt").GetString());
        var futureBirth = DateOnly.FromDateTime(DateTime.UtcNow).AddDays(1);
        await Assert.ThrowsAsync<DomainException>(() => service.CreateEmployeeAsync(command with { Email = "invalid-birth@test.local", BirthDate = futureBirth }, admin));
        await Assert.ThrowsAsync<DomainException>(() => service.UpdateEmployeeAsync(new(created.Id, command.DisplayName, command.Email, futureBirth, updated, [department], level, null, "Analista", false, [], true), admin));
    }

    [Fact]
    public async Task Authorization_snapshot_survives_new_service_instances_and_legacy_sessions_are_initialized_once()
    {
        var options = new DbContextOptionsBuilder<OperationsDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new OperationsDbContext(options);
        var access = CreateService(db); await access.InitializeAsync();
        var user = await db.Users.SingleAsync();
        const string token = "legacy-session-token";
        db.LocalAuthSessions.Add(new LocalAuthSession
        {
            UserId = user.Id,
            ExpiresAt = DateTimeOffset.UtcNow.AddHours(1),
            TokenHash = Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(token))).ToLowerInvariant(),
        });
        await db.SaveChangesAsync();
        var auth = new LocalAuthenticationService(db, new NullPasswordRecoveryEmailSender(), access);
        Assert.True((await auth.ResolveSessionAsync(token))!.SessionActor!.FullAccess);
        Assert.NotEmpty((await db.LocalAuthSessions.SingleAsync()).AuthorizationJson);
        // Simulate a different request/replica after the administrator changes group membership.
        db.UserAccessGroups.RemoveRange(await db.UserAccessGroups.ToListAsync());
        await db.SaveChangesAsync();
        await using var nextDb = new OperationsDbContext(options);
        var nextAccess = CreateService(nextDb);
        var nextAuth = new LocalAuthenticationService(nextDb, new NullPasswordRecoveryEmailSender(), nextAccess);
        Assert.True((await nextAccess.ResolveActorAsync((await nextAuth.ResolveSessionAsync(token))!)).FullAccess);
        Assert.False((await nextAccess.ResolveActorAsync(new(user.Email, user.DisplayName))).FullAccess);
        var nextLogin = await nextAuth.LoginAsync(user.Email, "dontus_teste_2026");
        Assert.False((await nextAuth.ResolveSessionAsync(nextLogin.Token))!.SessionActor!.FullAccess);
        await nextAuth.SignOutAsync(token);
        Assert.Null(await nextAuth.ResolveSessionAsync(token));
    }

    [Fact]
    public async Task Permission_changes_apply_on_next_login_and_inactive_groups_grant_nothing_to_new_sessions()
    {
        await using var db = CreateContext(); var access = CreateService(db); await access.InitializeAsync();
        var bootstrap = await db.Users.SingleAsync();
        var admin = await access.ResolveActorAsync(new(bootstrap.Email, bootstrap.DisplayName));
        var groupId = await access.CreateGroupAsync(new("Grupo de teste", "Teste de revogação", true), admin);
        await access.UpdateGroupAsync(new(groupId, "Grupo de teste", "", true, [new("notes", true, true, true, false, false)]), admin);
        var userId = await access.CreateUserAsync(new("session@test.local", "Sessão de teste", "Suporte", true, [groupId]), admin);
        (await db.Users.SingleAsync(user => user.Id == userId)).PasswordHash = bootstrap.PasswordHash;
        await db.SaveChangesAsync();
        var auth = new LocalAuthenticationService(db, new NullPasswordRecoveryEmailSender(), access);
        var login = await auth.LoginAsync("session@test.local", "dontus_teste_2026");
        var identity = (await auth.ResolveSessionAsync(login.Token))!;
        Assert.True((await access.ResolveActorAsync(identity)).HasPermission("notes", "edit"));
        await access.UpdateGroupAsync(new(groupId, "Grupo de teste", "", true, [new("notes", true, false, false, false, false)]), admin);
        var restricted = await access.ResolveActorAsync((await auth.ResolveSessionAsync(login.Token))!);
        Assert.True(restricted.HasPermission("notes", "view"));
        Assert.True(restricted.HasPermission("notes", "edit"));
        await auth.SignOutAsync(login.Token);
        Assert.Null(await auth.ResolveSessionAsync(login.Token));
        var nextLogin = await auth.LoginAsync("session@test.local", "dontus_teste_2026");
        Assert.False((await access.ResolveActorAsync((await auth.ResolveSessionAsync(nextLogin.Token))!)).HasPermission("notes", "edit"));
        await access.UpdateGroupAsync(new(groupId, "Grupo de teste", "", false, [new("notes", true, true, true, true, true)]), admin);
        var finalLogin = await auth.LoginAsync("session@test.local", "dontus_teste_2026");
        Assert.Empty((await access.ResolveActorAsync((await auth.ResolveSessionAsync(finalLogin.Token))!)).Permissions!);
    }

    [Fact]
    public async Task The_last_active_administrator_cannot_be_blocked_or_have_administration_removed()
    {
        await using var db = CreateContext(); var access = CreateService(db); await access.InitializeAsync();
        var admin = await access.ResolveActorAsync(new("gestor@dontus.local", "Gestor"));
        var user = await db.Users.Include(entry => entry.Groups).SingleAsync();
        Assert.Equal(409, (await Assert.ThrowsAsync<DomainException>(() => access.UpdateUserAsync(
            new(user.Id, user.Email, user.DisplayName, user.Department, false, user.Groups.Select(group => group.GroupId).ToArray()), admin))).StatusCode);
        var adminGroup = await db.AccessGroups.SingleAsync(group => group.IsSystem);
        Assert.Equal(409, (await Assert.ThrowsAsync<DomainException>(() => access.UpdateGroupAsync(
            new(adminGroup.Id, adminGroup.Name, adminGroup.Description, true, []), admin))).StatusCode);
    }

    [Fact]
    public async Task Startup_preserves_revoked_collaborator_permissions_and_disabled_groups()
    {
        await using var db = CreateContext(); var service = CreateService(db); await service.InitializeAsync();
        var admin = await service.ResolveActorAsync(new AuthenticatedIdentity("gestor@dontus.local", "Gestor"));
        var group = await db.AccessGroups.Include(entry => entry.Permissions).SingleAsync(entry => entry.Name == "Colaboradores");
        await service.UpdateGroupAsync(new(group.Id, group.Name, group.Description, false,
            [new GroupPermissionDto("dashboard", true, false, false, false, false)]), admin);
        await service.InitializeAsync();
        Assert.False(group.Active);
        Assert.All(group.Permissions.Where(permission => permission.Screen != "dashboard"), permission =>
        {
            Assert.False(permission.CanView); Assert.False(permission.CanCreate); Assert.False(permission.CanEdit);
        });
    }

    [Fact]
    public async Task A_blocked_user_cannot_resolve_permissions_or_keep_using_an_existing_session()
    {
        await using var db = CreateContext(); var service = CreateService(db); await service.InitializeAsync();
        var user = await db.Users.SingleAsync();
        var auth = new LocalAuthenticationService(db, new NullPasswordRecoveryEmailSender(), service);
        var login = await auth.LoginAsync(user.Email, "dontus_teste_2026");
        Assert.NotNull(await auth.ResolveSessionAsync(login.Token));
        user.BlockedAt = DateTimeOffset.UtcNow;
        await db.SaveChangesAsync();
        Assert.Null(await auth.ResolveSessionAsync(login.Token));
        await Assert.ThrowsAsync<DomainException>(() => auth.LoginAsync(user.Email, "dontus_teste_2026"));
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => service.ResolveActorAsync(new(user.Email, user.DisplayName)))).StatusCode);
    }

    [Fact]
    public async Task Initializes_bootstrap_administrator_with_all_screens()
    {
        await using var db = CreateContext();
        var service = CreateService(db);

        await service.InitializeAsync();
        var actor = await service.ResolveActorAsync(
            new AuthenticatedIdentity("gestor@dontus.local", "Gestor"));

        Assert.True(actor.HasPermission("admin", "manage"));
        Assert.True(actor.HasCapability("support", ScreenCatalog.ViewIndicatorsCapability));
        Assert.Equal(ScreenCatalog.All.Count, actor.Permissions!.Count);
        Assert.Single(await db.Users.ToListAsync());
        var groups = await db.AccessGroups.OrderBy(group => group.Name).ToListAsync();
        Assert.Equal(2, groups.Count);
        Assert.Contains(groups, group => group.Name == "Administradores");
        Assert.Contains(groups, group => group.Name == "Colaboradores");
    }

    [Fact]
    public async Task Full_access_grants_all_actions_and_portal_links_even_with_incomplete_permission_rows()
    {
        await using var db = CreateContext();
        var access = CreateService(db); await access.InitializeAsync();
        var group = await db.AccessGroups.Include(x => x.Permissions).SingleAsync(x => x.Name == "Administradores");
        db.GroupPermissions.RemoveRange(group.Permissions); await db.SaveChangesAsync();
        var actor = await access.ResolveActorAsync(new("gestor@dontus.local", "Gestor"));
        Assert.True(actor.FullAccess);
        foreach (var screen in ScreenCatalog.All)
            foreach (var action in new[] { "view", "create", "edit", "approve", "manage" }) Assert.True(actor.HasPermission(screen.Code, action));
        Assert.True(actor.HasPermission("futureModule", "manage"));
        Assert.True(actor.HasCapability("futureModule", "futureAction"));
        var operations = new OperationsService(db);
        var linkId = await operations.SaveCustomerCatalogAsync(null, "portalLink", "Portal de teste", "{\"url\":\"https://sistema.dontus.com.br\"}", true, actor);
        await operations.SaveCustomerCatalogAsync(linkId, "portalLink", "Portal atualizado", "{\"url\":\"https://ambiente.dontus.com.br\"}", true, actor);
        Assert.Equal("Portal atualizado", (await db.CustomerCatalogOptions.SingleAsync(x => x.Id == linkId)).Name);
        Assert.True((await operations.GetSnapshotAsync(actor)).User.FullAccess);
        await operations.DeleteCustomerCatalogAsync(linkId, actor);
        Assert.False(await db.CustomerCatalogOptions.AnyAsync(x => x.Id == linkId));
    }

    [Fact]
    public async Task Employee_full_access_checkbox_is_effective_and_removing_it_revokes_the_grant()
    {
        await using var db = CreateContext(); var access = CreateService(db); await access.InitializeAsync();
        var admin = await access.ResolveActorAsync(new("gestor@dontus.local", "Gestor"));
        var department = await access.SaveEmployeeDepartmentAsync(new(null, "Teste de acesso", "", true), admin);
        var level = await access.SaveEmployeeLevelAsync(new(null, "Nível teste", "", true), admin);
        var created = await access.CreateEmployeeAsync(new("Usuário total", "total@test.local", new DateOnly(1990, 1, 1), new DateOnly(2025, 1, 1),
            [department], level, null, "Analista", false, [], FullAccess: true), admin);
        var actor = await access.ResolveActorAsync(new("total@test.local", "Usuário total"));
        Assert.True(actor.FullAccess);
        var operations = new OperationsService(db);
        await operations.SaveCustomerCatalogAsync(null, "portalLink", "Atalho", "https://sistema.dontus.com.br", true, actor);
        var ordinaryGroup = await db.AccessGroups.SingleAsync(x => x.Name == "Colaboradores");
        await access.UpdateEmployeeAsync(new(created.Id, "Usuário total", "total@test.local", new DateOnly(1990, 1, 1), new DateOnly(2025, 1, 1),
            [department], level, null, "Analista", false, [], true, [ordinaryGroup.Id], FullAccess: false), admin);
        var restricted = await access.ResolveActorAsync(new("total@test.local", "Usuário total"));
        Assert.False(restricted.FullAccess);
        Assert.Equal(403, (await Assert.ThrowsAsync<DomainException>(() => operations.SaveCustomerCatalogAsync(null, "portalLink", "Negado", "https://sistema.dontus.com.br", true, restricted))).StatusCode);
    }

    [Fact]
    public async Task A_group_with_an_administrator_display_name_does_not_grant_full_access()
    {
        await using var db = CreateContext(); var access = CreateService(db); await access.InitializeAsync();
        var admin = await access.ResolveActorAsync(new("gestor@dontus.local", "Gestor"));
        var group = await access.CreateGroupAsync(new("Administradores externos", "", true), admin);
        await access.UpdateGroupAsync(new(group, "Administradores externos", "", true, [new("notes", true, true, true, false, false)]), admin);
        await access.CreateUserAsync(new("limited@test.local", "Administrador", "Gestão", true, [group]), admin);
        var restricted = await access.ResolveActorAsync(new("limited@test.local", "Administrador"));
        Assert.False(restricted.FullAccess); Assert.False(restricted.HasPermission("admin", "manage"));
        Assert.False(restricted.HasPermission("futureModule", "manage"));
    }

    [Fact]
    public async Task Applies_group_permissions_to_registered_user()
    {
        await using var db = CreateContext();
        var service = CreateService(db);
        await service.InitializeAsync();
        var admin = await service.ResolveActorAsync(
            new AuthenticatedIdentity("gestor@dontus.local", "Gestor"));

        var groupId = await service.CreateGroupAsync(
            new CreateAccessGroupCommand("Suporte leitura", "Consulta de tickets", true),
            admin);
        await service.UpdateGroupAsync(
            new UpdateAccessGroupCommand(
                groupId,
                "Suporte leitura",
                "Consulta de tickets",
                true,
                [
                    new GroupPermissionDto("support", true, false, false, false, false, [ScreenCatalog.ViewIndicatorsCapability]),
                    new GroupPermissionDto("notes", true, false, false, false, false, [ScreenCatalog.ViewIndicatorsCapability]),
                ]),
            admin);
        await service.CreateUserAsync(
            new CreateAccessUserCommand(
                "analista@dontus.local",
                "Analista Dontus",
                "Suporte",
                true,
                [groupId]),
            admin);

        var analyst = await service.ResolveActorAsync(
            new AuthenticatedIdentity("analista@dontus.local", "Analista"));

        Assert.True(analyst.HasPermission("support", "view"));
        Assert.True(analyst.HasCapability("support", ScreenCatalog.ViewIndicatorsCapability));
        Assert.False(analyst.HasCapability("notes", ScreenCatalog.ViewIndicatorsCapability));
        Assert.False(analyst.HasPermission("support", "create"));
        Assert.False(analyst.HasPermission("finance", "view"));

        var operations = new OperationsService(db);
        await operations.CreateWorkItemAsync(
            WorkItemCommand("support", "Ticket autorizado"),
            admin);
        await operations.CreateWorkItemAsync(
            WorkItemCommand("commercial", "Oportunidade restrita"),
            admin);
        var snapshot = await operations.GetSnapshotAsync(analyst);
        Assert.Single(snapshot.Items);
        Assert.All(snapshot.Items, item => Assert.Equal("support", item.Module));

        var denied = await Assert.ThrowsAsync<DomainException>(() =>
            operations.CreateWorkItemAsync(
                WorkItemCommand("support", "Criação não autorizada"),
                analyst));
        Assert.Equal(403, denied.StatusCode);
    }

    [Fact]
    public async Task Keeps_only_visible_menu_tools_and_removes_obsolete_permissions()
    {
        await using var db = CreateContext();
        var service = CreateService(db);
        await service.InitializeAsync();
        var adminGroup = await db.AccessGroups.Include(group => group.Permissions)
            .SingleAsync(group => group.Name == "Administradores");
        adminGroup.Permissions.Add(new GroupPermission
        {
            GroupId = adminGroup.Id,
            Screen = "finance",
            CanView = true,
        });
        foreach (var permission in adminGroup.Permissions.Where(permission => permission.Screen is "commissions" or "referrals"))
        {
            permission.CanView = false;
            permission.CanCreate = false;
            permission.CanEdit = false;
            permission.CanApprove = false;
            permission.CanManage = false;
        }
        await db.SaveChangesAsync();

        await service.InitializeAsync();

        Assert.DoesNotContain(ScreenCatalog.All, screen => screen.Code is "finance" or "procurement" or "approvals" or "reporting" or "catalogs");
        Assert.False(await db.GroupPermissions.AnyAsync(permission => permission.Screen == "finance"));
        var admin = await service.ResolveActorAsync(new AuthenticatedIdentity("gestor@dontus.local", "Gestor"));
        Assert.True(admin.HasPermission("commissions", "manage"));
        Assert.True(admin.HasPermission("referrals", "manage"));
        var management = await service.GetManagementAsync(admin);
        Assert.All(management.Screens.Where(screen => screen.SupportsIndicators), screen =>
            Assert.True(admin.HasCapability(screen.Code, ScreenCatalog.ViewIndicatorsCapability)));
    }

    [Fact]
    public async Task Rejects_identity_without_registered_user()
    {
        await using var db = CreateContext();
        var service = CreateService(db);
        await service.InitializeAsync();

        var exception = await Assert.ThrowsAsync<DomainException>(() =>
            service.ResolveActorAsync(new AuthenticatedIdentity("desconhecido@dontus.local", "Desconhecido")));

        Assert.Equal(403, exception.StatusCode);
    }

    [Fact]
    public async Task Persists_coordinator_hierarchy_and_blocks_login_with_the_current_date()
    {
        await using var db = CreateContext();
        var sender = new RecordingPasswordEmailSender();
        var service = CreateService(db, sender);
        await service.InitializeAsync();
        var admin = await service.ResolveActorAsync(new AuthenticatedIdentity("gestor@dontus.local", "Gestor"));
        var departmentId = await service.SaveEmployeeDepartmentAsync(
            new SaveEmployeeDepartmentCommand(null, "Suporte", "Atendimento e sucesso do cliente.", true), admin);
        var levelId = await service.SaveEmployeeLevelAsync(
            new SaveEmployeeLevelCommand(null, "Nível 1", "Entrada da trilha profissional.", true), admin);
        var subordinate = await service.CreateEmployeeAsync(new CreateEmployeeCommand(
            "Analista Dontus", "analista@dontus.local", new DateOnly(1995, 5, 12), new DateOnly(2025, 1, 10),
            [departmentId], levelId, null, "Analista de Suporte", false, []), admin);
        var coordinator = await service.CreateEmployeeAsync(new CreateEmployeeCommand(
            "Coordenador Dontus", "coordenador@dontus.local", new DateOnly(1990, 2, 20), new DateOnly(2024, 3, 15),
            [departmentId], levelId, "data:image/png;base64,AA==", "Coordenador de Suporte", true, [subordinate.Id]), admin);
        var photoReference = (await service.GetManagementAsync(admin)).Employees.Single(entry => entry.Id == coordinator.Id).PhotoDataUrl;
        Assert.StartsWith($"/api/internal-chat-photos/user/{coordinator.Id}?v=", photoReference);

        db.LocalAuthSessions.Add(new LocalAuthSession
        {
            UserId = coordinator.Id,
            TokenHash = "test-session",
            ExpiresAt = DateTimeOffset.UtcNow.AddHours(1),
        });
        await db.SaveChangesAsync();
        await service.UpdateEmployeeAsync(new UpdateEmployeeCommand(
            coordinator.Id, "Coordenador Dontus", "coordenador@dontus.local", new DateOnly(1990, 2, 20),
            new DateOnly(2024, 3, 15), [departmentId], levelId, photoReference, "Coordenador de Suporte", true,
            [subordinate.Id], false), admin);

        var management = await service.GetManagementAsync(admin);
        var saved = management.Employees.Single(entry => entry.Id == coordinator.Id);
        Assert.True(saved.IsCoordinator);
        Assert.Equal("data:image/png;base64,AA==", (await db.Users.SingleAsync(entry => entry.Id == coordinator.Id)).PhotoDataUrl);
        Assert.Contains(subordinate.Id, saved.SubordinateUserIds);
        Assert.False(saved.Active);
        Assert.NotNull(saved.BlockedAt);
        Assert.InRange(saved.BlockedAt!.Value, DateTimeOffset.UtcNow.AddMinutes(-1), DateTimeOffset.UtcNow.AddMinutes(1));
        Assert.NotNull((await db.LocalAuthSessions.SingleAsync(entry => entry.UserId == coordinator.Id)).RevokedAt);
        await Assert.ThrowsAsync<DomainException>(() =>
            new LocalAuthenticationService(db, new NullPasswordRecoveryEmailSender(), service)
                .LoginAsync("coordenador@dontus.local", sender.Messages.Single(message => message.Email == "coordenador@dontus.local").Password));
    }

    [Fact]
    public async Task Grants_only_selected_calendars_without_automatic_sector_access()
    {
        await using var db = CreateContext();
        var access = CreateService(db);
        await access.InitializeAsync();
        var admin = await access.ResolveActorAsync(new AuthenticatedIdentity("gestor@dontus.local", "Gestor"));
        var primaryId = await access.SaveEmployeeDepartmentAsync(
            new SaveEmployeeDepartmentCommand(null, "Suporte", "Setor principal.", true), admin);
        var additionalId = await access.SaveEmployeeDepartmentAsync(
            new SaveEmployeeDepartmentCommand(null, "Comercial", "Agenda adicional.", true), admin);
        var hiddenId = await access.SaveEmployeeDepartmentAsync(
            new SaveEmployeeDepartmentCommand(null, "Financeiro", "Agenda sem acesso.", true), admin);
        var levelId = await access.SaveEmployeeLevelAsync(
            new SaveEmployeeLevelCommand(null, "Nível 1", "Nível de teste.", true), admin);
        var allowedCalendar = await db.AgendaCalendars.SingleAsync(x => x.DepartmentId == additionalId);
        var employee = await access.CreateEmployeeAsync(new CreateEmployeeCommand(
            "Agenda Teste", "agenda@dontus.local", new DateOnly(1992, 4, 15), new DateOnly(2025, 2, 1),
            [primaryId], levelId, null, "Analista", false, [], AgendaCalendarIds: [allowedCalendar.Id]), admin);

        db.AgendaCalendars.AddRange(
            new AgendaCalendar { Name = "Agenda Suporte", DepartmentId = primaryId },
            new AgendaCalendar { Name = "Agenda Comercial", DepartmentId = additionalId },
            new AgendaCalendar { Name = "Agenda Financeiro", DepartmentId = hiddenId });
        await db.SaveChangesAsync();

        var actor = new ActorContext(
            "agenda@dontus.local", "Agenda Teste", "Colaborador", "Suporte",
            [new EffectivePermission("work", true, true, true, false, false)]);
        var module = await new AgendaService(db).GetModuleAsync(actor);
        var management = await access.GetManagementAsync(admin);
        var saved = management.Employees.Single(entry => entry.Id == employee.Id);

        Assert.Equal(primaryId, saved.DepartmentIds.First());
        Assert.Equal([allowedCalendar.Id], saved.AgendaCalendarIds);
        Assert.Single(module.Calendars);
        Assert.DoesNotContain(module.Calendars, entry => entry.DepartmentId == primaryId);
        Assert.Contains(module.Calendars, entry => entry.DepartmentId == additionalId);
        Assert.DoesNotContain(module.Calendars, entry => entry.DepartmentId == hiddenId);
        await access.UpdateEmployeeAsync(new(employee.Id, saved.DisplayName, saved.Email, saved.BirthDate, saved.StartedAt, [hiddenId], levelId, null, "Analista", false, [], true, AgendaCalendarIds: [allowedCalendar.Id]), admin);
        Assert.Equal(allowedCalendar.Id, Assert.Single((await new AgendaService(db).GetModuleAsync(actor)).Calendars).Id);
        await access.UpdateEmployeeAsync(new(employee.Id, saved.DisplayName, saved.Email, saved.BirthDate, saved.StartedAt, [hiddenId], levelId, null, "Analista", false, [], true, AgendaCalendarIds: []), admin);
        Assert.Empty((await new AgendaService(db).GetModuleAsync(actor)).Calendars);
    }

    private static AccessControlService CreateService(OperationsDbContext db, IPasswordRecoveryEmailSender? sender = null)
    {
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["AccessControl:BootstrapAdminEmail"] = "gestor@dontus.local",
                ["AccessControl:BootstrapAdminName"] = "Gestor Dontus",
            })
            .Build();
        return new AccessControlService(db, configuration, sender ?? new RecordingPasswordEmailSender());
    }

    private static CreateWorkItemCommand WorkItemCommand(string module, string title) =>
        new(
            module,
            "Registro",
            title,
            null,
            null,
            null,
            module,
            "P3",
            null,
            null,
            0,
            null,
            [],
            null,
            null);

    private static OperationsDbContext CreateContext()
    {
        var options = new DbContextOptionsBuilder<OperationsDbContext>()
            .UseInMemoryDatabase($"dontus-access-tests-{Guid.NewGuid():N}")
            .Options;
        return new OperationsDbContext(options);
    }

    private sealed class NullPasswordRecoveryEmailSender : IPasswordRecoveryEmailSender
    {
        public Task SendAsync(
            string recipientEmail,
            string recipientName,
            string temporaryPassword,
            CancellationToken cancellationToken = default) => Task.CompletedTask;
    }
}
