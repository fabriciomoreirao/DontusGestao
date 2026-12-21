using System.Text.Json;
using Dontus.Operations.Application;
using Dontus.Operations.Infrastructure.Redis;
using Dontus.Operations.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using TaskStatusEntity = Dontus.Operations.Domain.TaskStatus;

namespace Dontus.Operations.Infrastructure;

public sealed class TaskService(OperationsDbContext db, ITaskFileStorage? fileStorage = null, ILogger<TaskService>? logger = null,
    ILocalSessionCache? sessionCache = null) : ITaskService
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);
    private const long MaximumAttachmentSizeBytes = long.MaxValue;

    public async Task InitializeAsync(CancellationToken cancellationToken = default)
    {
        if (await db.TaskDepartments.AnyAsync(cancellationToken))
        {
            var invalidFinalStatuses = await db.TaskStatuses
                .Where(x => x.IsFinal && x.AcceptsNewTasks).ToListAsync(cancellationToken);
            foreach (var status in invalidFinalStatuses)
                status.AcceptsNewTasks = false;
            var tasksWithoutProtocol = await db.CorporateTasks
                .Where(task => task.Protocol == "").ToListAsync(cancellationToken);
            foreach (var task in tasksWithoutProtocol)
                task.Protocol = $"T{task.CreatedAt:yy}{task.Number:0000}";
            if (invalidFinalStatuses.Count > 0 || tasksWithoutProtocol.Count > 0)
                await db.SaveChangesAsync(cancellationToken);
            await EnsureDepartmentCalendarsAsync(cancellationToken);
            await RepairTypeInitialStatusesAsync(cancellationToken);
            return;
        }

        var departments = new[]
        {
            Department("Suporte", "Atendimento e sustentação dos clientes"),
            Department("Desenvolvimento", "Produto, engenharia e correções"),
            Department("Financeiro", "Demandas financeiras"),
            Department("Comercial", "Relacionamento comercial"),
            Department("Implantação", "Onboarding e implantação"),
            Department("Administrativo", "Operações administrativas"),
            Department("Customer Success", "Relacionamento, adoção e retenção de clientes"),
            Department("Cobrança", "Negociação e recuperação de recebíveis"),
        };
        var priorities = new[]
        {
            Priority("Não definida", 0, "#64748b", null),
            Priority("Baixa", 10, "#64748b", 2880),
            Priority("Normal", 20, "#2563eb", 1440),
            Priority("Alta", 30, "#f59e0b", 480),
            Priority("Urgente", 40, "#ef4444", 240),
            Priority("Crítica", 50, "#a855f7", 120),
        };
        var statuses = new[]
        {
            Status("Aberta", 10, true),
            Status("Em análise", 20),
            Status("Em andamento", 30),
            Status("Aguardando cliente", 40, pause: true),
            Status("Aguardando outro setor", 50, pause: true),
            Status("Aguardando aprovação", 55),
            Status("Resolvida", 60, final: true),
            Status("Cancelada", 70, final: true, requiresJustification: true),
        };
        db.AddRange(departments);
        db.AddRange(priorities);
        db.AddRange(statuses);
        await db.SaveChangesAsync(cancellationToken);

        var support = departments[0];
        var normal = priorities[2];
        var open = statuses[0];
        var sla = new TaskSlaPolicy
        {
            Name = "Atendimento padrão",
            DepartmentId = support.Id,
            PriorityId = normal.Id,
            FirstResponseMinutes = 60,
            ServiceStartMinutes = 240,
            CompletionMinutes = 1440,
            AlertBeforeMinutes = 120,
        };
        var type = new TaskType
        {
            Name = "Solicitação de suporte",
            Description = "Dúvidas, incidentes e solicitações operacionais",
            DefaultPriorityId = null,
            InitialStatusId = open.Id,
            Active = true,
        };
        db.AddRange(sla, type);
        await db.SaveChangesAsync(cancellationToken);
        type.DefaultSlaPolicyId = null;
        sla.TaskTypeId = type.Id;
        db.TaskTypeDepartments.Add(new() { TaskTypeId = type.Id, DepartmentId = support.Id });
        foreach (var status in statuses)
            db.TaskTypeStatuses.Add(new() { TaskTypeId = type.Id, StatusId = status.Id });
        foreach (var paused in statuses.Where(x => x.Name.StartsWith("Aguardando")))
            db.TaskSlaPauseStatuses.Add(new() { SlaPolicyId = sla.Id, StatusId = paused.Id });

        var admin = await db.Users.FirstOrDefaultAsync(x => x.Email == "gestor@dontus.local", cancellationToken);
        if (admin is not null)
        {
            foreach (var department in departments)
                db.UserDepartments.Add(new()
                {
                    UserId = admin.Id,
                    DepartmentId = department.Id,
                    IsPrimary = department == support,
                    IsCoordinator = true,
                });
        }
        await db.SaveChangesAsync(cancellationToken);
        await EnsureDepartmentCalendarsAsync(cancellationToken);
    }

    private async Task RepairTypeInitialStatusesAsync(CancellationToken ct)
    {
        var statuses = await db.TaskStatuses.AsNoTracking().Where(status => status.Active && status.AcceptsNewTasks && !status.IsFinal).ToListAsync(ct);
        var types = await db.TaskTypes.Where(type => type.Active).ToListAsync(ct);
        var departments = await db.TaskTypeDepartments.AsNoTracking().ToListAsync(ct);
        var links = await db.TaskTypeStatuses.ToListAsync(ct);
        foreach (var type in types)
        {
            var sectorIds = departments.Where(link => link.TaskTypeId == type.Id).Select(link => link.DepartmentId).ToArray();
            if (sectorIds.Length == 0) continue;
            var compatible = statuses.Where(status => !status.DepartmentId.HasValue || sectorIds.All(id => id == status.DepartmentId.Value)).ToList();
            var replacement = compatible.FirstOrDefault(status => status.Id == type.InitialStatusId);
            if (replacement is null)
            {
                // Only an explicitly configured, unambiguous first stage can replace a retired reference.
                var marked = compatible.Where(status => status.IsInitial).ToList();
                var linked = marked.Where(status => links.Any(link => link.TaskTypeId == type.Id && link.StatusId == status.Id)).ToList();
                replacement = linked.Count == 1 ? linked[0] : marked.Count == 1 ? marked[0] : null;
            }
            if (replacement is null) continue;
            var missingLink = !links.Any(link => link.TaskTypeId == type.Id && link.StatusId == replacement.Id);
            if (replacement.Id == type.InitialStatusId && !missingLink) continue;
            var previous = type.InitialStatusId;
            type.InitialStatusId = replacement.Id;
            type.UpdatedAt = DateTimeOffset.UtcNow;
            type.Version++;
            if (missingLink) db.TaskTypeStatuses.Add(new TaskTypeStatus { TaskTypeId = type.Id, StatusId = replacement.Id });
            db.AuditEvents.Add(new AuditEvent
            {
                ActorEmail = "system@dontus.local",
                Action = "RepairTaskTypeInitialStatus",
                Resource = "task_type",
                ResourceId = type.Id.ToString(),
                Module = "tasks",
                DetailsJson = JsonSerializer.Serialize(new { previousStatusId = previous, statusId = replacement.Id })
            });
        }
        if (db.ChangeTracker.HasChanges()) await db.SaveChangesAsync(ct);
    }

    private async Task EnsureDepartmentCalendarsAsync(CancellationToken ct)
    {
        var missing = await db.TaskDepartments.Where(d => d.Active && !db.AgendaCalendars.Any(c => c.DepartmentId == d.Id)).ToArrayAsync(ct);
        db.AgendaCalendars.AddRange(missing.Select(d => new AgendaCalendar { Name = d.Name, DepartmentId = d.Id, Description = $"Agenda automática do setor {d.Name}." }));
        if (missing.Length > 0) await db.SaveChangesAsync(ct);
    }

    public Task<TaskModuleDto> GetModuleAsync(ActorContext actor, CancellationToken cancellationToken = default) => GetListModuleAsync(actor, null, cancellationToken);

    public Task<TaskModuleDto> GetBoardIndexAsync(ActorContext actor, CancellationToken cancellationToken = default) =>
        GetListModuleAsync(actor, null, cancellationToken, boardIndex: true);

    public Task<TaskModuleDto> GetTaskSliceAsync(Guid taskId, ActorContext actor, CancellationToken cancellationToken = default) =>
        GetListModuleAsync(actor, [taskId], cancellationToken, boardIndex: true);

    internal async Task<(IQueryable<CorporateTask> Query, AppUser User, List<Guid> Departments)> AuthorizedListTasksAsync(ActorContext actor, CancellationToken cancellationToken)
    {
        var canViewTasks = actor.HasPermission("tasks", "view");
        if (!canViewTasks && !actor.HasPermission("ti", "view"))
            actor.RequirePermission("catalogs", "view");
        var user = await GetActorUserAsync(actor, cancellationToken);
        var memberDepartments = await db.UserDepartments
            .Where(x => x.UserId == user.Id)
            .Select(x => x.DepartmentId)
            .ToListAsync(cancellationToken);
        var manages = actor.HasPermission("tasks", "manage");
        var viewAllDepartments = manages || actor.HasCapability("tasks", "viewOtherDepartments");
        var viewOthers = manages || actor.HasCapability("tasks", "viewOthers");
        var participantTaskIds = db.TaskParticipants.Where(x => x.UserId == user.Id).Select(x => x.TaskId);
        var tasksWithParticipants = db.TaskParticipants.Select(x => x.TaskId).Distinct();
        var completedCommentedTaskIds = db.TaskComments.Where(comment => comment.AuthorUserId == user.Id
            && db.CorporateTasks.Any(task => task.Id == comment.TaskId && task.CompletedAt.HasValue && !task.Cancelled)).Select(comment => comment.TaskId);
        var coordinatedDepartments = await db.UserDepartments
            .Where(x => x.UserId == user.Id && x.IsCoordinator)
            .Select(x => x.DepartmentId)
            .ToListAsync(cancellationToken);

        var approverDepartments = await db.TaskDepartments.Where(department => department.ApproverUserId == user.Id).Select(department => department.Id).ToArrayAsync(cancellationToken);
        var developmentParentIds = await DevelopmentParentIdsAsync(user, actor, cancellationToken);
        // A equipe de Desenvolvimento enxerga todas as tarefas que estão no dev board.
        var seesDevelopment = actor.HasPermission("ti", "view");

        var query = db.CorporateTasks.AsNoTracking();
        if (!canViewTasks)
            query = query.Where(task => developmentParentIds.Contains(task.Id) || (seesDevelopment && task.DevelopmentStage != ""));
        else if (!manages)
        {
            query = query.Where(x => approverDepartments.Contains(x.CurrentDepartmentId) || !tasksWithParticipants.Contains(x.Id)
                || memberDepartments.Contains(x.CurrentDepartmentId)
                || x.CreatorUserId == user.Id || x.AssigneeUserId == user.Id
                || participantTaskIds.Contains(x.Id) || coordinatedDepartments.Contains(x.CurrentDepartmentId) || coordinatedDepartments.Contains(x.SourceDepartmentId) || completedCommentedTaskIds.Contains(x.Id) || developmentParentIds.Contains(x.Id) || (seesDevelopment && x.DevelopmentStage != ""));
            if (!viewAllDepartments)
                query = viewOthers
                    ? query.Where(x => approverDepartments.Contains(x.CurrentDepartmentId) || memberDepartments.Contains(x.CurrentDepartmentId)
                        || x.CreatorUserId == user.Id || x.AssigneeUserId == user.Id || participantTaskIds.Contains(x.Id) || coordinatedDepartments.Contains(x.SourceDepartmentId) || completedCommentedTaskIds.Contains(x.Id) || developmentParentIds.Contains(x.Id) || (seesDevelopment && x.DevelopmentStage != ""))
                    : query.Where(x => approverDepartments.Contains(x.CurrentDepartmentId) || x.CreatorUserId == user.Id || x.AssigneeUserId == user.Id
                        || memberDepartments.Contains(x.CurrentDepartmentId)
                        || participantTaskIds.Contains(x.Id) || coordinatedDepartments.Contains(x.CurrentDepartmentId) || coordinatedDepartments.Contains(x.SourceDepartmentId) || completedCommentedTaskIds.Contains(x.Id) || developmentParentIds.Contains(x.Id) || (seesDevelopment && x.DevelopmentStage != ""));
        }

        return (query, user, memberDepartments);
    }

    internal async Task<TaskModuleDto> GetListModuleAsync(ActorContext actor, IReadOnlyCollection<Guid>? selectedIds, CancellationToken cancellationToken, bool boardIndex = false)
    {
        var scope = await AuthorizedListTasksAsync(actor, cancellationToken);
        var query = selectedIds is null ? scope.Query : scope.Query.Where(task => selectedIds.Contains(task.Id));
        var user = scope.User; var memberDepartments = scope.Departments;
        var tasks = await query.OrderByDescending(x => x.UpdatedAt).ToListAsync(cancellationToken);
        var taskIds = tasks.Select(x => x.Id).ToList();
        var users = await db.Users.AsNoTracking()
            .Select(x => new { x.Id, x.DisplayName, x.Email, x.Phone, x.JobTitle, x.UpdatedAt, x.Active, x.BlockedAt, HasPhoto = x.PhotoDataUrl != "" })
            .ToDictionaryAsync(x => x.Id, cancellationToken);
        var departments = await db.TaskDepartments.AsNoTracking().OrderBy(x => x.Name).ToListAsync(cancellationToken);
        var priorities = await db.TaskPriorities.AsNoTracking().OrderByDescending(x => x.SeverityOrder).ToListAsync(cancellationToken);
        var statuses = await db.TaskStatuses.AsNoTracking().OrderBy(x => x.DisplayOrder).ToListAsync(cancellationToken);
        var types = await db.TaskTypes.AsNoTracking().OrderBy(x => x.Name).ToListAsync(cancellationToken);
        var slas = await db.TaskSlaPolicies.AsNoTracking().OrderBy(x => x.Name).ToListAsync(cancellationToken);
        List<TaskComment> comments = boardIndex ? [] : await db.TaskComments.AsNoTracking()
            .Where(x => taskIds.Contains(x.TaskId) && x.PendingAttachmentCount == 0).OrderBy(x => x.CreatedAt).ToListAsync(cancellationToken);
        var history = await db.TaskHistory.AsNoTracking()
            .Where(x => taskIds.Contains(x.TaskId) && (!boardIndex || x.EventType == "priority_requested")).OrderByDescending(x => x.CreatedAt).ToListAsync(cancellationToken);
        List<TaskAttachment> attachments = boardIndex ? [] : await db.TaskAttachments.AsNoTracking()
            .Where(x => taskIds.Contains(x.TaskId)).OrderBy(x => x.CreatedAt).ToListAsync(cancellationToken);
        var participants = await db.TaskParticipants.AsNoTracking()
            .Where(x => taskIds.Contains(x.TaskId)).ToListAsync(cancellationToken);
        var typeDepartments = await db.TaskTypeDepartments.AsNoTracking().ToListAsync(cancellationToken);
        var typeStatuses = await db.TaskTypeStatuses.AsNoTracking().ToListAsync(cancellationToken);
        var userDepartments = await db.UserDepartments.AsNoTracking().ToListAsync(cancellationToken);
        var pauseStatuses = await db.TaskSlaPauseStatuses.AsNoTracking().ToListAsync(cancellationToken);
        var notifications = await db.TaskNotifications.AsNoTracking()
            .Where(x => x.RecipientUserId == user.Id && taskIds.Contains(x.TaskId)
                && (x.EventType == "priority_requested" || (x.EventType == "task_completed"
                    ? db.CorporateTasks.Any(task => task.Id == x.TaskId && task.CompletedAt.HasValue && !task.Cancelled)
                    : x.EventType == "client_contact_requested"
                    ? db.CorporateTasks.Any(task => task.Id == x.TaskId && task.ClientNotificationState == "Avisar Cliente")
                    : x.ActorUserId != user.Id && (x.EventType == "approval_requested"
                        || (x.EventType == "assigned" || x.EventType == "transferred" || x.EventType == "comment_added")
                        && db.CorporateTasks.Any(task => task.Id == x.TaskId && (task.AssigneeUserId == user.Id
                            || task.AssigneeUserId == null && memberDepartments.Contains(task.CurrentDepartmentId)))))))
            .OrderByDescending(x => x.CreatedAt).Take(100).ToListAsync(cancellationToken);
        var taskNumbers = tasks.ToDictionary(x => x.Id, x => x.Number);
        var taskComments = comments.ToLookup(comment => comment.TaskId);
        var taskHistory = history.ToLookup(entry => entry.TaskId);
        var taskAttachments = attachments.ToLookup(attachment => attachment.TaskId);
        var commentAttachments = attachments.ToLookup(attachment => attachment.CommentId);
        var taskParticipants = participants.ToLookup(participant => participant.TaskId);

        string UserName(Guid id) => users.TryGetValue(id, out var value) ? value.DisplayName : "Usuário removido";
        var taskDtos = tasks.Select(task =>
        {
            var priority = priorities.First(x => x.Id == task.PriorityId);
            var status = statuses.First(x => x.Id == task.StatusId);
            return new CorporateTaskDto(
                task.Id, task.Number, task.Protocol, task.Title, task.Description,
                task.TypeId, types.First(x => x.Id == task.TypeId).Name,
                task.PriorityId, priority.Name, priority.Color, task.StatusId, status.Name, task.SlaPolicyId,
                task.SourceDepartmentId, task.CurrentDepartmentId,
                departments.First(x => x.Id == task.CurrentDepartmentId).Name,
                task.CreatorUserId, UserName(task.CreatorUserId), task.AssigneeUserId,
                task.AssigneeUserId.HasValue ? UserName(task.AssigneeUserId.Value) : "Fila do setor",
                task.CustomerId, task.CustomerCode, task.CustomerName,
                task.ClientWhatsApp, task.ClientNotificationState, task.ClientNotificationRequestedAt,
                task.ClientNotifiedAt, task.ExternalLink, task.InternalNotes, task.DueAt,
                task.FirstResponseDueAt, task.ServiceStartDueAt,
                task.SlaDueAt, SlaState(task), task.CompletedAt, task.Cancelled, task.CancellationRequest, task.Version,
                task.CreatedAt, task.UpdatedAt,
                task.CreatorUserId == user.Id || task.AssigneeUserId == user.Id,
                taskParticipants[task.Id].Select(x => x.UserId).ToList(),
                taskComments[task.Id].Where(x => !TaskApproverPolicy.IsLegacyMarker(x.Body)).Select(x =>
                    new TaskCommentDto(x.Id, x.AuthorUserId, UserName(x.AuthorUserId), x.Body, x.Internal, x.CreatedAt,
                        commentAttachments[x.Id].Select(a =>
                            new TaskAttachmentDto(a.Id, a.CommentId, a.FileName, $"/api/task-files/{a.Id}", a.CreatedAt) { SizeBytes = a.SizeBytes }).ToList())).ToList(),
                taskHistory[task.Id].Select(x =>
                    new TaskHistoryDto(x.Id, x.EventType, x.Summary, UserName(x.ActorUserId),
                        x.PreviousValueJson, x.NewValueJson, x.Source, x.Justification, x.CreatedAt)).ToList(),
                taskAttachments[task.Id].Where(x => x.CommentId == null).Select(x =>
                    new TaskAttachmentDto(x.Id, x.CommentId, x.FileName, $"/api/task-files/{x.Id}", x.CreatedAt) { SizeBytes = x.SizeBytes }).ToList(),
                TaskApproverPolicy.Resolve(departments.First(x => x.Id == task.CurrentDepartmentId), users.Values.Where(x => x.Active && x.BlockedAt == null).Select(x => x.Id), userDepartments))
            {
                IsDevelopment = task.DevelopmentStage.Length > 0,
                DevelopmentStage = task.DevelopmentStage,
                DevelopmentVersionId = task.DevelopmentVersionId,
            };
        }).ToList();

        var module = new TaskModuleDto(
            taskDtos,
            departments.Select(x => new TaskDepartmentDto(x.Id, x.Name, x.Description, x.Active,
                x.RequiresAssigneeOnTransfer,
                userDepartments.Where(m => m.DepartmentId == x.Id && m.IsCoordinator).Select(m => m.UserId).ToList(), x.ApproverUserId)).ToList(),
            types.Select(x => new TaskTypeDto(x.Id, x.Name, x.Description, x.DefaultPriorityId,
                x.DefaultSlaPolicyId, x.InitialStatusId,
                typeDepartments.Where(m => m.TaskTypeId == x.Id).Select(m => m.DepartmentId).ToList(),
                typeStatuses.Where(m => m.TaskTypeId == x.Id).Select(m => m.StatusId).ToList(), x.Active)).ToList(),
            priorities.Select(x => new TaskPriorityDto(x.Id, x.Name, x.SeverityOrder, x.Color, x.DefaultDueMinutes, x.Active)).ToList(),
            statuses.Select(x => new TaskStatusDto(x.Id, x.Name, x.DepartmentId, x.DisplayOrder,
                x.KanbanColumn, x.IsInitial, x.IsFinal, x.AcceptsNewTasks, x.ManualMovement,
                x.RequiresJustification, x.Active)).ToList(),
            slas.Select(x => new TaskSlaPolicyDto(x.Id, x.Name, x.DepartmentId, x.TaskTypeId,
                x.PriorityId, x.FirstResponseMinutes, x.ServiceStartMinutes, x.CompletionMinutes,
                Deserialize<int>(x.BusinessDaysJson), x.BusinessStart.ToString("HH:mm"), x.BusinessEnd.ToString("HH:mm"),
                x.AlertBeforeMinutes, x.EscalationMinutes, x.RecalculateOnTransfer,
                pauseStatuses.Where(m => m.SlaPolicyId == x.Id).Select(m => m.StatusId).ToList(), x.Active)).ToList(),
            users.Values.OrderBy(x => x.DisplayName).Select(x => new TaskCollaboratorDto(
                x.Id, x.DisplayName, x.Email, x.Phone, x.JobTitle, ProfilePhotoUrls.For(x.Id, x.UpdatedAt, x.HasPhoto), x.Active && x.BlockedAt == null,
                userDepartments.Where(m => m.UserId == x.Id).Select(m => m.DepartmentId).ToList(),
                userDepartments.Where(m => m.UserId == x.Id && m.IsCoordinator).Select(m => m.DepartmentId).ToList())).ToList(),
            notifications.Select(notification =>
            {
                var author = users.GetValueOrDefault(notification.ActorUserId);
                return new TaskNotificationDto(notification.Id, notification.TaskId,
                    taskNumbers.GetValueOrDefault(notification.TaskId), notification.EventType, notification.Message,
                    notification.Read, notification.CreatedAt, author?.DisplayName ?? "")
                {
                    ActorPhotoDataUrl = author is null ? "" : ProfilePhotoUrls.For(author.Id, author.UpdatedAt, author.HasPhoto),
                };
            }).ToList())
        {
            IsBoardIndex = boardIndex,
            CanManageDevelopment = actor.HasPermission("tasks", "manage")
                || departments.Any(department => department.Active
                    && string.Equals(department.Name, DevelopmentDepartmentName, StringComparison.OrdinalIgnoreCase)
                    && userDepartments.Any(m => m.DepartmentId == department.Id && m.UserId == user.Id && m.IsCoordinator)),
        };
        // Equipe do desenvolvimento: troca a versão, tira do board e fecha versões.
        module.CanEditDevelopment = module.CanManageDevelopment || actor.HasPermission("ti", "edit");
        return module;
    }

    private async Task<bool> CanManageDevelopmentAsync(AppUser user, ActorContext actor, CancellationToken cancellationToken) =>
        actor.HasPermission("tasks", "manage")
        || await db.UserDepartments.AnyAsync(m => m.UserId == user.Id && m.IsCoordinator
            && db.TaskDepartments.Any(department => department.Id == m.DepartmentId && department.Active
                && department.Name.ToLower() == DevelopmentDepartmentName.ToLower()), cancellationToken);

    // O WhatsApp do cliente é opcional: vazio é aceito (e completado com o telefone
    // cadastrado do cliente vinculado, quando existir). Se informado, precisa ser válido.
    private async Task<string> NormalizeClientWhatsAppAsync(string? value, Guid? customerId, CancellationToken cancellationToken)
    {
        static bool IsValid(string digits) => digits.Length is >= 10 and <= 15;
        var typed = new string((value ?? "").Where(char.IsDigit).ToArray());
        if (IsValid(typed)) return typed;
        if (customerId.HasValue)
        {
            var registeredPhone = await db.Customers.AsNoTracking()
                .Where(entry => entry.Id == customerId.Value)
                .Select(entry => entry.Phone)
                .SingleOrDefaultAsync(cancellationToken) ?? "";
            var registered = new string(registeredPhone.Where(char.IsDigit).ToArray());
            if (IsValid(registered)) return registered;
        }
        if (typed.Length > 0)
            throw new DomainException("Informe um número de WhatsApp válido do cliente, com DDD.");
        return "";
    }

    public async Task<CreatedCorporateTaskDto> CreateAsync(CreateCorporateTaskCommand command, ActorContext actor, CancellationToken cancellationToken = default)
    {
        actor.RequirePermission("tasks", "create");
        if (string.IsNullOrWhiteSpace(command.Title))
            throw new DomainException("Título da tarefa é obrigatório.");
        var whatsAppDigits = await NormalizeClientWhatsAppAsync(command.ClientWhatsApp, command.CustomerId, cancellationToken);
        var user = await GetActorUserAsync(actor, cancellationToken);
        await ValidateDepartmentAccessAsync(user.Id, command.SourceDepartmentId, actor, cancellationToken);
        await ValidateDepartmentAccessAsync(user.Id, command.CurrentDepartmentId, actor, cancellationToken);

        var type = await db.TaskTypes.SingleOrDefaultAsync(x => x.Id == command.TypeId && x.Active, cancellationToken)
            ?? throw new DomainException("Tipo de tarefa inválido ou inativo.");
        if (!await db.TaskTypeDepartments.AnyAsync(x => x.TaskTypeId == type.Id && x.DepartmentId == command.CurrentDepartmentId, cancellationToken))
            throw new DomainException("O tipo de tarefa não pertence ao setor selecionado.");
        // Prioridade é definida pela coordenação após a abertura da demanda. Para não
        // bloquear o colaborador, usa-se a prioridade de sistema ou, como contingência,
        // a primeira prioridade ativa cadastrada.
        var priority = command.PriorityId.HasValue
            ? await db.TaskPriorities.SingleOrDefaultAsync(x => x.Id == command.PriorityId.Value && x.Active, cancellationToken)
            : await db.TaskPriorities.Where(x => x.Active && x.Name == "Não definida")
                .OrderBy(x => x.SeverityOrder).FirstOrDefaultAsync(cancellationToken)
              ?? await db.TaskPriorities.Where(x => x.Active)
                  .OrderBy(x => x.SeverityOrder).FirstOrDefaultAsync(cancellationToken);
        if (priority is null)
            throw new DomainException("Cadastre ao menos uma prioridade ativa para receber novas tarefas.");
        var statusId = command.StatusId ?? type.InitialStatusId;
        var status = await db.TaskStatuses.SingleOrDefaultAsync(x => x.Id == statusId && x.Active && x.AcceptsNewTasks, cancellationToken)
            ?? throw new DomainException("Status inicial inválido ou inativo.");
        if (!await db.TaskTypeStatuses.AnyAsync(x => x.TaskTypeId == type.Id && x.StatusId == status.Id, cancellationToken))
            throw new DomainException("O status não pertence ao fluxo configurado para o tipo.");
        if (command.AssigneeUserId.HasValue)
            await ValidateAssigneeAsync(command.AssigneeUserId.Value, cancellationToken);

        // A política selecionada no tipo (ou a política geral do setor) é vinculada
        // já na criação e passa a contabilizar o prazo a partir deste instante.
        var sla = await ResolveSlaAsync(command.SlaPolicyId ?? type.DefaultSlaPolicyId,
            type.Id, priority.Id, command.CurrentDepartmentId, cancellationToken);
        var now = DateTimeOffset.UtcNow;
        var task = new CorporateTask
        {
            Protocol = "",
            Title = command.Title.Trim(),
            Description = command.Description?.Trim() ?? "",
            TypeId = type.Id,
            PriorityId = priority.Id,
            StatusId = status.Id,
            SlaPolicyId = sla?.Id,
            SourceDepartmentId = command.SourceDepartmentId,
            CurrentDepartmentId = command.CurrentDepartmentId,
            CreatorUserId = user.Id,
            AssigneeUserId = command.AssigneeUserId ?? user.Id,
            CustomerId = command.CustomerId,
            CustomerCode = command.CustomerCode?.Trim() ?? "",
            CustomerName = command.CustomerName?.Trim() ?? "",
            ClientWhatsApp = whatsAppDigits,
            ClientNotificationState = "Pendente",
            ExternalLink = command.ExternalLink?.Trim() ?? "",
            InternalNotes = command.InternalNotes?.Trim() ?? "",
            CancellationRequest = command.CancellationRequest,
            DueAt = command.DueAt ?? (priority.DefaultDueMinutes is int due ? now.AddMinutes(due) : null),
            FirstResponseDueAt = sla is null ? null : AddBusinessMinutes(now, sla.FirstResponseMinutes, sla),
            ServiceStartDueAt = sla is null ? null : AddBusinessMinutes(now, sla.ServiceStartMinutes, sla),
            SlaDueAt = sla is null ? null : AddBusinessMinutes(now, sla.CompletionMinutes, sla),
        };
        db.CorporateTasks.Add(task);
        var initialParticipantIds = (command.ParticipantUserIds ?? []).Distinct().ToArray();
        foreach (var participantId in initialParticipantIds)
            db.TaskParticipants.Add(new() { TaskId = task.Id, UserId = participantId });
        if (command.AttachmentLinks is not null)
        {
            foreach (var link in command.AttachmentLinks.Where(x => !string.IsNullOrWhiteSpace(x)).Distinct())
            {
                if (!Uri.TryCreate(link.Trim(), UriKind.Absolute, out var uri)
                    || (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps))
                    throw new DomainException("Os anexos devem ser links HTTP ou HTTPS válidos.");
                var fileName = Path.GetFileName(uri.AbsolutePath);
                db.TaskAttachments.Add(new()
                {
                    TaskId = task.Id,
                    UploadedByUserId = user.Id,
                    FileName = string.IsNullOrWhiteSpace(fileName) ? uri.Host : fileName,
                    StorageKey = uri.ToString(),
                    ContentType = "text/uri-list",
                });
                AddHistory(task.Id, user.Id, "attachment_added", "Anexo vinculado", null, new { Url = uri.ToString() });
            }
        }
        AddHistory(task.Id, user.Id, "created", "Tarefa criada", null, new { task.Title, task.StatusId, task.PriorityId });
        // A atribuição precisa permanecer visível na central de notificações mesmo
        // quando o criador assume a própria tarefa; isso confirma o vínculo e evita
        // que tarefas recém-criadas desapareçam do fluxo de acompanhamento.
        if (task.AssigneeUserId.HasValue)
            AddNotification(task.Id, task.AssigneeUserId.Value, user.Id, "assigned", "Uma nova tarefa foi atribuída a você.");
        else
            await NotifyDepartmentQueueAsync(task, user.Id, "assigned", "Uma nova tarefa chegou à fila do seu setor.", cancellationToken);
        foreach (var participantId in initialParticipantIds.Where(id => id != user.Id && id != task.AssigneeUserId).Distinct())
            AddNotification(task.Id, participantId, user.Id, "participant_added", "Você foi incluído como participante de uma nova tarefa.");
        var coordinators = await db.UserDepartments.AsNoTracking()
            .Where(x => x.DepartmentId == task.CurrentDepartmentId && x.IsCoordinator && x.UserId != user.Id)
            .Select(x => x.UserId).Distinct().ToListAsync(cancellationToken);
        foreach (var coordinatorId in coordinators)
            AddNotification(task.Id, coordinatorId, user.Id, "task_waiting_validation",
                "Uma nova tarefa aguarda validação de prioridade, SLA e direcionamento.");
        await db.SaveChangesAsync(cancellationToken);
        if (task.Number <= 0)
        {
            var previousNumber = await db.CorporateTasks
                .Where(existing => existing.Id != task.Id)
                .MaxAsync(existing => (long?)existing.Number, cancellationToken) ?? 0;
            task.Number = previousNumber + 1;
        }
        var annualSequence = await db.CorporateTasks.AsNoTracking()
            .CountAsync(existing => existing.Id != task.Id
                && existing.CreatedAt.Year == now.Year, cancellationToken) + 1;
        task.Protocol = $"T{now:yy}{annualSequence:0000}";
        await db.SaveChangesAsync(cancellationToken);
        return new CreatedCorporateTaskDto(task.Id, task.Protocol);
    }

    public async Task ChangeStatusAsync(ChangeTaskStatusCommand command, ActorContext actor, CancellationToken cancellationToken = default)
    {
        var user = await GetActorUserAsync(actor, cancellationToken);
        var task = await LoadVisibleTaskAsync(command.TaskId, user, actor, cancellationToken);
        await RequireTaskInteractionAsync(task, user, actor, cancellationToken);
        var status = await db.TaskStatuses.SingleOrDefaultAsync(x => x.Id == command.StatusId && x.Active, cancellationToken)
            ?? throw new DomainException("Status inválido ou inativo.");
        var isApprovalStatus = IsApprovalStatus(status);
        var cancelling = status.Name.Contains("cancel", StringComparison.OrdinalIgnoreCase);
        var coordinator = await db.UserDepartments.AnyAsync(link => link.UserId == user.Id && link.IsCoordinator
            && (link.DepartmentId == task.CurrentDepartmentId || link.DepartmentId == task.SourceDepartmentId), cancellationToken);
        var designatedApprover = await db.TaskDepartments.AnyAsync(department => department.Id == task.CurrentDepartmentId && department.ApproverUserId == user.Id, cancellationToken);
        var supervisor = actor.HasPermission("tasks", "manage") || designatedApprover;
        var directCompletion = (coordinator || designatedApprover) && task.AssigneeUserId == user.Id;
        if (task.AssigneeUserId != user.Id && !supervisor || cancelling)
        {
            actor.RequirePermission("tasks", "edit");
            RequireCapabilityOrManage(actor, "changeStatus");
        }
        if (task.Version != command.Version) throw new DomainException("A tarefa foi alterada por outro usuário.", 409);
        if (task.StatusId == status.Id) return;
        if (status.DepartmentId.HasValue && status.DepartmentId != task.CurrentDepartmentId)
            throw new DomainException("O status não pertence ao setor atual da tarefa.");
        if (command.RequestApproval != isApprovalStatus)
            throw new DomainException("Para enviar à aprovação, use o botão Enviar para aprovação dentro da tarefa.");
        if (command.RequestApproval && directCompletion)
            throw new DomainException("A tarefa atribuída ao coordenador pode ser concluída diretamente.");
        var workflowCompletion = status.IsFinal && !cancelling && (supervisor || directCompletion);
        if (!status.ManualMovement && !command.RequestApproval && !workflowCompletion)
            throw new DomainException("Este status não permite movimentação manual.");
        var currentStatus = await db.TaskStatuses.SingleAsync(entry => entry.Id == task.StatusId, cancellationToken);
        if (!supervisor && !directCompletion && (task.CompletedAt.HasValue || IsApprovalStatus(currentStatus)))
            throw new DomainException("Somente a coordenação pode movimentar uma tarefa em aprovação ou concluída.", 403);
        if (status.IsFinal && !supervisor && !directCompletion)
            throw new DomainException("Envie a tarefa para aprovação. Somente a coordenação pode concluir a tarefa.", 403);
        if (status.IsFinal && !cancelling && !directCompletion && !actor.HasPermission("tasks", "manage") && !IsApprovalStatus(currentStatus))
            throw new DomainException("A tarefa precisa passar pela aprovação antes de ser resolvida.");
        if (cancelling) RequireCapabilityOrManage(actor, "cancel");
        var workingStatus = !status.IsFinal && !isApprovalStatus && new[] { status.Name, status.KanbanColumn }
            .Any(name => System.Text.RegularExpressions.Regex.IsMatch(name.Trim(), @"^(pendente|aberta?|em (andamento|progresso))$", System.Text.RegularExpressions.RegexOptions.IgnoreCase));
        if (!workflowCompletion && !isApprovalStatus && !workingStatus && !await db.TaskTypeStatuses.AnyAsync(x => x.TaskTypeId == task.TypeId && x.StatusId == status.Id, cancellationToken))
            throw new DomainException("Movimentação não permitida pelo fluxo do tipo de tarefa.");
        if (status.RequiresJustification && string.IsNullOrWhiteSpace(command.Justification))
            throw new DomainException("Este status exige justificativa.");
        if (status.IsFinal && string.IsNullOrWhiteSpace(task.Description))
            throw new DomainException("A tarefa não pode ser concluída sem descrição.");
        if (status.IsFinal && !cancelling && task.DevelopmentStage.Length > 0)
        {
            var lastStage = await DevelopmentLastStageAsync(cancellationToken);
            if (!string.Equals(task.DevelopmentStage, lastStage, StringComparison.OrdinalIgnoreCase))
                throw new DomainException($"Mova o card para a coluna {lastStage} antes de concluir a tarefa.");
        }

        var wasCompleted = task.CompletedAt.HasValue && !task.Cancelled;
        var previous = task.StatusId;
        task.StatusId = status.Id;
        task.UpdatedAt = DateTimeOffset.UtcNow;
        task.Version++;
        task.CompletedAt = status.IsFinal ? DateTimeOffset.UtcNow : null;
        task.Cancelled = cancelling;
        if (cancelling && task.DevelopmentStage.Length > 0)
        {
            // Tarefa cancelada sai do dev board.
            AddHistory(task.Id, user.Id, "development_removed", "Tarefa cancelada e removida do dev board",
                new { task.DevelopmentStage, task.DevelopmentVersionId }, null);
            task.DevelopmentStage = "";
            task.DevelopmentVersionId = null;
        }
        await UpdatePauseStateAsync(task, status.Id, cancellationToken);
        AddHistory(task.Id, user.Id, task.Cancelled ? "cancelled" : status.IsFinal ? "completed" : "status_changed",
            $"Status alterado para {status.Name}", new { StatusId = previous }, new { StatusId = status.Id },
            command.Justification);
        await NotifyInterestedAsync(task, user.Id, "status_changed", $"A tarefa #{task.Number} mudou para {status.Name}.", cancellationToken);
        if (status.IsFinal && !cancelling && !wasCompleted)
            await NotifyCompletedAsync(task, user.Id, cancellationToken);
        if (isApprovalStatus)
            await NotifyWorkflowStakeholdersAsync(task, user.Id, "approval_requested", $"A tarefa {task.Protocol} foi enviada para aprovação.", cancellationToken, true);
        await db.SaveChangesAsync(cancellationToken);
    }

    private static bool IsApprovalStatus(TaskStatusEntity status) => new[] { status.Name, status.KanbanColumn }
        .Any(name => name.Contains("aguardando aprova", StringComparison.OrdinalIgnoreCase));

    public async Task ChangePriorityAsync(ChangeTaskPriorityCommand command, ActorContext actor, CancellationToken cancellationToken = default)
    {
        RequireCapabilityOrManage(actor, "changePriority");
        var user = await GetActorUserAsync(actor, cancellationToken);
        var task = await LoadEditableTaskAsync(command.TaskId, command.Version, user, actor, cancellationToken);
        var priority = await db.TaskPriorities.SingleOrDefaultAsync(x => x.Id == command.PriorityId && x.Active, cancellationToken)
            ?? throw new DomainException("Prioridade inválida ou inativa.");
        var previous = task.PriorityId;
        task.PriorityId = priority.Id;
        task.UpdatedAt = DateTimeOffset.UtcNow;
        task.Version++;
        AddHistory(task.Id, user.Id, "priority_changed", $"Prioridade alterada para {priority.Name}",
            new { PriorityId = previous }, new { PriorityId = priority.Id });
        await NotifyInterestedAsync(task, user.Id, "priority_changed", $"A prioridade da tarefa #{task.Number} foi alterada para {priority.Name}.", cancellationToken);
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task GeneratePriorityAlertAsync(Guid taskId, long version, ActorContext actor, CancellationToken cancellationToken = default)
    {
        var user = await GetActorUserAsync(actor, cancellationToken);
        if (!user.IsCoordinator && !await db.UserDepartments.AnyAsync(link => link.UserId == user.Id && link.IsCoordinator, cancellationToken))
            throw new DomainException("Somente coordenadores podem solicitar prioridade para uma tarefa.", 403);
        var task = await LoadEditableTaskAsync(taskId, version, user, actor, cancellationToken);
        var ids = await db.UserDepartments.AsNoTracking()
            .Where(link => link.DepartmentId == task.CurrentDepartmentId && link.IsCoordinator)
            .Select(link => link.UserId).ToListAsync(cancellationToken);
        ids.AddRange(await db.TaskDepartments.Where(department => department.Id == task.CurrentDepartmentId && department.ApproverUserId.HasValue)
            .Select(department => department.ApproverUserId!.Value).ToArrayAsync(cancellationToken));
        if (task.AssigneeUserId.HasValue) ids.Add(task.AssigneeUserId.Value);
        var recipients = await db.Users.Where(person => ids.Contains(person.Id) && person.Active && person.BlockedAt == null)
            .Select(person => person.Id).Distinct().ToArrayAsync(cancellationToken);
        if (recipients.Length == 0) throw new DomainException("Defina um responsável, aprovador ou coordenador ativo para receber o aviso.");
        foreach (var recipient in recipients)
            AddNotification(task.Id, recipient, user.Id, "priority_requested", $"Tarefa com prioridade: {task.Protocol} · {task.Title}");
        task.UpdatedAt = DateTimeOffset.UtcNow;
        task.Version++;
        AddHistory(task.Id, user.Id, "priority_requested", "Aviso de prioridade enviado ao responsável, aprovador e coordenação do setor", null, new { Recipients = recipients });
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task ChangeSlaAsync(ChangeTaskSlaCommand command, ActorContext actor, CancellationToken cancellationToken = default)
    {
        RequireCapabilityOrManage(actor, "changeSla");
        var user = await GetActorUserAsync(actor, cancellationToken);
        var task = await LoadEditableTaskAsync(command.TaskId, command.Version, user, actor, cancellationToken);
        var previous = new { task.SlaPolicyId, task.FirstResponseDueAt, task.ServiceStartDueAt, task.SlaDueAt };
        if (!command.SlaPolicyId.HasValue)
        {
            task.SlaPolicyId = null; task.FirstResponseDueAt = null; task.ServiceStartDueAt = null; task.SlaDueAt = null;
        }
        else
        {
            var sla = await db.TaskSlaPolicies.SingleOrDefaultAsync(
                x => x.Id == command.SlaPolicyId && x.Active, cancellationToken)
                ?? throw new DomainException("SLA inválido ou inativo.");
            task.SlaPolicyId = sla.Id;
            task.FirstResponseDueAt = AddBusinessMinutes(task.CreatedAt, sla.FirstResponseMinutes, sla);
            task.ServiceStartDueAt = AddBusinessMinutes(task.CreatedAt, sla.ServiceStartMinutes, sla);
            task.SlaDueAt = AddBusinessMinutes(task.CreatedAt, sla.CompletionMinutes, sla);
        }
        task.UpdatedAt = DateTimeOffset.UtcNow;
        task.Version++;
        AddHistory(task.Id, user.Id, "sla_changed", "Política de SLA alterada", previous,
            new { task.SlaPolicyId, task.FirstResponseDueAt, task.ServiceStartDueAt, task.SlaDueAt });
        await NotifyInterestedAsync(task, user.Id, "sla_changed", $"O SLA da tarefa #{task.Number} foi alterado.", cancellationToken);
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task TransferAsync(TransferTaskCommand command, ActorContext actor, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(command.Reason))
            throw new DomainException("Informe o motivo do encaminhamento.");
        var user = await GetActorUserAsync(actor, cancellationToken);
        var task = await LoadVisibleTaskAsync(command.TaskId, user, actor, cancellationToken);
        await RequireTaskInteractionAsync(task, user, actor, cancellationToken);
        if (task.AssigneeUserId != user.Id)
        {
            actor.RequirePermission("tasks", "edit");
            RequireCapabilityOrManage(actor, "forward");
        }
        if (task.Version != command.Version) throw new DomainException("A tarefa foi alterada por outro usuário.", 409);
        if (task.AssigneeUserId.HasValue && task.AssigneeUserId != user.Id && command.AssigneeUserId != task.AssigneeUserId)
            throw new DomainException("Somente o responsável atual pode transferir a responsabilidade da tarefa.", 403);
        var destination = await db.TaskDepartments.SingleOrDefaultAsync(x => x.Id == command.DepartmentId && x.Active, cancellationToken)
            ?? throw new DomainException("Setor de destino inválido ou inativo.");
        if (destination.Id == task.CurrentDepartmentId)
            throw new DomainException("Selecione um setor diferente do setor atual.");
        if (destination.RequiresAssigneeOnTransfer && !command.AssigneeUserId.HasValue)
            throw new DomainException("O setor de destino exige um responsável.");
        if (command.AssigneeUserId.HasValue)
            await ValidateAssigneeAsync(command.AssigneeUserId.Value, cancellationToken);
        var previousDepartment = task.CurrentDepartmentId;
        var previousAssignee = task.AssigneeUserId;
        var previousStatus = task.StatusId;
        task.CurrentDepartmentId = destination.Id;
        task.AssigneeUserId = command.AssigneeUserId;
        await KeepPreviousAssigneeAsParticipantAsync(task, previousAssignee, command.AssigneeUserId, user.Id, cancellationToken);
        var destinationInitialStatus = await db.TaskStatuses
            .Where(status => status.Active && status.AcceptsNewTasks && status.IsInitial
                && (status.DepartmentId == destination.Id || status.DepartmentId == null))
            .OrderByDescending(status => status.DepartmentId == destination.Id)
            .ThenBy(status => status.DisplayOrder)
            .FirstOrDefaultAsync(cancellationToken);
        if (destinationInitialStatus is not null)
        {
            task.StatusId = destinationInitialStatus.Id;
            task.CompletedAt = null;
            task.Cancelled = false;
            await UpdatePauseStateAsync(task, destinationInitialStatus.Id, cancellationToken);
        }
        task.UpdatedAt = DateTimeOffset.UtcNow;
        task.Version++;
        var recalculated = false;
        if (command.RecalculateSla)
        {
            var sla = await ResolveSlaAsync(null, task.TypeId, task.PriorityId, destination.Id, cancellationToken);
            if (sla is not null)
            {
                task.SlaPolicyId = sla.Id;
                task.FirstResponseDueAt = AddBusinessMinutes(task.UpdatedAt, sla.FirstResponseMinutes, sla);
                task.ServiceStartDueAt = AddBusinessMinutes(task.UpdatedAt, sla.ServiceStartMinutes, sla);
                task.SlaDueAt = AddBusinessMinutes(task.UpdatedAt, sla.CompletionMinutes, sla);
                recalculated = true;
            }
        }
        db.TaskTransfers.Add(new()
        {
            TaskId = task.Id,
            FromDepartmentId = previousDepartment,
            ToDepartmentId = destination.Id,
            PreviousAssigneeUserId = previousAssignee,
            NewAssigneeUserId = task.AssigneeUserId,
            ActorUserId = user.Id,
            Reason = command.Reason.Trim(),
            SlaRecalculated = recalculated,
        });
        AddHistory(task.Id, user.Id, "transferred", $"Tarefa encaminhada para {destination.Name}",
            new { DepartmentId = previousDepartment, AssigneeUserId = previousAssignee, StatusId = previousStatus },
            new { DepartmentId = destination.Id, AssigneeUserId = task.AssigneeUserId, StatusId = task.StatusId, SlaRecalculated = recalculated },
            command.Reason);
        if (task.AssigneeUserId.HasValue && task.AssigneeUserId.Value != user.Id)
            AddNotification(task.Id, task.AssigneeUserId.Value, user.Id, "assigned", $"A tarefa #{task.Number} foi atribuída a você no setor {destination.Name}.");
        else if (!task.AssigneeUserId.HasValue)
            await NotifyDepartmentQueueAsync(task, user.Id, "transferred", $"A tarefa #{task.Number} chegou à fila do setor {destination.Name}.", cancellationToken);
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task AssignAsync(AssignTaskCommand command, ActorContext actor, CancellationToken cancellationToken = default)
    {
        var user = await GetActorUserAsync(actor, cancellationToken);
        var task = await LoadVisibleTaskAsync(command.TaskId, user, actor, cancellationToken);
        if (task.Version != command.Version) throw new DomainException("A tarefa foi alterada por outro usuário.", 409);
        var assigneeId = command.AssigneeUserId ?? user.Id;
        if (task.AssigneeUserId.HasValue)
        {
            if (task.AssigneeUserId != user.Id)
                throw new DomainException("Somente o responsável atual pode transferir a responsabilidade da tarefa.", 403);
        }
        else
        {
            if (assigneeId != user.Id)
                throw new DomainException("Assuma a tarefa em seu próprio nome antes de transferir a responsabilidade.", 403);
            if (!await db.UserDepartments.AnyAsync(x => x.UserId == user.Id && x.DepartmentId == task.CurrentDepartmentId, cancellationToken))
                throw new DomainException("Somente colaboradores do setor podem assumir uma tarefa da fila compartilhada.", 403);
        }
        await ValidateAssigneeAsync(assigneeId, cancellationToken);
        var previous = task.AssigneeUserId;
        task.AssigneeUserId = assigneeId;
        await KeepPreviousAssigneeAsParticipantAsync(task, previous, assigneeId, user.Id, cancellationToken);
        task.UpdatedAt = DateTimeOffset.UtcNow;
        task.Version++;
        AddHistory(task.Id, user.Id, "assignee_changed", "Responsável pela tarefa alterado",
            new { AssigneeUserId = previous }, new { AssigneeUserId = assigneeId });
        if (assigneeId != user.Id)
            AddNotification(task.Id, assigneeId, user.Id, "assigned", $"A tarefa #{task.Number} foi atribuída a você.");
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task UpdateDetailsAsync(UpdateTaskDetailsCommand command, ActorContext actor, CancellationToken cancellationToken = default)
    {
        actor.RequirePermission("tasks", "view");
        var user = await GetActorUserAsync(actor, cancellationToken);
        var task = await LoadVisibleTaskAsync(command.TaskId, user, actor, cancellationToken);
        if (task.CreatorUserId != user.Id)
            throw new DomainException("Somente o criador pode editar a descrição e o prazo diretamente.", 403);
        if (task.Version != command.Version)
            throw new DomainException("A tarefa foi alterada por outro usuário. Atualize antes de salvar.", 409);
        if (command.Field is not ("description" or "dueAt"))
            throw new DomainException("Campo de edição inválido.");
        if (command.Field == "description" && string.IsNullOrWhiteSpace(command.Description))
            throw new DomainException("Descrição da tarefa é obrigatória.");
        var previous = new { task.Description, task.DueAt, task.SlaDueAt };
        if (command.Field == "description") task.Description = command.Description!.Trim();
        else
        {
            task.DueAt = command.DueAt;
            // O prazo exibido usa o SLA quando existe; mantém a alteração manual consistente.
            if (task.SlaDueAt.HasValue) task.SlaDueAt = command.DueAt;
        }
        task.UpdatedAt = DateTimeOffset.UtcNow;
        task.Version++;
        AddHistory(task.Id, user.Id, "details_changed",
            command.Field == "description" ? "Descrição da tarefa alterada" : "Prazo de entrega alterado",
            previous, new { task.Description, task.DueAt, task.SlaDueAt });
        await db.SaveChangesAsync(cancellationToken);
    }

    public const string DevelopmentDepartmentName = "Desenvolvimento";
    public const string DevelopmentFirstStage = "Ajuste";

    public async Task MoveDevelopmentAsync(MoveTaskDevelopmentCommand command, ActorContext actor, CancellationToken cancellationToken = default)
    {
        if (!actor.HasPermission("ti", "edit") && !actor.HasPermission("tasks", "manage"))
            throw new DomainException("Você não tem permissão para movimentar desenvolvimentos.", 403);
        var stage = (command.Stage ?? "").Trim();
        if (stage.Length == 0 || stage.Length > 80)
            throw new DomainException("Etapa de desenvolvimento inválida.");
        var user = await GetActorUserAsync(actor, cancellationToken);
        var task = await LoadVisibleTaskAsync(command.TaskId, user, actor, cancellationToken);
        if (task.DevelopmentStage.Length == 0)
            throw new DomainException("Esta tarefa não está no dev board.");
        if (task.Version != command.Version)
            throw new DomainException("A tarefa foi alterada por outro usuário. Atualize antes de mover.", 409);
        if (task.DevelopmentStage == stage) return;
        var previous = new { task.DevelopmentStage };
        task.DevelopmentStage = stage;
        task.UpdatedAt = DateTimeOffset.UtcNow;
        task.Version++;
        AddHistory(task.Id, user.Id, "development_moved", $"Desenvolvimento movido para {stage}",
            previous, new { task.DevelopmentStage });
        // Chegando na última coluna, quem abriu a tarefa é avisado de que ela entrou em produção.
        if (task.CreatorUserId != user.Id
            && string.Equals(stage, await DevelopmentLastStageAsync(cancellationToken), StringComparison.OrdinalIgnoreCase))
            AddNotification(task.Id, task.CreatorUserId, user.Id, "development_ready",
                $"A tarefa #{task.Number} chegou em {stage} no desenvolvimento.");
        await db.SaveChangesAsync(cancellationToken);
    }

    private static readonly string[] DefaultDevelopmentStages = ["Ajuste", "Desenvolvimento", "Correção", "Em validação", "Em produção"];

    /// <summary>Última coluna do dev board: usa a configuração de colunas de TI, ou o padrão.</summary>
    private async Task<string> DevelopmentLastStageAsync(CancellationToken cancellationToken)
    {
        var raw = await db.WorkItems.AsNoTracking()
            .Where(item => item.Module == "ti" && item.RecordType == "Configuração de Kanban")
            .Select(item => item.Description).FirstOrDefaultAsync(cancellationToken);
        try
        {
            if (!string.IsNullOrWhiteSpace(raw)
                && System.Text.Json.JsonDocument.Parse(raw).RootElement.TryGetProperty("process", out var process)
                && process.ValueKind == System.Text.Json.JsonValueKind.Array)
            {
                var stages = process.EnumerateArray().Select(x => x.GetString()?.Trim() ?? "").Where(x => x.Length > 0).ToArray();
                if (stages.Length > 0) return stages[^1];
            }
        }
        catch (System.Text.Json.JsonException) { }
        return DefaultDevelopmentStages[^1];
    }

    /// <summary>Quem é do desenvolvimento (edita TI), gerencia tarefas ou coordena o setor Desenvolvimento.</summary>
    private async Task RequireDevelopmentTeamAsync(AppUser user, ActorContext actor, CancellationToken cancellationToken)
    {
        if (actor.HasPermission("ti", "edit") || actor.HasPermission("tasks", "manage")
            || await CanManageDevelopmentAsync(user, actor, cancellationToken)) return;
        throw new DomainException("Você não tem permissão para alterar o dev board.", 403);
    }

    /// <summary>Nome da versão do dev board. Versão concluída não recebe tarefas, salvo quando permitido.</summary>
    private async Task<string> RequireReleaseNameAsync(Guid versionId, CancellationToken cancellationToken, bool allowConcluded = false)
    {
        var release = await db.WorkItems.Where(item => item.Id == versionId && item.Module == "ti"
                && item.Description.Contains("developmentRelease"))
            .Select(item => new { item.Title, item.Description }).SingleOrDefaultAsync(cancellationToken)
            ?? throw new DomainException("Selecione uma versão de desenvolvimento válida.");
        if (!allowConcluded && IsConcludedRelease(release.Description))
            throw new DomainException($"A versão {release.Title} já foi concluída. Escolha outra versão.");
        return release.Title;
    }

    private static bool IsConcludedRelease(string description)
    {
        try
        {
            return System.Text.Json.JsonDocument.Parse(description).RootElement.TryGetProperty("status", out var status)
                && status.ValueKind == System.Text.Json.JsonValueKind.String && status.GetString() == "Concluída";
        }
        catch (System.Text.Json.JsonException) { return false; }
    }

    public async Task ChangeDevelopmentVersionAsync(ChangeTaskDevelopmentVersionCommand command, ActorContext actor, CancellationToken cancellationToken = default)
    {
        var user = await GetActorUserAsync(actor, cancellationToken);
        await RequireDevelopmentTeamAsync(user, actor, cancellationToken);
        var task = await LoadVisibleTaskAsync(command.TaskId, user, actor, cancellationToken);
        if (task.DevelopmentStage.Length == 0) throw new DomainException("Esta tarefa não está no dev board.");
        if (task.Version != command.Version)
            throw new DomainException("A tarefa foi alterada por outro usuário. Atualize antes de alterar.", 409);
        var versionName = await RequireReleaseNameAsync(command.VersionId, cancellationToken);
        if (task.DevelopmentVersionId == command.VersionId) return;
        var previous = new { task.DevelopmentVersionId };
        task.DevelopmentVersionId = command.VersionId;
        task.UpdatedAt = DateTimeOffset.UtcNow;
        task.Version++;
        AddHistory(task.Id, user.Id, "development_version_changed", $"Tarefa movida para a versão {versionName}",
            previous, new { task.DevelopmentVersionId });
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task RemoveFromDevelopmentAsync(RemoveTaskFromDevelopmentCommand command, ActorContext actor, CancellationToken cancellationToken = default)
    {
        var user = await GetActorUserAsync(actor, cancellationToken);
        await RequireDevelopmentTeamAsync(user, actor, cancellationToken);
        var task = await LoadVisibleTaskAsync(command.TaskId, user, actor, cancellationToken);
        if (task.DevelopmentStage.Length == 0) throw new DomainException("Esta tarefa não está no dev board.");
        if (task.Version != command.Version)
            throw new DomainException("A tarefa foi alterada por outro usuário. Atualize antes de alterar.", 409);
        var previous = new { task.DevelopmentStage, task.DevelopmentVersionId };
        task.DevelopmentStage = "";
        task.DevelopmentVersionId = null;
        task.UpdatedAt = DateTimeOffset.UtcNow;
        task.Version++;
        AddHistory(task.Id, user.Id, "development_removed", "Tarefa removida do dev board", previous, null);
        await db.SaveChangesAsync(cancellationToken);
    }

    /// <summary>Fechamento de versão: leva as tarefas que ainda não foram concluídas para a próxima versão.</summary>
    public async Task MoveDevelopmentTasksAsync(MoveDevelopmentTasksCommand command, ActorContext actor, CancellationToken cancellationToken = default)
    {
        var user = await GetActorUserAsync(actor, cancellationToken);
        await RequireDevelopmentTeamAsync(user, actor, cancellationToken);
        if (command.FromVersionId == command.ToVersionId)
            throw new DomainException("Selecione uma versão de destino diferente da origem.");
        await RequireReleaseNameAsync(command.FromVersionId, cancellationToken, allowConcluded: true);
        var targetName = await RequireReleaseNameAsync(command.ToVersionId, cancellationToken);
        var tasks = await db.CorporateTasks.Where(task => task.DevelopmentVersionId == command.FromVersionId
            && task.DevelopmentStage != "" && task.CompletedAt == null && !task.Cancelled).ToListAsync(cancellationToken);
        if (tasks.Count == 0) throw new DomainException("Não há tarefas pendentes nesta versão.");
        foreach (var task in tasks)
        {
            task.DevelopmentVersionId = command.ToVersionId;
            task.UpdatedAt = DateTimeOffset.UtcNow;
            task.Version++;
            AddHistory(task.Id, user.Id, "development_version_changed", $"Tarefa movida para a versão {targetName} no fechamento da versão anterior",
                new { DevelopmentVersionId = command.FromVersionId }, new { DevelopmentVersionId = command.ToVersionId });
        }
        await db.SaveChangesAsync(cancellationToken);
    }

    /// <summary>
    /// Conclusão da versão: leva à última coluna as tarefas ainda abertas dela e conclui cada uma em Tarefas
    /// (status final do setor), avisando quem abriu e os demais interessados. Como a conclusão em lote dispensa
    /// a aprovação, só quem gerencia tarefas pode fazer. Devolve quantas tarefas foram concluídas.
    /// </summary>
    public async Task<int> CompleteDevelopmentVersionAsync(CompleteDevelopmentVersionCommand command, ActorContext actor, CancellationToken cancellationToken = default)
    {
        var user = await GetActorUserAsync(actor, cancellationToken);
        await RequireDevelopmentTeamAsync(user, actor, cancellationToken);
        await RequireReleaseNameAsync(command.VersionId, cancellationToken, allowConcluded: true);
        var tasks = await db.CorporateTasks.Where(task => task.DevelopmentVersionId == command.VersionId
            && task.DevelopmentStage != "" && task.CompletedAt == null && !task.Cancelled).ToListAsync(cancellationToken);
        // Versão sem tarefas abertas: só a versão é concluída, sem exigir gerência de tarefas.
        if (tasks.Count == 0) return 0;
        if (!actor.HasPermission("tasks", "manage"))
            throw new DomainException("Somente quem gerencia tarefas pode concluir as tarefas de uma versão.", 403);
        var finals = (await db.TaskStatuses.AsNoTracking().Where(x => x.Active && x.IsFinal).ToListAsync(cancellationToken))
            .Where(x => !x.Name.Contains("cancel", StringComparison.OrdinalIgnoreCase) && !x.RequiresJustification)
            .OrderBy(x => x.DisplayOrder).ToList();
        var plan = new List<(CorporateTask Task, TaskStatusEntity Status)>();
        foreach (var task in tasks)
        {
            var status = finals.FirstOrDefault(x => x.DepartmentId == task.CurrentDepartmentId)
                ?? finals.FirstOrDefault(x => x.DepartmentId == null)
                ?? throw new DomainException($"Não há um status de conclusão configurado para a tarefa #{task.Number}.");
            if (string.IsNullOrWhiteSpace(task.Description))
                throw new DomainException($"A tarefa #{task.Number} não pode ser concluída sem descrição.");
            plan.Add((task, status));
        }
        var lastStage = await DevelopmentLastStageAsync(cancellationToken);
        var now = DateTimeOffset.UtcNow;
        foreach (var (task, status) in plan)
        {
            var previousStage = task.DevelopmentStage;
            var previousStatus = task.StatusId;
            if (!string.Equals(previousStage, lastStage, StringComparison.Ordinal))
            {
                task.DevelopmentStage = lastStage;
                AddHistory(task.Id, user.Id, "development_moved", $"Desenvolvimento movido para {lastStage} na conclusão da versão",
                    new { DevelopmentStage = previousStage }, new { task.DevelopmentStage });
            }
            task.StatusId = status.Id;
            task.CompletedAt = now;
            task.UpdatedAt = now;
            task.Version++;
            await UpdatePauseStateAsync(task, status.Id, cancellationToken);
            AddHistory(task.Id, user.Id, "completed", $"Status alterado para {status.Name} na conclusão da versão",
                new { StatusId = previousStatus }, new { StatusId = status.Id });
            await NotifyInterestedAsync(task, user.Id, "status_changed", $"A tarefa #{task.Number} mudou para {status.Name}.", cancellationToken);
            await NotifyCompletedAsync(task, user.Id, cancellationToken);
        }
        await db.SaveChangesAsync(cancellationToken);
        return plan.Count;
    }

    /// <summary>
    /// O coordenador de TI, depois de validar a tarefa, envia a própria tarefa para o dev board da versão
    /// escolhida, na primeira coluna. O responsável do desenvolvimento é opcional. A tarefa não é copiada
    /// nem concluída e continua em Tarefas.
    /// </summary>
    public async Task SendToDevelopmentAsync(SendTaskToDevelopmentCommand command, ActorContext actor, CancellationToken cancellationToken = default)
    {
        var user = await GetActorUserAsync(actor, cancellationToken);
        if (!await CanManageDevelopmentAsync(user, actor, cancellationToken))
            throw new DomainException("Somente o coordenador do setor Desenvolvimento envia tarefas para o dev board.", 403);
        var stage = string.IsNullOrWhiteSpace(command.Stage) ? DevelopmentFirstStage : command.Stage.Trim();
        if (stage.Length > 80)
            throw new DomainException("Etapa de desenvolvimento inválida.");
        var task = await LoadVisibleTaskAsync(command.TaskId, user, actor, cancellationToken);
        if (task.Version != command.Version)
            throw new DomainException("A tarefa foi alterada por outro usuário. Atualize antes de enviar.", 409);
        if (task.CompletedAt.HasValue || task.Cancelled)
            throw new DomainException("Tarefas concluídas ou canceladas não podem ser enviadas para Desenvolvimento.");
        if (task.DevelopmentStage.Length > 0)
            throw new DomainException("Esta tarefa já está no dev board.");
        var versionName = await RequireReleaseNameAsync(command.VersionId, cancellationToken);
        string? assigneeName = null;
        if (command.AssigneeUserId.HasValue)
        {
            await ValidateAssigneeAsync(command.AssigneeUserId.Value, cancellationToken);
            assigneeName = await db.Users.Where(x => x.Id == command.AssigneeUserId.Value).Select(x => x.DisplayName).SingleAsync(cancellationToken);
        }
        // A tarefa passa para o setor Desenvolvimento (o de origem continua registrado) e volta ao
        // status inicial dele, como em qualquer transferência. Ao sair do dev board ela fica no setor atual.
        var developmentDepartment = await db.TaskDepartments.FirstOrDefaultAsync(
            department => department.Active && department.Name.ToLower() == DevelopmentDepartmentName.ToLower(), cancellationToken)
            ?? throw new DomainException("O setor Desenvolvimento não foi encontrado ou está inativo.");
        var previousDepartmentName = await db.TaskDepartments.Where(department => department.Id == task.CurrentDepartmentId)
            .Select(department => department.Name).SingleAsync(cancellationToken);
        var movedDepartment = task.CurrentDepartmentId != developmentDepartment.Id;
        var previous = new { task.AssigneeUserId, task.CurrentDepartmentId, task.StatusId, task.DevelopmentStage, task.DevelopmentVersionId };
        if (movedDepartment)
        {
            task.CurrentDepartmentId = developmentDepartment.Id;
            var initialStatus = await db.TaskStatuses
                .Where(status => status.Active && status.AcceptsNewTasks && status.IsInitial
                    && (status.DepartmentId == developmentDepartment.Id || status.DepartmentId == null))
                .OrderByDescending(status => status.DepartmentId == developmentDepartment.Id)
                .ThenBy(status => status.DisplayOrder)
                .FirstOrDefaultAsync(cancellationToken);
            if (initialStatus is not null)
            {
                task.StatusId = initialStatus.Id;
                task.CompletedAt = null;
                task.Cancelled = false;
                await UpdatePauseStateAsync(task, initialStatus.Id, cancellationToken);
            }
        }
        task.DevelopmentStage = stage;
        task.DevelopmentVersionId = command.VersionId;
        if (command.AssigneeUserId.HasValue)
        {
            await KeepPreviousAssigneeAsParticipantAsync(task, task.AssigneeUserId, command.AssigneeUserId, user.Id, cancellationToken);
            task.AssigneeUserId = command.AssigneeUserId;
        }
        task.UpdatedAt = DateTimeOffset.UtcNow;
        task.Version++;
        AddHistory(task.Id, user.Id, "development_sent",
            $"Tarefa enviada para o dev board da versão {versionName}"
                + (movedDepartment ? $", setor alterado de {previousDepartmentName} para {developmentDepartment.Name}" : "")
                + (assigneeName is null ? "" : $", responsável {assigneeName}"),
            previous, new { task.AssigneeUserId, task.CurrentDepartmentId, task.StatusId, task.DevelopmentStage, task.DevelopmentVersionId });
        if (command.AssigneeUserId.HasValue && command.AssigneeUserId != user.Id)
            AddNotification(task.Id, command.AssigneeUserId.Value, user.Id, "assigned", $"O desenvolvimento da tarefa #{task.Number} foi atribuído a você.");
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task UpdateAsync(UpdateCorporateTaskCommand command, ActorContext actor, CancellationToken cancellationToken = default)
    {
        actor.RequirePermission("tasks", "edit");
        if (string.IsNullOrWhiteSpace(command.Title))
            throw new DomainException("Título da tarefa é obrigatório.");
        if (string.IsNullOrWhiteSpace(command.Description))
            throw new DomainException("Descrição da tarefa é obrigatória.");
        var whatsAppDigits = await NormalizeClientWhatsAppAsync(command.ClientWhatsApp, command.CustomerId, cancellationToken);
        var user = await GetActorUserAsync(actor, cancellationToken);
        var task = await LoadVisibleTaskAsync(command.TaskId, user, actor, cancellationToken);
        RequireCreatorOrAssignee(task, user);
        if (task.Version != command.Version)
            throw new DomainException("A tarefa foi alterada por outro usuário.", 409);
        var type = await db.TaskTypes.SingleOrDefaultAsync(x => x.Id == command.TypeId && x.Active, cancellationToken)
            ?? throw new DomainException("Tipo de tarefa inválido ou inativo.");
        if (!await db.TaskTypeDepartments.AnyAsync(x => x.TaskTypeId == type.Id && x.DepartmentId == task.CurrentDepartmentId, cancellationToken))
            throw new DomainException("O tipo de tarefa não pertence ao setor atual.");
        var customerName = "";
        if (command.CustomerId.HasValue)
            customerName = await db.Customers.Where(x => x.Id == command.CustomerId.Value)
                .Select(x => x.TradeName).SingleOrDefaultAsync(cancellationToken)
                ?? throw new DomainException("Cliente não encontrado.");

        var previous = new
        {
            task.Title,
            task.Description,
            task.TypeId,
            task.CustomerId,
            task.CustomerCode,
            task.CustomerName,
            task.ClientWhatsApp,
            task.CancellationRequest,
        };
        task.Title = command.Title.Trim();
        task.Description = command.Description.Trim();
        task.TypeId = type.Id;
        task.CustomerId = command.CustomerId;
        task.CustomerCode = command.CustomerCode?.Trim() ?? "";
        task.CustomerName = customerName.Length > 0 ? customerName : command.CustomerName?.Trim() ?? "";
        task.ClientWhatsApp = whatsAppDigits;
        task.CancellationRequest = command.CancellationRequest;
        task.UpdatedAt = DateTimeOffset.UtcNow;
        task.Version++;

        var participants = await db.TaskParticipants.Where(x => x.TaskId == task.Id).ToListAsync(cancellationToken);
        var previousParticipantIds = participants.Select(entry => entry.UserId).ToHashSet();
        var nextParticipantIds = (command.ParticipantUserIds ?? []).Distinct().ToArray();
        db.TaskParticipants.RemoveRange(participants);
        foreach (var participantId in nextParticipantIds)
            db.TaskParticipants.Add(new TaskParticipant { TaskId = task.Id, UserId = participantId });
        var addedParticipantIds = nextParticipantIds.Where(id => !previousParticipantIds.Contains(id)).ToHashSet();
        foreach (var participantId in addedParticipantIds.Where(id => id != user.Id))
            AddNotification(task.Id, participantId, user.Id, "participant_added", $"Você foi incluído como participante da tarefa #{task.Number}.");
        AddHistory(task.Id, user.Id, "updated", "Tarefa editada", previous,
            new { task.Title, task.Description, task.TypeId, task.CustomerId, task.CustomerCode, task.CustomerName, task.ClientWhatsApp, task.CancellationRequest });
        await NotifyInterestedAsync(task, user.Id, "updated", $"A tarefa #{task.Number} foi atualizada.", cancellationToken, nextParticipantIds, addedParticipantIds);
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task DeleteAsync(DeleteCorporateTaskCommand command, ActorContext actor, CancellationToken cancellationToken = default)
    {
        actor.RequirePermission("tasks", "edit");
        var user = await GetActorUserAsync(actor, cancellationToken);
        var task = await LoadVisibleTaskAsync(command.TaskId, user, actor, cancellationToken);
        RequireCreatorOrAssignee(task, user);
        if (task.Version != command.Version)
            throw new DomainException("A tarefa foi alterada por outro usuário.", 409);
        var storageKeys = await db.TaskAttachments.Where(x => x.TaskId == task.Id)
            .Select(x => x.StorageKey).ToListAsync(cancellationToken);
        db.CorporateTasks.Remove(task);
        await db.SaveChangesAsync(cancellationToken);
        if (fileStorage is not null)
            foreach (var storageKey in storageKeys.Where(key => !string.IsNullOrWhiteSpace(key) && !Uri.IsWellFormedUriString(key, UriKind.Absolute)))
                await fileStorage.DeleteAsync(storageKey, cancellationToken);
    }

    public async Task<Guid> AddCommentAsync(AddTaskCommentCommand command, ActorContext actor, CancellationToken cancellationToken = default)
    {
        actor.RequirePermission("tasks", "edit");
        if (string.IsNullOrWhiteSpace(command.Body) && !command.AttachmentsPending)
            throw new DomainException("O comentário não pode ficar vazio.");
        if (command.AttachmentsPending && command.AttachmentCount <= 0)
            throw new DomainException("Informe a quantidade de anexos do comentário.");
        var user = await GetActorUserAsync(actor, cancellationToken);
        var task = await LoadVisibleTaskAsync(command.TaskId, user, actor, cancellationToken);
        var mentions = command.MentionedUserIds?.Distinct().ToList() ?? [];
        var comment = new TaskComment
        {
            TaskId = task.Id,
            AuthorUserId = user.Id,
            Body = command.Body,
            PendingAttachmentCount = command.AttachmentsPending ? command.AttachmentCount : 0,
            MentionedUserIdsJson = JsonSerializer.Serialize(mentions, JsonOptions),
        };
        db.TaskComments.Add(comment);
        if (comment.PendingAttachmentCount == 0)
            await PublishCommentEventAsync(task, comment, user, cancellationToken);
        await db.SaveChangesAsync(cancellationToken);
        return comment.Id;
    }

    public async Task PublishCommentAsync(Guid taskId, Guid commentId, ActorContext actor, CancellationToken cancellationToken = default)
    {
        actor.RequirePermission("tasks", "edit");
        var user = await GetActorUserAsync(actor, cancellationToken);
        var task = await LoadVisibleTaskAsync(taskId, user, actor, cancellationToken);
        var comment = await db.TaskComments.SingleOrDefaultAsync(x => x.Id == commentId && x.TaskId == taskId, cancellationToken)
            ?? throw new DomainException("Comentário não encontrado.", 404);
        if (comment.AuthorUserId != user.Id) throw new DomainException("Somente o autor pode publicar o comentário.", 403);
        if (comment.PendingAttachmentCount == 0) return;
        if (await db.TaskAttachments.CountAsync(x => x.CommentId == commentId, cancellationToken) != comment.PendingAttachmentCount)
            throw new DomainException("Aguarde a conclusão de todos os anexos antes de publicar.", 409);
        var files = await db.TaskAttachments.Where(x => x.CommentId == commentId).ToListAsync(cancellationToken);
        foreach (var file in files)
            AddHistory(task.Id, user.Id, "attachment_added", $"Anexo incluído: {file.FileName}", null, new { file.Id, file.FileName, file.SizeBytes });
        comment.PendingAttachmentCount = 0;
        comment.UpdatedAt = DateTimeOffset.UtcNow;
        comment.Version++;
        await PublishCommentEventAsync(task, comment, user, cancellationToken);
        await db.SaveChangesAsync(cancellationToken);
    }

    private async Task PublishCommentEventAsync(CorporateTask task, TaskComment comment, AppUser user, CancellationToken cancellationToken)
    {
        AddHistory(task.Id, user.Id, "comment_added", "Comentário incluído", null, new { comment.Id });
        if (task.AssigneeUserId is { } responsibleId)
            AddNotification(task.Id, responsibleId, user.Id, "comment_added", $"Novo comentário na tarefa #{task.Number}.");
        else
            await NotifyDepartmentQueueAsync(task, user.Id, "comment_added", $"Novo comentário na tarefa #{task.Number} da fila do seu setor.", cancellationToken);
    }

    public async Task UpdateCommentAsync(UpdateTaskCommentCommand command, ActorContext actor, CancellationToken cancellationToken = default)
    {
        actor.RequirePermission("tasks", "edit");
        var body = CommentFiles.Validate(command.Body, 4000);
        var user = await GetActorUserAsync(actor, cancellationToken);
        var task = await LoadVisibleTaskAsync(command.TaskId, user, actor, cancellationToken);
        var comment = await db.TaskComments.SingleOrDefaultAsync(entry => entry.Id == command.CommentId && entry.TaskId == task.Id, cancellationToken)
            ?? throw new DomainException("Comentário não encontrado.", 404);
        if (comment.AuthorUserId != user.Id)
            throw new DomainException("Somente o autor pode editar este comentário.", 403);
        comment.Body = body;
        comment.UpdatedAt = DateTimeOffset.UtcNow;
        AddHistory(task.Id, user.Id, "comment_updated", "Comentário editado pelo autor", null, new { comment.Id });
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task CommunicateWithClientAsync(ClientCommunicationCommand command, ActorContext actor, CancellationToken cancellationToken = default)
    {
        var user = await GetActorUserAsync(actor, cancellationToken);
        var task = await LoadVisibleTaskAsync(command.TaskId, user, actor, cancellationToken);
        await RequireTaskInteractionAsync(task, user, actor, cancellationToken);
        var action = command.Action.Trim();
        var normalized = action.ToLowerInvariant() switch
        {
            "requestcontact" => "Avisar Cliente",
            "notifyclient" or "clientinformed" => "Cliente Informado",
            "noneed" => "Sem Necessidade",
            _ => "",
        };
        if (string.IsNullOrWhiteSpace(normalized))
            throw new DomainException("Ação de comunicação inválida.");
        if (normalized != "Sem Necessidade" && string.IsNullOrWhiteSpace(command.Message))
            throw new DomainException("Informe a orientação ou mensagem ao cliente.");
        var now = DateTimeOffset.UtcNow;
        task.ClientNotificationState = normalized;
        task.UpdatedAt = now;
        task.Version++;
        if (normalized == "Avisar Cliente")
        {
            task.ClientNotificationRequestedAt = now;
            task.ClientNotifiedAt = null;
            task.ClientNotifiedByUserId = null;
        }
        if (normalized == "Cliente Informado")
        {
            task.ClientNotifiedAt = now;
            task.ClientNotifiedByUserId = user.Id;
        }
        var result = normalized == "Avisar Cliente" ? "Aviso enviado ao criador, responsável, coordenadores e aprovador" : normalized;
        db.TaskClientCommunications.Add(new()
        {
            TaskId = task.Id,
            ActorUserId = user.Id,
            Action = action,
            Channel = string.IsNullOrWhiteSpace(command.Channel) ? "Interno" : command.Channel.Trim(),
            Message = command.Message?.Trim() ?? "",
            Result = result,
        });
        AddHistory(task.Id, user.Id, "client_communication",
            $"Aviso ao cliente: {normalized}", null,
            new { Action = action, State = normalized, command.Channel, Result = result });
        if (normalized == "Avisar Cliente")
        {
            await PublishClientContactRequestAsync(task, user.Id, command.Message!.Trim(), cancellationToken);
        }
        else
        {
            var pending = await db.TaskNotifications.Where(entry => entry.TaskId == task.Id
                && entry.EventType == "client_contact_requested" && !entry.Read).ToArrayAsync(cancellationToken);
            foreach (var entry in pending) { entry.Read = true; entry.ReadAt = now; }
            var notices = await db.CompanyNotices.Where(entry => entry.Active && entry.Title == $"Avisar o cliente · {task.Protocol}"
                && entry.Body.Contains($"[TASK_LINK:/?mod=tasks&task={task.Id}]")).ToArrayAsync(cancellationToken);
            foreach (var notice in notices) { notice.Active = false; notice.UpdatedAt = now; }
        }
        await db.SaveChangesAsync(cancellationToken);
    }

    private async Task PublishClientContactRequestAsync(CorporateTask task, Guid actorId, string message, CancellationToken ct)
    {
        var recipients = await WorkflowStakeholderIdsAsync(task, ct);
        var pending = await db.TaskNotifications.Where(entry => entry.TaskId == task.Id
            && entry.EventType == "client_contact_requested" && !entry.Read).Select(entry => entry.RecipientUserId).ToArrayAsync(ct);
        var title = $"Avisar o cliente · {task.Protocol}";
        var link = $"[TASK_LINK:/?mod=tasks&task={task.Id}]";
        var notices = await db.CompanyNotices.Where(entry => entry.Active && entry.Title == title && entry.Body.Contains(link)).ToArrayAsync(ct);
        foreach (var recipient in recipients)
        {
            if (!pending.Contains(recipient))
                AddNotification(task.Id, recipient, actorId, "client_contact_requested",
                    $"O cliente da tarefa {task.Protocol} precisa ser avisado. Após o contato, marque Cliente informado.");
            var notice = notices.FirstOrDefault(entry => entry.TargetUserId == recipient);
            if (notice is null)
                db.CompanyNotices.Add(new CompanyNotice
                {
                    Title = title, Body = $"{message}\n\n{link}", Type = "Importante", Kind = "Aviso",
                    Audience = "Colaborador", TargetUserId = recipient, AuthorUserId = actorId,
                    PublishedAt = DateTimeOffset.UtcNow, Active = true,
                });
            else
            {
                notice.Body = $"{message}\n\n{link}";
                notice.UpdatedAt = DateTimeOffset.UtcNow;
            }
        }
    }

    private async Task<Guid[]> NotifyWorkflowStakeholdersAsync(CorporateTask task, Guid actorId, string eventType, string message,
        CancellationToken ct, bool includeParticipants = false)
    {
        var recipients = await WorkflowStakeholderIdsAsync(task, ct, includeParticipants);
        foreach (var recipient in recipients)
            AddNotification(task.Id, recipient, actorId, eventType, message);
        return recipients;
    }

    private async Task<Guid[]> WorkflowStakeholderIdsAsync(CorporateTask task, CancellationToken ct, bool includeParticipants = false)
    {
        var ids = await db.UserDepartments.AsNoTracking()
            .Where(link => link.IsCoordinator && (link.DepartmentId == task.SourceDepartmentId || link.DepartmentId == task.CurrentDepartmentId))
            .Select(link => link.UserId).ToListAsync(ct);
        ids.AddRange(await db.TaskDepartments.Where(department => department.Id == task.CurrentDepartmentId && department.ApproverUserId.HasValue).Select(department => department.ApproverUserId!.Value).ToArrayAsync(ct));
        ids.Add(task.CreatorUserId);
        if (task.AssigneeUserId.HasValue) ids.Add(task.AssigneeUserId.Value);
        if (includeParticipants)
            ids.AddRange(await db.TaskParticipants.Where(link => link.TaskId == task.Id).Select(link => link.UserId).ToArrayAsync(ct));
        var recipients = await db.Users.AsNoTracking().Where(user => ids.Contains(user.Id) && user.Active && user.BlockedAt == null)
            .Select(user => user.Id).Distinct().ToArrayAsync(ct);
        return recipients;
    }

    public async Task<Guid> SaveDepartmentAsync(SaveTaskDepartmentCommand command, ActorContext actor, CancellationToken cancellationToken = default)
    {
        RequireCatalogManagement(actor);
        if (string.IsNullOrWhiteSpace(command.Name)) throw new DomainException("Nome do setor é obrigatório.");
        var name = command.Name.Trim();
        if (await db.Users.CountAsync(x => command.CoordinatorUserIds.Contains(x.Id) && x.Active && x.BlockedAt == null, cancellationToken) != command.CoordinatorUserIds.Distinct().Count())
            throw new DomainException("Selecione coordenadores ativos e válidos.");
        if (command.ApproverUserId.HasValue && !await db.Users.AnyAsync(user => user.Id == command.ApproverUserId && user.Active && user.BlockedAt == null, cancellationToken))
            throw new DomainException("Selecione um aprovador ativo e válido.");
        var normalizedName = name.ToUpperInvariant();
        TaskDepartment? entity = command.Id.HasValue
            ? await db.TaskDepartments.SingleOrDefaultAsync(x => x.Id == command.Id, cancellationToken)
                ?? throw new DomainException("Setor não encontrado.", 404)
            : null;

        var duplicateQuery = db.TaskDepartments.AsQueryable();
        if (command.Id.HasValue)
            duplicateQuery = duplicateQuery.Where(x => x.Id != command.Id.Value);
        var duplicate = await duplicateQuery
            .FirstOrDefaultAsync(x => x.Name.ToUpper() == normalizedName, cancellationToken);

        if (duplicate is not null)
        {
            if (duplicate.Active)
                throw new DomainException("Já existe um setor ativo com este nome.", 409);
            if (command.Id.HasValue)
                throw new DomainException("Já existe um setor inativo com este nome. Reative-o diretamente na lista.", 409);

            // Um novo cadastro com o mesmo nome reativa o registro existente, sem violar o índice único.
            entity = duplicate;
        }

        entity ??= new TaskDepartment { Name = name };
        entity.Name = name; entity.Description = command.Description?.Trim() ?? "";
        entity.Active = command.Active; entity.RequiresAssigneeOnTransfer = command.RequiresAssigneeOnTransfer;
        entity.ApproverUserId = command.ApproverUserId;
        entity.UpdatedAt = DateTimeOffset.UtcNow;
        if (!command.Id.HasValue && duplicate is null) db.TaskDepartments.Add(entity);
        if (entity.Active && !await db.AgendaCalendars.AnyAsync(x => x.DepartmentId == entity.Id, cancellationToken))
            db.AgendaCalendars.Add(new AgendaCalendar { Name = entity.Name, DepartmentId = entity.Id, Description = $"Agenda automática do setor {entity.Name}." });
        var existing = await db.UserDepartments.Where(x => x.DepartmentId == entity.Id).ToListAsync(cancellationToken);
        foreach (var membership in existing)
            membership.IsCoordinator = command.CoordinatorUserIds.Contains(membership.UserId);
        foreach (var userId in command.CoordinatorUserIds.Except(existing.Select(x => x.UserId)))
            db.UserDepartments.Add(new() { UserId = userId, DepartmentId = entity.Id, IsCoordinator = true });
        await db.SaveChangesAsync(cancellationToken);
        return entity.Id;
    }

    public async Task<Guid> SavePriorityAsync(SaveTaskPriorityCommand command, ActorContext actor, CancellationToken cancellationToken = default)
    {
        RequireCatalogManagement(actor);
        if (string.IsNullOrWhiteSpace(command.Name)) throw new DomainException("Nome da prioridade é obrigatório.");
        if (command.SeverityOrder < 0 || command.DefaultDueMinutes is <= 0)
            throw new DomainException("A ordem não pode ser negativa e o prazo padrão deve ser positivo.");
        if (!System.Text.RegularExpressions.Regex.IsMatch(command.Color ?? "", "^#[0-9a-fA-F]{6}$"))
            throw new DomainException("Informe uma cor válida para a prioridade.");
        if (await db.TaskPriorities.AnyAsync(x => x.Id != command.Id && x.Name.ToUpper() == command.Name.Trim().ToUpper(), cancellationToken))
            throw new DomainException("Já existe uma prioridade com este nome. Edite ou reative o cadastro existente.", 409);
        var entity = command.Id.HasValue
            ? await db.TaskPriorities.SingleOrDefaultAsync(x => x.Id == command.Id, cancellationToken) ?? throw new DomainException("Prioridade não encontrada.", 404)
            : new TaskPriority { Name = command.Name.Trim() };
        entity.Name = command.Name.Trim(); entity.SeverityOrder = command.SeverityOrder;
        entity.Color = command.Color!; entity.DefaultDueMinutes = command.DefaultDueMinutes; entity.Active = command.Active;
        entity.UpdatedAt = DateTimeOffset.UtcNow;
        if (!command.Id.HasValue) db.TaskPriorities.Add(entity);
        await db.SaveChangesAsync(cancellationToken);
        return entity.Id;
    }

    public async Task<Guid> SaveStatusAsync(SaveTaskStatusCommand command, ActorContext actor, CancellationToken cancellationToken = default)
    {
        RequireCatalogManagement(actor);
        if (string.IsNullOrWhiteSpace(command.Name)) throw new DomainException("Nome do status é obrigatório.");
        if (command.IsInitial && command.IsFinal) throw new DomainException("Um status não pode ser inicial e final.");
        if (command.DisplayOrder < 0) throw new DomainException("A posição da etapa não pode ser negativa.");
        if (command.DepartmentId.HasValue && !await db.TaskDepartments.AnyAsync(x => x.Id == command.DepartmentId && (!command.Active || x.Active), cancellationToken))
            throw new DomainException("Selecione um setor ativo e válido para a etapa.");
        if (await db.TaskStatuses.AnyAsync(x => x.Id != command.Id && x.DepartmentId == command.DepartmentId && x.Name.ToUpper() == command.Name.Trim().ToUpper(), cancellationToken))
            throw new DomainException("Já existe uma etapa com este nome neste setor. Edite ou reative o cadastro existente.", 409);
        if (command.Id.HasValue && (!command.Active || !command.AcceptsNewTasks || command.IsFinal))
            await RequireAvailableInitialStatusAsync(command.Id.Value, cancellationToken);
        var entity = command.Id.HasValue
            ? await db.TaskStatuses.SingleOrDefaultAsync(x => x.Id == command.Id, cancellationToken) ?? throw new DomainException("Etapa não encontrada.", 404)
            : new TaskStatusEntity { Name = command.Name.Trim() };
        entity.Name = command.Name.Trim(); entity.DepartmentId = command.DepartmentId;
        entity.DisplayOrder = command.DisplayOrder; entity.KanbanColumn = command.Name.Trim();
        entity.IsInitial = command.IsInitial; entity.IsFinal = command.IsFinal;
        entity.AcceptsNewTasks = command.AcceptsNewTasks; entity.ManualMovement = command.ManualMovement;
        entity.RequiresJustification = command.RequiresJustification; entity.Active = command.Active;
        entity.UpdatedAt = DateTimeOffset.UtcNow;
        if (!command.Id.HasValue)
        {
            db.TaskStatuses.Add(entity);
            // Uma coluna recém-criada participa dos fluxos do setor, sem exigir um segundo cadastro.
            var typeIds = await db.TaskTypes.Where(x => x.Active && (!command.DepartmentId.HasValue
                || db.TaskTypeDepartments.Any(link => link.TaskTypeId == x.Id && link.DepartmentId == command.DepartmentId)))
                .Select(x => x.Id).ToListAsync(cancellationToken);
            foreach (var typeId in typeIds) db.TaskTypeStatuses.Add(new() { TaskTypeId = typeId, StatusId = entity.Id });
        }
        await db.SaveChangesAsync(cancellationToken);
        return entity.Id;
    }

    public async Task<Guid> SaveSlaPolicyAsync(SaveTaskSlaPolicyCommand command, ActorContext actor, CancellationToken cancellationToken = default)
    {
        RequireCatalogManagement(actor);
        if (string.IsNullOrWhiteSpace(command.Name)) throw new DomainException("Nome da política de SLA é obrigatório.");
        if (command.CompletionMinutes <= 0) throw new DomainException("O prazo de conclusão do SLA deve ser positivo.");
        if (command.BusinessDays.Count == 0 || command.BusinessDays.Any(day => day < 0 || day > 6)) throw new DomainException("Selecione dias úteis válidos para o SLA.");
        if (command.FirstResponseMinutes < 0 || command.ServiceStartMinutes < 0 || command.AlertBeforeMinutes < 0 || command.EscalationMinutes < 0)
            throw new DomainException("Os prazos e alertas do SLA não podem ser negativos.");
        if (!await db.TaskDepartments.AnyAsync(x => x.Id == command.DepartmentId && (!command.Active || x.Active), cancellationToken))
            throw new DomainException("Selecione um setor ativo e válido para o SLA.");
        if (command.TaskTypeId.HasValue && !await db.TaskTypes.AnyAsync(x => x.Id == command.TaskTypeId && (!command.Active || x.Active), cancellationToken)
            || command.PriorityId.HasValue && !await db.TaskPriorities.AnyAsync(x => x.Id == command.PriorityId && (!command.Active || x.Active), cancellationToken))
            throw new DomainException("O tipo ou a prioridade do SLA não está disponível.");
        if (await db.TaskStatuses.CountAsync(x => command.PauseStatusIds.Contains(x.Id), cancellationToken) != command.PauseStatusIds.Distinct().Count())
            throw new DomainException("Uma das etapas de pausa do SLA não existe.");
        if (!TimeOnly.TryParse(command.BusinessStart, out var start) || !TimeOnly.TryParse(command.BusinessEnd, out var end) || start >= end)
            throw new DomainException("Horário útil inválido.");
        var entity = command.Id.HasValue
            ? await db.TaskSlaPolicies.SingleOrDefaultAsync(x => x.Id == command.Id, cancellationToken) ?? throw new DomainException("Política de SLA não encontrada.", 404)
            : new TaskSlaPolicy { Name = command.Name.Trim() };
        entity.Name = command.Name.Trim(); entity.DepartmentId = command.DepartmentId;
        entity.TaskTypeId = command.TaskTypeId; entity.PriorityId = command.PriorityId;
        entity.FirstResponseMinutes = command.FirstResponseMinutes; entity.ServiceStartMinutes = command.ServiceStartMinutes;
        entity.CompletionMinutes = command.CompletionMinutes;
        entity.BusinessDaysJson = JsonSerializer.Serialize(command.BusinessDays.Distinct().Order(), JsonOptions);
        entity.BusinessStart = start; entity.BusinessEnd = end; entity.AlertBeforeMinutes = command.AlertBeforeMinutes;
        entity.EscalationMinutes = command.EscalationMinutes; entity.RecalculateOnTransfer = command.RecalculateOnTransfer;
        entity.Active = command.Active; entity.UpdatedAt = DateTimeOffset.UtcNow;
        if (!command.Id.HasValue) db.TaskSlaPolicies.Add(entity);
        var pauses = await db.TaskSlaPauseStatuses.Where(x => x.SlaPolicyId == entity.Id).ToListAsync(cancellationToken);
        db.TaskSlaPauseStatuses.RemoveRange(pauses);
        foreach (var statusId in command.PauseStatusIds.Distinct())
            db.TaskSlaPauseStatuses.Add(new() { SlaPolicyId = entity.Id, StatusId = statusId });
        if (command.Id.HasValue)
        {
            var user = await GetActorUserAsync(actor, cancellationToken);
            var linkedTasks = await db.CorporateTasks.Where(task => task.SlaPolicyId == entity.Id).ToArrayAsync(cancellationToken);
            foreach (var task in linkedTasks)
            {
                var firstResponseDueAt = AddBusinessMinutes(task.CreatedAt, entity.FirstResponseMinutes, entity);
                var serviceStartDueAt = AddBusinessMinutes(task.CreatedAt, entity.ServiceStartMinutes, entity);
                var slaDueAt = AddBusinessMinutes(task.CreatedAt, entity.CompletionMinutes, entity);
                if (task.FirstResponseDueAt == firstResponseDueAt && task.ServiceStartDueAt == serviceStartDueAt && task.SlaDueAt == slaDueAt) continue;
                var previous = new { task.SlaPolicyId, task.FirstResponseDueAt, task.ServiceStartDueAt, task.SlaDueAt };
                task.FirstResponseDueAt = firstResponseDueAt;
                task.ServiceStartDueAt = serviceStartDueAt;
                task.SlaDueAt = slaDueAt;
                task.UpdatedAt = entity.UpdatedAt;
                task.Version++;
                AddHistory(task.Id, user.Id, "sla_recalculated", "Prazo recalculado desde a criação após atualizar os dias do SLA", previous,
                    new { task.SlaPolicyId, task.FirstResponseDueAt, task.ServiceStartDueAt, task.SlaDueAt });
            }
        }
        await db.SaveChangesAsync(cancellationToken);
        return entity.Id;
    }

    public async Task<Guid> SaveTypeAsync(SaveTaskTypeCommand command, ActorContext actor, CancellationToken cancellationToken = default)
    {
        RequireCatalogManagement(actor);
        if (string.IsNullOrWhiteSpace(command.Name) || command.DepartmentIds.Count == 0)
            throw new DomainException("Informe o nome e ao menos um setor para o tipo.");
        if (!command.AllowedStatusIds.Contains(command.InitialStatusId))
            throw new DomainException("O status inicial deve pertencer aos status permitidos.");
        if (await db.TaskDepartments.CountAsync(x => command.DepartmentIds.Contains(x.Id) && (!command.Active || x.Active), cancellationToken) != command.DepartmentIds.Distinct().Count())
            throw new DomainException("Selecione setores ativos e válidos para o tipo.");
        var allowedStatuses = await db.TaskStatuses.Where(x => command.AllowedStatusIds.Contains(x.Id) && (!command.Active || x.Active)).ToListAsync(cancellationToken);
        if (allowedStatuses.Count != command.AllowedStatusIds.Distinct().Count())
            throw new DomainException("Uma das etapas selecionadas não está disponível.");
        if (command.Active && !allowedStatuses.Any(x => x.Id == command.InitialStatusId && x.AcceptsNewTasks && !x.IsFinal))
            throw new DomainException("A etapa inicial deve estar ativa, receber novas tarefas e não ser final.");
        var initial = allowedStatuses.FirstOrDefault(status => status.Id == command.InitialStatusId);
        if (command.Active && initial?.DepartmentId is Guid initialDepartment && command.DepartmentIds.Any(id => id != initialDepartment))
            throw new DomainException("Para um tipo disponível em vários setores, selecione uma etapa inicial de todos os setores.");
        if (allowedStatuses.Any(x => x.DepartmentId.HasValue && !command.DepartmentIds.Contains(x.DepartmentId.Value)))
            throw new DomainException("As etapas devem pertencer aos setores selecionados ou a todos os setores.");
        if (command.DefaultPriorityId.HasValue && !await db.TaskPriorities.AnyAsync(x => x.Id == command.DefaultPriorityId && (!command.Active || x.Active), cancellationToken)
            || command.DefaultSlaPolicyId.HasValue && !await db.TaskSlaPolicies.AnyAsync(x => x.Id == command.DefaultSlaPolicyId && (!command.Active || x.Active), cancellationToken))
            throw new DomainException("A prioridade ou o SLA padrão não está disponível.");
        var entity = command.Id.HasValue
            ? await db.TaskTypes.SingleOrDefaultAsync(x => x.Id == command.Id, cancellationToken) ?? throw new DomainException("Tipo de tarefa não encontrado.", 404)
            : new TaskType { Name = command.Name.Trim(), InitialStatusId = command.InitialStatusId };
        entity.Name = command.Name.Trim(); entity.Description = command.Description?.Trim() ?? "";
        entity.DefaultPriorityId = command.DefaultPriorityId; entity.DefaultSlaPolicyId = command.DefaultSlaPolicyId;
        entity.InitialStatusId = command.InitialStatusId; entity.Active = command.Active; entity.UpdatedAt = DateTimeOffset.UtcNow;
        if (!command.Id.HasValue) db.TaskTypes.Add(entity);
        db.TaskTypeDepartments.RemoveRange(await db.TaskTypeDepartments.Where(x => x.TaskTypeId == entity.Id).ToListAsync(cancellationToken));
        db.TaskTypeStatuses.RemoveRange(await db.TaskTypeStatuses.Where(x => x.TaskTypeId == entity.Id).ToListAsync(cancellationToken));
        foreach (var departmentId in command.DepartmentIds.Distinct())
            db.TaskTypeDepartments.Add(new() { TaskTypeId = entity.Id, DepartmentId = departmentId });
        foreach (var statusId in command.AllowedStatusIds.Distinct())
            db.TaskTypeStatuses.Add(new() { TaskTypeId = entity.Id, StatusId = statusId });
        await db.SaveChangesAsync(cancellationToken);
        return entity.Id;
    }

    public async Task SaveCollaboratorAsync(SaveTaskCollaboratorCommand command, ActorContext actor, CancellationToken cancellationToken = default)
    {
        RequireCatalogManagement(actor);
        var user = await db.Users.SingleOrDefaultAsync(x => x.Id == command.UserId, cancellationToken)
            ?? throw new DomainException("Colaborador não encontrado.", 404);
        if (!command.Active && string.Equals(user.Email, actor.Email, StringComparison.OrdinalIgnoreCase))
            throw new DomainException("Você não pode bloquear o próprio acesso.", 409);
        await ValidateCollaboratorDepartmentsAsync(
            command.DepartmentIds, command.CoordinatorDepartmentIds, cancellationToken);
        user.Phone = command.Phone?.Trim() ?? ""; user.JobTitle = command.JobTitle?.Trim() ?? "";
        user.Active = command.Active; user.UpdatedAt = DateTimeOffset.UtcNow;
        var existing = await db.UserDepartments.Where(x => x.UserId == user.Id).ToListAsync(cancellationToken);
        db.UserDepartments.RemoveRange(existing);
        foreach (var departmentId in command.DepartmentIds.Distinct())
            db.UserDepartments.Add(new()
            {
                UserId = user.Id,
                DepartmentId = departmentId,
                IsCoordinator = command.CoordinatorDepartmentIds.Contains(departmentId),
                IsPrimary = departmentId == command.DepartmentIds.FirstOrDefault(),
            });
        await db.SaveChangesAsync(cancellationToken);
        if (sessionCache is not null) await sessionCache.RemoveUserAsync(user.Id);
    }

    public async Task DeleteCatalogEntryAsync(string catalog, Guid id, ActorContext actor, CancellationToken cancellationToken = default)
    {
        RequireCatalogManagement(actor);
        var normalized = catalog?.Trim().ToLowerInvariant() ?? "";
        switch (normalized)
        {
            case "departments":
                var department = await db.TaskDepartments.SingleOrDefaultAsync(entry => entry.Id == id, cancellationToken)
                    ?? throw new DomainException("Setor não encontrado.", 404);
                department.Active = false;
                department.UpdatedAt = DateTimeOffset.UtcNow;
                break;
            case "priorities":
                var priority = await db.TaskPriorities.SingleOrDefaultAsync(entry => entry.Id == id, cancellationToken)
                    ?? throw new DomainException("Prioridade não encontrada.", 404);
                priority.Active = false;
                priority.UpdatedAt = DateTimeOffset.UtcNow;
                break;
            case "statuses":
                await RequireAvailableInitialStatusAsync(id, cancellationToken);
                var status = await db.TaskStatuses.SingleOrDefaultAsync(entry => entry.Id == id, cancellationToken)
                    ?? throw new DomainException("Status não encontrado.", 404);
                status.Active = false;
                status.UpdatedAt = DateTimeOffset.UtcNow;
                break;
            case "sla":
                var sla = await db.TaskSlaPolicies.SingleOrDefaultAsync(entry => entry.Id == id, cancellationToken)
                    ?? throw new DomainException("Política de SLA não encontrada.", 404);
                sla.Active = false;
                sla.UpdatedAt = DateTimeOffset.UtcNow;
                break;
            case "types":
                var type = await db.TaskTypes.SingleOrDefaultAsync(entry => entry.Id == id, cancellationToken)
                    ?? throw new DomainException("Tipo de tarefa não encontrado.", 404);
                type.Active = false;
                type.UpdatedAt = DateTimeOffset.UtcNow;
                break;
            case "people":
                var user = await db.Users.SingleOrDefaultAsync(entry => entry.Id == id, cancellationToken)
                    ?? throw new DomainException("Colaborador não encontrado.", 404);
                if (string.Equals(user.Email, actor.Email, StringComparison.OrdinalIgnoreCase))
                    throw new DomainException("Você não pode excluir o próprio acesso.", 409);
                user.Active = false;
                user.UpdatedAt = DateTimeOffset.UtcNow;
                break;
            default:
                throw new DomainException("Cadastro não suportado.");
        }
        await db.SaveChangesAsync(cancellationToken);
        if (normalized == "people" && sessionCache is not null) await sessionCache.RemoveUserAsync(id);
    }

    public async Task<Guid> CreateCollaboratorAsync(
        CreateTaskCollaboratorCommand command,
        ActorContext actor,
        CancellationToken cancellationToken = default)
    {
        RequireCatalogManagement(actor);
        var name = command.DisplayName?.Trim() ?? "";
        var email = command.Email?.Trim().ToLowerInvariant() ?? "";
        if (name.Length < 2)
            throw new DomainException("Informe o nome completo do colaborador.");
        if (email.Length < 5 || !email.Contains('@'))
            throw new DomainException("Informe um e-mail válido para o colaborador.");
        if (await db.Users.AnyAsync(x => x.Email == email, cancellationToken))
            throw new DomainException("Já existe um colaborador cadastrado com este e-mail.", 409);

        await ValidateCollaboratorDepartmentsAsync(
            command.DepartmentIds, command.CoordinatorDepartmentIds, cancellationToken);
        var departmentIds = command.DepartmentIds.Distinct().ToArray();
        var primaryDepartment = departmentIds.Length == 0
            ? "Sem setor"
            : await db.TaskDepartments
                .Where(x => x.Id == departmentIds[0])
                .Select(x => x.Name)
                .SingleAsync(cancellationToken);
        var user = new AppUser
        {
            DisplayName = name,
            Email = email,
            Phone = command.Phone?.Trim() ?? "",
            JobTitle = command.JobTitle?.Trim() ?? "",
            Department = primaryDepartment,
            Active = command.Active,
            CreatedBy = actor.Email,
        };
        db.Users.Add(user);
        foreach (var departmentId in departmentIds)
            db.UserDepartments.Add(new()
            {
                UserId = user.Id,
                DepartmentId = departmentId,
                IsCoordinator = command.CoordinatorDepartmentIds.Contains(departmentId),
                IsPrimary = departmentId == departmentIds[0],
            });
        await db.SaveChangesAsync(cancellationToken);
        return user.Id;
    }

    private async Task ValidateCollaboratorDepartmentsAsync(
        IReadOnlyCollection<Guid> departmentIds,
        IReadOnlyCollection<Guid> coordinatorDepartmentIds,
        CancellationToken cancellationToken)
    {
        var selected = departmentIds.Distinct().ToHashSet();
        if (coordinatorDepartmentIds.Any(id => !selected.Contains(id)))
            throw new DomainException("Um colaborador só pode coordenar setores aos quais pertence.");
        var requested = selected.Union(coordinatorDepartmentIds).ToArray();
        var existingCount = await db.TaskDepartments.CountAsync(
            department => requested.Contains(department.Id), cancellationToken);
        if (existingCount != requested.Length)
            throw new DomainException("Um ou mais setores selecionados não existem.");
    }

    public async Task<Guid> UploadAttachmentAsync(
        UploadTaskAttachmentCommand command,
        ActorContext actor,
        CancellationToken cancellationToken = default)
    {
        var user = await GetActorUserAsync(actor, cancellationToken);
        var task = await LoadVisibleTaskAsync(command.TaskId, user, actor, cancellationToken);
        // Anexos de um comentário do próprio usuário dispensam a participação na tarefa.
        var ownCommentAttachment = command.CommentId.HasValue && await db.TaskComments.AnyAsync(
            x => x.Id == command.CommentId && x.TaskId == task.Id && x.AuthorUserId == user.Id, cancellationToken);
        if (!ownCommentAttachment) await RequireTaskInteractionAsync(task, user, actor, cancellationToken);
        if (!actor.HasPermission("tasks", "edit") && !(actor.HasPermission("tasks", "create") && task.CreatorUserId == user.Id))
            actor.RequirePermission("tasks", "edit");
        if (command.CommentId.HasValue && !await db.TaskComments.AnyAsync(
            x => x.Id == command.CommentId && x.TaskId == task.Id, cancellationToken))
            throw new DomainException("O comentário informado não pertence a esta tarefa.");
        var pendingComment = command.CommentId.HasValue
            ? await db.TaskComments.SingleAsync(x => x.Id == command.CommentId.Value, cancellationToken) : null;
        if (pendingComment?.PendingAttachmentCount > 0 && pendingComment.AuthorUserId != user.Id)
            throw new DomainException("Somente o autor pode enviar os anexos do comentário pendente.", 403);
        var fileName = Path.GetFileName(command.FileName?.Trim() ?? "");
        if (string.IsNullOrWhiteSpace(fileName))
            throw new DomainException("O arquivo precisa possuir um nome válido.");
        if (command.SizeBytes <= 0)
            throw new DomainException("O arquivo está vazio.");
        if (command.SizeBytes > MaximumAttachmentSizeBytes)
            throw new DomainException("O arquivo excedeu o tamanho informado.");
        var attachment = new TaskAttachment
        {
            TaskId = task.Id,
            CommentId = command.CommentId,
            UploadedByUserId = user.Id,
            FileName = fileName,
            ContentType = string.IsNullOrWhiteSpace(command.ContentType)
                ? "application/octet-stream"
                : command.ContentType.Trim().ToLowerInvariant(),
            SizeBytes = command.SizeBytes,
            StorageKey = $"tasks/{task.Id:N}/{Guid.NewGuid():N}/{Uri.EscapeDataString(fileName)}",
        };
        await using var buffered = await AttachmentSpool.ReadAsync(command.Content, command.SizeBytes, cancellationToken);
        var storedInS3 = false;
        if (fileStorage is not null)
        {
            try
            {
                buffered.Position = 0;
                await fileStorage.StoreAsync(attachment.StorageKey, buffered, attachment.ContentType, attachment.SizeBytes, cancellationToken);
                storedInS3 = true;
            }
            catch (DomainException exception) when (exception.StatusCode == 503 && !cancellationToken.IsCancellationRequested)
            {
                logger?.LogWarning(exception, "S3 unavailable for task attachment {AttachmentId}; storing its content in the database.", attachment.Id);
            }
        }
        try
        {
            db.TaskAttachments.Add(attachment);
            if (!storedInS3)
            {
                if (command.SizeBytes <= AttachmentSpool.DatabaseFallbackBytes) db.TaskAttachmentContents.Add(new TaskAttachmentContent { AttachmentId = attachment.Id, Content = await AttachmentSpool.BytesAsync(buffered, cancellationToken) });
                else attachment.StorageKey = await AttachmentSpool.PersistAsync(buffered, cancellationToken);
            }
            if (pendingComment is null || pendingComment.PendingAttachmentCount == 0)
            AddHistory(task.Id, user.Id, "attachment_added", $"Anexo incluído: {fileName}",
                null, new { attachment.Id, attachment.FileName, attachment.SizeBytes });
            await db.SaveChangesAsync(cancellationToken);
            return attachment.Id;
        }
        catch
        {
            if (AttachmentSpool.Resolve(attachment.StorageKey) is not null) AttachmentSpool.Delete(attachment.StorageKey);
            if (storedInS3)
            {
                try { await fileStorage!.DeleteAsync(attachment.StorageKey, cancellationToken); }
                catch (Exception exception) { logger?.LogWarning(exception, "Could not remove uncommitted task attachment {AttachmentId} from S3.", attachment.Id); }
            }
            throw;
        }
    }

    public async Task<TaskAttachmentDownloadDto> GetAttachmentDownloadAsync(
        Guid attachmentId,
        ActorContext actor,
        CancellationToken cancellationToken = default)
    {
        var user = await GetActorUserAsync(actor, cancellationToken);
        var attachment = await db.TaskAttachments.AsNoTracking()
            .SingleOrDefaultAsync(x => x.Id == attachmentId, cancellationToken)
            ?? throw new DomainException("Anexo não encontrado.", 404);
        await LoadVisibleTaskAsync(attachment.TaskId, user, actor, cancellationToken);
        if (AttachmentSpool.Resolve(attachment.StorageKey) is { } path) return new TaskAttachmentDownloadDto("") { FilePath = path, ContentType = attachment.ContentType, FileName = attachment.FileName };
        var content = await db.TaskAttachmentContents.AsNoTracking().Where(x => x.AttachmentId == attachmentId)
            .Select(x => x.Content).SingleOrDefaultAsync(cancellationToken);
        if (content is not null)
            return new TaskAttachmentDownloadDto("") { Content = content, ContentType = attachment.ContentType, FileName = attachment.FileName };
        var internalPath = attachment.StorageKey.Split('/');
        if (internalPath.Length == 5 && internalPath[0] == "" && internalPath[1] == "api" && internalPath[2] == "service-request-files"
            && Guid.TryParse(internalPath[3], out _) && Guid.TryParse(internalPath[4], out _))
            return new TaskAttachmentDownloadDto(attachment.StorageKey);
        if (Uri.TryCreate(attachment.StorageKey, UriKind.Absolute, out var external)
            && (external.Scheme == Uri.UriSchemeHttp || external.Scheme == Uri.UriSchemeHttps))
            return new TaskAttachmentDownloadDto(external.ToString());
        if (fileStorage is null)
            throw new DomainException("O armazenamento de anexos não está configurado.", 503);
        return new TaskAttachmentDownloadDto(fileStorage.CreateDownloadUrl(
            attachment.StorageKey, attachment.FileName, attachment.ContentType));
    }

    public async Task DeleteAttachmentAsync(
        Guid attachmentId,
        ActorContext actor,
        CancellationToken cancellationToken = default)
    {
        actor.RequirePermission("tasks", "edit");
        var user = await GetActorUserAsync(actor, cancellationToken);
        var attachment = await db.TaskAttachments.SingleOrDefaultAsync(x => x.Id == attachmentId, cancellationToken)
            ?? throw new DomainException("Anexo não encontrado.", 404);
        var task = await LoadVisibleTaskAsync(attachment.TaskId, user, actor, cancellationToken);
        var ownCommentAttachment = attachment.CommentId.HasValue && await db.TaskComments.AnyAsync(
            x => x.Id == attachment.CommentId && x.AuthorUserId == user.Id, cancellationToken);
        if (!ownCommentAttachment) await RequireTaskInteractionAsync(task, user, actor, cancellationToken);
        var storageKey = attachment.StorageKey;
        var fileName = attachment.FileName;
        var databaseContent = await db.TaskAttachmentContents.SingleOrDefaultAsync(x => x.AttachmentId == attachmentId, cancellationToken);
        if (databaseContent is not null) db.TaskAttachmentContents.Remove(databaseContent);
        db.TaskAttachments.Remove(attachment);
        AddHistory(task.Id, user.Id, "attachment_removed", $"Anexo removido: {fileName}", null, new { attachmentId, fileName });
        await db.SaveChangesAsync(cancellationToken);
        if (AttachmentSpool.Resolve(storageKey) is not null) { AttachmentSpool.Delete(storageKey); return; }
        if (databaseContent is null && fileStorage is not null && !Uri.TryCreate(storageKey, UriKind.Absolute, out _))
        {
            try { await fileStorage.DeleteAsync(storageKey, cancellationToken); }
            catch { /* The database record is already removed; orphan cleanup can be retried by storage maintenance. */ }
        }
    }

    public async Task MarkNotificationReadAsync(Guid notificationId, ActorContext actor, CancellationToken cancellationToken = default)
    {
        var user = await GetActorUserAsync(actor, cancellationToken);
        var notification = await db.TaskNotifications.SingleOrDefaultAsync(
            x => x.Id == notificationId && x.RecipientUserId == user.Id, cancellationToken)
            ?? throw new DomainException("Notificação não encontrada.", 404);
        notification.Read = true; notification.ReadAt = DateTimeOffset.UtcNow;
        await db.SaveChangesAsync(cancellationToken);
    }

    private async Task<AppUser> GetActorUserAsync(ActorContext actor, CancellationToken cancellationToken) =>
        await db.Users.SingleOrDefaultAsync(x => x.Email == actor.Email && x.Active, cancellationToken)
        ?? throw new DomainException("Usuário inativo ou não cadastrado.", 403);

    private async Task ValidateDepartmentAccessAsync(Guid userId, Guid departmentId, ActorContext actor, CancellationToken cancellationToken)
    {
        if (actor.HasPermission("tasks", "manage") || actor.HasCapability("tasks", "viewOtherDepartments")) return;
        if (!await db.UserDepartments.AnyAsync(x => x.UserId == userId && x.DepartmentId == departmentId, cancellationToken))
            throw new DomainException("Você não possui acesso ao setor selecionado.", 403);
    }

    private async Task ValidateAssigneeAsync(Guid userId, CancellationToken cancellationToken)
    {
        if (!await db.Users.AnyAsync(x => x.Id == userId && x.Active && x.BlockedAt == null, cancellationToken))
            throw new DomainException("Somente colaboradores ativos podem receber tarefas.");
    }

    private async Task EnsureSlaNotificationsAsync(Guid actorUserId, CancellationToken cancellationToken)
    {
        var now = DateTimeOffset.UtcNow;
        var candidates = await db.CorporateTasks
            .Where(x => !x.CompletedAt.HasValue && x.SlaDueAt.HasValue && !x.SlaPausedAt.HasValue)
            .ToListAsync(cancellationToken);
        if (candidates.Count == 0) return;
        var policies = await db.TaskSlaPolicies.AsNoTracking().ToDictionaryAsync(x => x.Id, cancellationToken);
        var existing = await db.TaskNotifications
            .Where(x => candidates.Select(task => task.Id).Contains(x.TaskId)
                && (x.EventType == "sla_near_due" || x.EventType == "sla_overdue"))
            .Select(x => new { x.TaskId, x.RecipientUserId, x.EventType })
            .ToListAsync(cancellationToken);
        foreach (var task in candidates)
        {
            var alertMinutes = task.SlaPolicyId.HasValue && policies.TryGetValue(task.SlaPolicyId.Value, out var policy)
                ? policy.AlertBeforeMinutes : 120;
            var eventType = task.SlaDueAt <= now ? "sla_overdue"
                : task.SlaDueAt <= now.AddMinutes(alertMinutes) ? "sla_near_due" : null;
            if (eventType is null) continue;
            var recipients = new[] { task.CreatorUserId, task.AssigneeUserId }.Where(x => x.HasValue)
                .Select(x => x!.Value).Distinct();
            foreach (var recipient in recipients)
            {
                if (existing.Any(x => x.TaskId == task.Id && x.RecipientUserId == recipient && x.EventType == eventType))
                    continue;
                AddNotification(task.Id, recipient, actorUserId, eventType,
                    eventType == "sla_overdue"
                        ? $"O SLA da tarefa #{task.Number} venceu."
                        : $"O SLA da tarefa #{task.Number} está próximo do vencimento.");
            }
        }
        if (db.ChangeTracker.HasChanges())
            await db.SaveChangesAsync(cancellationToken);
    }

    private async Task<CorporateTask> LoadEditableTaskAsync(
        Guid taskId, long version, AppUser user, ActorContext actor, CancellationToken cancellationToken)
    {
        actor.RequirePermission("tasks", "edit");
        var task = await LoadVisibleTaskAsync(taskId, user, actor, cancellationToken);
        await RequireTaskInteractionAsync(task, user, actor, cancellationToken);
        if (task.Version != version) throw new DomainException("A tarefa foi alterada por outro usuário.", 409);
        return task;
    }

    private async Task RequireTaskInteractionAsync(CorporateTask task, AppUser user, ActorContext actor, CancellationToken ct)
    {
        if (actor.HasPermission("tasks", "manage") || task.CreatorUserId == user.Id || task.AssigneeUserId == user.Id) return;
        if (await db.TaskDepartments.AnyAsync(department => department.Id == task.CurrentDepartmentId && department.ApproverUserId == user.Id, ct)) return;
        if (await db.TaskParticipants.AnyAsync(link => link.TaskId == task.Id && link.UserId == user.Id, ct)) return;
        if (await db.UserDepartments.AnyAsync(link => link.UserId == user.Id &&
            (link.IsCoordinator && (link.DepartmentId == task.CurrentDepartmentId || link.DepartmentId == task.SourceDepartmentId)
                || !task.AssigneeUserId.HasValue && link.DepartmentId == task.CurrentDepartmentId), ct)) return;
        throw new DomainException("Você possui somente acesso de leitura a esta tarefa.", 403);
    }

    private static void RequireCreatorOrAssignee(CorporateTask task, AppUser user)
    {
        if (task.CreatorUserId != user.Id && task.AssigneeUserId != user.Id)
            throw new DomainException("Somente o criador ou o responsável pode editar ou excluir esta tarefa.", 403);
    }

    private async Task<Guid[]> DevelopmentParentIdsAsync(AppUser user, ActorContext actor, CancellationToken ct)
    {
        if (!actor.HasPermission("ti", "view")) return [];
        var rows = await db.WorkItems.AsNoTracking().Where(item => item.Module == "ti" && item.Description.Contains("developmentTask")).Select(item => item.Description).ToArrayAsync(ct);
        var ids = new HashSet<Guid>();
        foreach (var row in rows)
        {
            try
            {
                using var document = JsonDocument.Parse(row); var root = document.RootElement;
                var executor = root.TryGetProperty("executor", out var value) ? value.GetString() : null;
                if (new[] { user.DisplayName, user.Email, user.Id.ToString() }.Any(identity => string.Equals(identity, executor, StringComparison.OrdinalIgnoreCase))
                    && root.TryGetProperty("sourceTaskId", out var parent) && Guid.TryParse(parent.GetString(), out var id)) ids.Add(id);
            }
            catch (JsonException) { }
        }
        return ids.ToArray();
    }

    private async Task<CorporateTask> LoadVisibleTaskAsync(
        Guid taskId, AppUser user, ActorContext actor, CancellationToken cancellationToken)
    {
        if ((await DevelopmentParentIdsAsync(user, actor, cancellationToken)).Contains(taskId))
            return await db.CorporateTasks.SingleOrDefaultAsync(task => task.Id == taskId, cancellationToken) ?? throw new DomainException("Tarefa não encontrada.", 404);
        if (actor.HasPermission("ti", "view"))
        {
            var developmentTask = await db.CorporateTasks.SingleOrDefaultAsync(task => task.Id == taskId
                && task.DevelopmentStage != "", cancellationToken);
            if (developmentTask is not null) return developmentTask;
        }
        actor.RequirePermission("tasks", "view");
        var task = await db.CorporateTasks.SingleOrDefaultAsync(x => x.Id == taskId, cancellationToken)
            ?? throw new DomainException("Tarefa não encontrada.", 404);
        if (actor.HasPermission("tasks", "manage")) return task;
        if (await db.TaskDepartments.AnyAsync(department => department.Id == task.CurrentDepartmentId && department.ApproverUserId == user.Id, cancellationToken)) return task;
        if (task.CreatorUserId == user.Id || task.AssigneeUserId == user.Id) return task;
        if (task.CompletedAt.HasValue && !task.Cancelled && await db.TaskComments.AnyAsync(comment => comment.TaskId == task.Id && comment.AuthorUserId == user.Id, cancellationToken)) return task;
        if (await db.UserDepartments.AnyAsync(x => x.UserId == user.Id
            && x.DepartmentId == task.CurrentDepartmentId, cancellationToken)) return task;
        if (await db.TaskParticipants.AnyAsync(x => x.TaskId == task.Id && x.UserId == user.Id, cancellationToken))
            return task;
        if (await db.UserDepartments.AnyAsync(x => x.UserId == user.Id
            && (x.DepartmentId == task.CurrentDepartmentId || x.DepartmentId == task.SourceDepartmentId) && x.IsCoordinator, cancellationToken))
            return task;
        if (await db.TaskParticipants.AnyAsync(x => x.TaskId == task.Id, cancellationToken))
            throw new DomainException("Esta tarefa possui acesso restrito aos participantes selecionados.", 403);
        if (actor.HasCapability("tasks", "viewOtherDepartments")) return task;
        if (actor.HasCapability("tasks", "viewOthers")
            && await db.UserDepartments.AnyAsync(x => x.UserId == user.Id && x.DepartmentId == task.CurrentDepartmentId, cancellationToken))
            return task;
        throw new DomainException("Você não possui acesso a esta tarefa.", 403);
    }

    private async Task<TaskSlaPolicy?> ResolveSlaAsync(
        Guid? explicitId, Guid taskTypeId, Guid priorityId, Guid departmentId, CancellationToken cancellationToken)
    {
        if (explicitId.HasValue)
            return await db.TaskSlaPolicies.SingleOrDefaultAsync(x => x.Id == explicitId && x.Active, cancellationToken)
                ?? throw new DomainException("SLA inválido ou inativo.");
        return await db.TaskSlaPolicies.Where(x => x.Active && x.DepartmentId == departmentId
                && (x.TaskTypeId == null || x.TaskTypeId == taskTypeId)
                && (x.PriorityId == null || x.PriorityId == priorityId))
            .OrderByDescending(x => x.TaskTypeId != null).ThenByDescending(x => x.PriorityId != null)
            .FirstOrDefaultAsync(cancellationToken);
    }

    private async Task UpdatePauseStateAsync(CorporateTask task, Guid statusId, CancellationToken cancellationToken)
    {
        if (!task.SlaPolicyId.HasValue) return;
        var pauses = await db.TaskSlaPauseStatuses.AnyAsync(
            x => x.SlaPolicyId == task.SlaPolicyId && x.StatusId == statusId, cancellationToken);
        if (pauses && !task.SlaPausedAt.HasValue)
            task.SlaPausedAt = DateTimeOffset.UtcNow;
        else if (!pauses && task.SlaPausedAt.HasValue)
        {
            var pauseMinutes = (int)Math.Max(0, (DateTimeOffset.UtcNow - task.SlaPausedAt.Value).TotalMinutes);
            task.AccumulatedPauseMinutes += pauseMinutes;
            task.SlaDueAt = task.SlaDueAt?.AddMinutes(pauseMinutes);
            task.SlaPausedAt = null;
        }
    }

    private async Task NotifyInterestedAsync(
        CorporateTask task,
        Guid actorUserId,
        string eventType,
        string message,
        CancellationToken cancellationToken,
        IEnumerable<Guid>? participantOverride = null,
        IEnumerable<Guid>? excludedRecipientIds = null)
    {
        var participantIds = participantOverride?.Distinct().ToArray()
            ?? await db.TaskParticipants.AsNoTracking()
                .Where(entry => entry.TaskId == task.Id)
                .Select(entry => entry.UserId)
                .Distinct()
                .ToArrayAsync(cancellationToken);
        var excluded = (excludedRecipientIds ?? []).ToHashSet();
        var recipients = new[] { task.CreatorUserId, task.AssigneeUserId }
            .Where(id => id.HasValue)
            .Select(id => id!.Value)
            .Concat(participantIds)
            .Where(id => id != actorUserId && !excluded.Contains(id))
            .Distinct();
        foreach (var recipient in recipients)
            AddNotification(task.Id, recipient, actorUserId, eventType, message);
    }

    private async Task NotifyDepartmentQueueAsync(CorporateTask task, Guid actorId, string type, string message, CancellationToken ct)
    {
        var recipients = await db.UserDepartments.AsNoTracking()
            .Where(link => link.DepartmentId == task.CurrentDepartmentId
                && db.Users.Any(user => user.Id == link.UserId && user.Active && user.BlockedAt == null))
            .Select(link => link.UserId).Distinct().ToArrayAsync(ct);
        foreach (var recipient in recipients) AddNotification(task.Id, recipient, actorId, type, message);
    }

    private async Task NotifyCompletedAsync(CorporateTask task, Guid actorId, CancellationToken ct)
    {
        var coordinators = db.UserDepartments.Where(link => link.IsCoordinator
            && (link.DepartmentId == task.CurrentDepartmentId || link.DepartmentId == task.SourceDepartmentId)).Select(link => link.UserId);
        var commenters = db.TaskComments.Where(comment => comment.TaskId == task.Id).Select(comment => comment.AuthorUserId);
        var stakeholderIds = (await coordinators.Concat(commenters).Distinct().ToArrayAsync(ct))
            .Concat(await WorkflowStakeholderIdsAsync(task, ct)).Distinct().ToArray();
        var recipients = await db.Users.Where(user => stakeholderIds.Contains(user.Id) && user.Active && user.BlockedAt == null).Select(user => user.Id).ToArrayAsync(ct);
        foreach (var recipient in recipients)
            AddNotification(task.Id, recipient, actorId, "task_completed", $"A tarefa {task.Protocol} foi concluída: {task.Title}.");
        if (task.ClientNotificationState is not ("Cliente Informado" or "Sem Necessidade"))
        {
            task.ClientNotificationState = "Avisar Cliente";
            task.ClientNotificationRequestedAt ??= DateTimeOffset.UtcNow;
            task.ClientNotifiedAt = null;
            task.ClientNotifiedByUserId = null;
            var message = $"A tarefa {task.Protocol} foi concluída e aprovada. Informe a solução ao cliente.";
            db.TaskClientCommunications.Add(new()
            {
                TaskId = task.Id, ActorUserId = actorId, Action = "requestContact", Channel = "Interno",
                Message = message, Result = "Aviso enviado ao criador, responsável, coordenadores e aprovador",
            });
            AddHistory(task.Id, actorId, "client_communication", "Aviso ao cliente: Avisar Cliente", null,
                new { Action = "requestContact", State = task.ClientNotificationState });
            await PublishClientContactRequestAsync(task, actorId, message, ct);
        }
    }

    /// <summary>
    /// Quem deixa de ser o responsável continua na tarefa como colaborador (participante),
    /// para não perder o acesso a ela.
    /// </summary>
    private async Task KeepPreviousAssigneeAsParticipantAsync(
        CorporateTask task, Guid? previousAssigneeId, Guid? newAssigneeId, Guid actorId, CancellationToken cancellationToken)
    {
        if (!previousAssigneeId.HasValue || previousAssigneeId == newAssigneeId) return;
        var previousId = previousAssigneeId.Value;
        if (db.TaskParticipants.Local.Any(x => x.TaskId == task.Id && x.UserId == previousId)
            || await db.TaskParticipants.AnyAsync(x => x.TaskId == task.Id && x.UserId == previousId, cancellationToken)) return;
        db.TaskParticipants.Add(new TaskParticipant { TaskId = task.Id, UserId = previousId });
        AddHistory(task.Id, actorId, "participant_added", "Responsável anterior mantido como colaborador da tarefa", null, new { UserId = previousId });
    }

    private void AddNotification(Guid taskId, Guid recipientId, Guid actorId, string type, string message)
    {
        if (recipientId == actorId && type is not ("client_contact_requested" or "task_completed" or "priority_requested")
            || type is not ("assigned" or "transferred" or "comment_added" or "client_contact_requested" or "approval_requested" or "task_completed" or "priority_requested" or "development_ready")) return;
        db.TaskNotifications.Add(new()
        {
            TaskId = taskId,
            RecipientUserId = recipientId,
            ActorUserId = actorId,
            EventType = type,
            Message = message,
        });

    }

    private void AddHistory(Guid taskId, Guid actorId, string type, string summary,
        object? previous, object? current, string? justification = null) =>
        db.TaskHistory.Add(new()
        {
            TaskId = taskId,
            ActorUserId = actorId,
            EventType = type,
            Summary = summary,
            PreviousValueJson = JsonSerializer.Serialize(previous ?? new { }, JsonOptions),
            NewValueJson = JsonSerializer.Serialize(current ?? new { }, JsonOptions),
            Justification = justification?.Trim() ?? "",
        });

    private static void RequireCapabilityOrManage(ActorContext actor, string capability)
    {
        if (!actor.HasPermission("tasks", "manage"))
            actor.RequireCapability("tasks", capability);
    }

    private static void RequireCatalogManagement(ActorContext actor)
    {
        if (!actor.HasPermission("catalogs", "manage")
            && !actor.HasPermission("tasks", "manage"))
            actor.RequireCapability("tasks", "manageCatalogs");
    }

    private async Task RequireAvailableInitialStatusAsync(Guid statusId, CancellationToken cancellationToken)
    {
        if (await db.TaskTypes.AnyAsync(x => x.Active && x.InitialStatusId == statusId, cancellationToken))
            throw new DomainException("Esta é a etapa inicial de um tipo ativo. Altere a etapa inicial do tipo antes de bloquear ou impedir novas tarefas.", 409);
    }

    private static DateTimeOffset AddBusinessMinutes(DateTimeOffset start, int minutes, TaskSlaPolicy policy)
    {
        if (minutes <= 0) return start;
        var businessDays = Deserialize<int>(policy.BusinessDaysJson).ToHashSet();
        var cursor = start;
        var remaining = minutes;
        while (remaining > 0)
        {
            var day = (int)cursor.DayOfWeek;
            var date = DateOnly.FromDateTime(cursor.DateTime);
            var dayStart = new DateTimeOffset(date.ToDateTime(policy.BusinessStart), cursor.Offset);
            var dayEnd = new DateTimeOffset(date.ToDateTime(policy.BusinessEnd), cursor.Offset);
            if (!businessDays.Contains(day) || cursor >= dayEnd)
            {
                cursor = new DateTimeOffset(date.AddDays(1).ToDateTime(policy.BusinessStart), cursor.Offset);
                continue;
            }
            if (cursor < dayStart) cursor = dayStart;
            var available = (int)(dayEnd - cursor).TotalMinutes;
            var consume = Math.Min(available, remaining);
            cursor = cursor.AddMinutes(consume);
            remaining -= consume;
            if (remaining > 0)
                cursor = new DateTimeOffset(date.AddDays(1).ToDateTime(policy.BusinessStart), cursor.Offset);
        }
        return cursor;
    }

    private static IReadOnlyCollection<T> Deserialize<T>(string json) =>
        JsonSerializer.Deserialize<List<T>>(json, JsonOptions) ?? [];

    private static string SlaState(CorporateTask task)
    {
        if (task.CompletedAt.HasValue) return "Concluída";
        if (!task.SlaDueAt.HasValue) return "Sem SLA";
        if (task.SlaPausedAt.HasValue) return "Pausado";
        var remaining = task.SlaDueAt.Value - DateTimeOffset.UtcNow;
        if (remaining <= TimeSpan.Zero) return "Vencido";
        if (remaining <= TimeSpan.FromHours(2)) return "Próximo do vencimento";
        return "No prazo";
    }

    private static TaskDepartment Department(string name, string description) =>
        new() { Name = name, Description = description };
    private static TaskPriority Priority(string name, int order, string color, int? due) =>
        new() { Name = name, SeverityOrder = order, Color = color, DefaultDueMinutes = due };
    private static TaskStatusEntity Status(string name, int order, bool initial = false, bool final = false,
        bool pause = false, bool requiresJustification = false) =>
        new()
        {
            Name = name,
            DisplayOrder = order,
            KanbanColumn = name,
            IsInitial = initial,
            IsFinal = final,
            RequiresJustification = requiresJustification,
            AcceptsNewTasks = !final,
            ManualMovement = true,
        };
}
