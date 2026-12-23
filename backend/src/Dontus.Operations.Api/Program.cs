using System.Security.Claims;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.Encodings.Web;
using System.Text.RegularExpressions;
using System.Threading.RateLimiting;
using Dontus.Operations.Application;
using Dontus.Operations.Domain;
using Dontus.Operations.Infrastructure;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

var workspaceFileAudit = args.Contains("--workspace-files-audit");
// Manutenção: --extract-inline-files[=cs,hr,...] [--dry-run] move anexos em base64 dos comentários para o armazenamento.
var inlineFilesArgument = args.FirstOrDefault(argument => argument.StartsWith("--extract-inline-files", StringComparison.Ordinal));
var inlineFilesDryRun = args.Contains("--dry-run");
var builder = WebApplication.CreateBuilder(args.Where(argument => argument != "--workspace-files-audit" && argument != "--dry-run" && !argument.StartsWith("--extract-inline-files", StringComparison.Ordinal)).ToArray());
var serviceRequestTypes = new[] { "Dúvida sobre o sistema", "Tarefa", "Reclamação", "Sugestão", "Bug", "Cancelamento", "Nova contratação" };

builder.Services.AddProblemDetails();
builder.Services.AddOpenApi();
builder.Services.AddOperationsInfrastructure(builder.Configuration);
builder.Services
    .AddAuthentication("DontusLocal")
    .AddScheme<AuthenticationSchemeOptions, LocalAuthenticationHandler>("DontusLocal", _ => { });
builder.Services.AddAuthorization();
builder.WebHost.ConfigureKestrel(options => options.Limits.MaxRequestBodySize = null);
builder.Services.AddHealthChecks();
builder.Services.AddScoped<WorkspaceFileStorage>();
builder.Services.AddSingleton<ImageThumbnails>();
builder.Services.AddScoped<PublicRecruitmentService>();
builder.Services.AddScoped<RecordPages>();
builder.Services.AddScoped<OperationsService>();
builder.Services.AddScoped<CommercialFollowupService>();
builder.Services.AddScoped<TaskService>();
builder.Services.Configure<FormOptions>(options =>
{
    options.MultipartBodyLengthLimit = long.MaxValue;
});
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy("operations", context =>
        RateLimitPartition.GetFixedWindowLimiter(
            context.User.FindFirstValue(ClaimTypes.Email) ?? context.Connection.RemoteIpAddress?.ToString() ?? "anonymous",
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 180,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0,
            }));
    options.AddPolicy("password-recovery", context =>
        RateLimitPartition.GetFixedWindowLimiter(
            context.Connection.RemoteIpAddress?.ToString() ?? "anonymous",
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 5,
                Window = TimeSpan.FromMinutes(15),
                QueueLimit = 0,
            }));
    options.AddPolicy("public-service-requests", context =>
        RateLimitPartition.GetFixedWindowLimiter(
            context.Connection.RemoteIpAddress?.ToString() ?? "anonymous",
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 20,
                Window = TimeSpan.FromMinutes(15),
                QueueLimit = 0,
            }));
});

var app = builder.Build();
if (workspaceFileAudit)
{
    try
    {
        using var scope = app.Services.CreateScope();
        var result = await scope.ServiceProvider.GetRequiredService<WorkspaceFileAudit>().RunAsync(CancellationToken.None);
        Console.WriteLine(JsonSerializer.Serialize(new { kind = "workspace-file-audit", result }, new JsonSerializerOptions(JsonSerializerDefaults.Web)));
    }
    catch (Exception error)
    {
        Console.Error.WriteLine(JsonSerializer.Serialize(new { kind = "workspace-file-audit", error = error.GetType().Name }));
        Environment.ExitCode = 1;
    }
    await app.DisposeAsync();
    return;
}
if (inlineFilesArgument is not null)
{
    try
    {
        var modules = inlineFilesArgument.Contains('=')
            ? inlineFilesArgument[(inlineFilesArgument.IndexOf('=') + 1)..].Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            : ["cs"];
        using var scope = app.Services.CreateScope();
        var result = await scope.ServiceProvider.GetRequiredService<InlineCommentFileExtraction>().RunAsync(modules, inlineFilesDryRun, CancellationToken.None);
        Console.WriteLine(JsonSerializer.Serialize(new { kind = "inline-file-extraction", modules, result }, new JsonSerializerOptions(JsonSerializerDefaults.Web)));
    }
    catch (Exception error)
    {
        Console.Error.WriteLine(JsonSerializer.Serialize(new { kind = "inline-file-extraction", error = error.GetType().Name, error.Message }));
        Environment.ExitCode = 1;
    }
    await app.DisposeAsync();
    return;
}
app.MapWorkspaceFiles();
app.MapPublicRecruitment();
app.MapRecordPages();

// O navegador desistiu da requisição (troca de tela, recarga, atualização automática do front em dev):
// não há para quem responder. Encerra sem registrar erro nem cair no tratador de falhas.
app.Use(async (context, next) =>
{
    try
    {
        await next(context);
    }
    catch (OperationCanceledException) when (context.RequestAborted.IsCancellationRequested)
    {
        if (!context.Response.HasStarted)
            context.Response.StatusCode = 499;
    }
});

app.UseExceptionHandler(errorApp => errorApp.Run(async context =>
{
    var exception = context.Features.Get<IExceptionHandlerFeature>()?.Error;
    var correlationId = context.TraceIdentifier;
    var (status, title, detail) = exception switch
    {
        DomainException domain => (domain.StatusCode, "Regra de negócio", domain.Message),
        BadHttpRequestException badRequest when badRequest.StatusCode == StatusCodes.Status413PayloadTooLarge =>
            (StatusCodes.Status413PayloadTooLarge, "Arquivo muito grande", "O servidor de acesso recusou o envio. Tente novamente."),
        DbUpdateConcurrencyException => (StatusCodes.Status409Conflict, "Conflito de concorrência", "O registro foi alterado por outro usuário."),
        _ => (StatusCodes.Status500InternalServerError, "Falha na operação", "Ocorreu um erro inesperado."),
    };
    context.Response.StatusCode = status;
    await context.Response.WriteAsJsonAsync(new ProblemDetails
    {
        Type = "https://dontus.local/problems/operation",
        Title = title,
        Status = status,
        Detail = detail,
        Instance = context.Request.Path,
        Extensions = { ["correlationId"] = correlationId, ["code"] = (exception as DomainException)?.Code },
    });
}));

app.UseAuthentication();
app.UseWebSockets(new WebSocketOptions { KeepAliveInterval = TimeSpan.FromSeconds(20), KeepAliveTimeout = TimeSpan.FromSeconds(20) });
app.UseRateLimiter();
app.UseAuthorization();

app.MapOpenApi();
app.MapLiaForms();
app.MapGoals();
app.MapEmployeeProfiles();
app.MapChatInbox();
app.MapRealtime();
app.MapInternalChatTyping();
app.MapDontusIntegration();
app.MapWhatsApp();
app.MapCommissionConfirmations();
app.MapGet("/health/live", () => Results.Ok(new { status = "ok" }));
app.MapGet("/api/public-sale-events", async (HttpResponse response, OperationsDbContext db, CancellationToken ct) =>
{
    response.Headers.CacheControl = "no-store";
    return Results.Ok(await SalesCelebrationService.RecentAsync(db, ct));
});
app.MapGet("/health/ready", async (OperationsDbContext db, CancellationToken cancellationToken) =>
    await db.Database.CanConnectAsync(cancellationToken)
        ? Results.Ok(new { status = "ready" })
        : Results.Problem(statusCode: 503, title: "Banco indisponível"));

app.MapGet("/api/public-overview", async (string? month, string? from, string? to, bool? range, HttpResponse response, OperationsDbContext db, CancellationToken cancellationToken) =>
{
    response.Headers.CacheControl = "no-store, no-cache, must-revalidate";
    var localNow = DateTimeOffset.UtcNow.ToOffset(TimeSpan.FromHours(-3));
    var reference = DateTime.TryParseExact(month, "yyyy-MM", null, System.Globalization.DateTimeStyles.None, out var parsedMonth)
        ? parsedMonth
        : new DateTime(localNow.Year, localNow.Month, 1);
    var localStart = new DateTimeOffset(reference.Year, reference.Month, 1, 0, 0, 0, TimeSpan.FromHours(-3));
    var localEnd = localStart.AddMonths(1);
    if (range == true)
    {
        var culture = System.Globalization.CultureInfo.InvariantCulture;
        var style = System.Globalization.DateTimeStyles.None;
        var hasFrom = DateOnly.TryParseExact(from, "yyyy-MM-dd", culture, style, out var fromDate);
        var hasTo = DateOnly.TryParseExact(to, "yyyy-MM-dd", culture, style, out var toDate);
        if (!string.IsNullOrEmpty(from) && !hasFrom || !string.IsNullOrEmpty(to) && !hasTo || hasFrom && hasTo && fromDate > toDate)
            return Results.Problem(statusCode: 400, title: "Informe um período válido.");
        localStart = hasFrom ? new DateTimeOffset(fromDate.ToDateTime(TimeOnly.MinValue), TimeSpan.FromHours(-3))
            : DateTimeOffset.UnixEpoch.ToOffset(TimeSpan.FromHours(-3));
        localEnd = hasTo ? new DateTimeOffset(toDate.ToDateTime(TimeOnly.MinValue), TimeSpan.FromHours(-3)).AddDays(1)
            : DateTimeOffset.MaxValue;
    }
    var monthStart = localStart.ToUniversalTime();
    var monthEnd = localEnd.ToUniversalTime();

    var departments = await db.TaskDepartments.AsNoTracking()
        .Where(entry => entry.Active)
        .OrderBy(entry => entry.Name)
        .Select(entry => new { entry.Id, entry.Name })
        .ToListAsync(cancellationToken);
    var users = await db.Users.AsNoTracking()
        .Where(entry => entry.Active && entry.BlockedAt == null)
        .Select(entry => new { entry.Id, entry.DisplayName, entry.JobTitle, entry.PhotoDataUrl })
        .ToListAsync(cancellationToken);
    var memberships = await db.UserDepartments.AsNoTracking()
        .Select(entry => new { entry.UserId, entry.DepartmentId, entry.IsPrimary })
        .ToListAsync(cancellationToken);
    var tasks = await (
        from task in db.CorporateTasks.AsNoTracking()
        join status in db.TaskStatuses.AsNoTracking() on task.StatusId equals status.Id
        where task.CreatedAt >= monthStart && task.CreatedAt < monthEnd
        select new { task.CurrentDepartmentId, task.AssigneeUserId, task.CreatedAt, task.CompletedAt, task.Cancelled, status.IsFinal }
    ).ToListAsync(cancellationToken);
    var calendars = await db.AgendaCalendars.AsNoTracking()
        .Where(entry => entry.Active)
        .Select(entry => new { entry.Id, entry.DepartmentId })
        .ToListAsync(cancellationToken);
    var commitments = await db.AgendaCommitments.AsNoTracking()
        .Where(entry => entry.StartsAt >= monthStart && entry.StartsAt < monthEnd)
        .Select(entry => new { entry.AgendaId, entry.ResponsibleUserId, entry.StartsAt })
        .ToListAsync(cancellationToken);
    var workItems = await db.WorkItems.AsNoTracking()
        .Where(entry => entry.Module == "goals" ||
            ((entry.Module == "support" || entry.Module == "referrals" || entry.Module == "commercial" || entry.Module == "cs" || entry.Module == "lia") &&
             ((entry.CreatedAt >= monthStart && entry.CreatedAt < monthEnd) || (entry.UpdatedAt >= monthStart && entry.UpdatedAt < monthEnd))))
        .Select(entry => new { entry.Module, entry.RecordType, entry.Team, entry.Owner, entry.Status, entry.AmountCents, entry.Description, entry.CreatedAt, entry.UpdatedAt })
        .ToListAsync(cancellationToken);

    var chartStart = localStart;
    if (range == true && string.IsNullOrEmpty(from))
    {
        var earliest = tasks.Select(entry => entry.CreatedAt).Concat(commitments.Select(entry => entry.StartsAt))
            .Concat(workItems.Where(entry => entry.Module != "goals").Select(entry => entry.CreatedAt)).DefaultIfEmpty(localNow).Min().ToOffset(TimeSpan.FromHours(-3));
        chartStart = new DateTimeOffset(earliest.Year, earliest.Month, earliest.Day, 0, 0, 0, earliest.Offset);
    }
    var chartEnd = localEnd;
    if (range == true && string.IsNullOrEmpty(to))
    {
        var latest = tasks.Select(entry => entry.CreatedAt).Concat(commitments.Select(entry => entry.StartsAt))
            .Concat(workItems.Where(entry => entry.Module != "goals").Select(entry => entry.UpdatedAt)).Append(localNow).Max().ToOffset(TimeSpan.FromHours(-3));
        chartEnd = new DateTimeOffset(latest.Year, latest.Month, latest.Day, 0, 0, 0, latest.Offset).AddDays(1);
    }
    else if (range != true && localEnd > localNow && chartStart <= localNow)
        chartEnd = new DateTimeOffset(localNow.Year, localNow.Month, localNow.Day, 0, 0, 0, localNow.Offset).AddDays(1);
    var days = Enumerable.Range(0, Math.Max(1, (int)(chartEnd - chartStart).TotalDays))
        .Select(index => chartStart.AddDays(index).Date).ToList();

    var services = workItems.Where(entry => entry.Module == "support")
        .Select(entry => ParsePublicService(entry.Team, entry.Owner, entry.Status, entry.Description, entry.CreatedAt))
        .ToList();
    var referrals = workItems.Where(entry => entry.Module == "referrals")
        .Select(entry => ParsePublicReferral(entry.Team, entry.Owner, entry.Description, entry.CreatedAt))
        .Where(entry => entry is not null)
        .Cast<PublicReferralEntry>()
        .ToList();
    var commercial = workItems.Where(entry => entry.Module == "commercial")
        .Select(entry => ParsePublicCommercial(entry.Team, entry.Owner, entry.Status, entry.RecordType, entry.AmountCents, entry.Description, entry.CreatedAt))
        .ToList();
    var goals = workItems.Where(entry => entry.Module == "goals")
        .Select(entry => ParsePublicGoal(entry.Team, entry.Owner, entry.Description))
        .Where(entry => entry is not null && entry.Active && entry.PeriodStart < localEnd.Date && entry.PeriodEnd >= localStart.Date)
        .Cast<PublicGoalEntry>()
        .ToList();
    var goalRecords = await db.WorkItems.AsNoTracking().Where(entry => entry.Module == "goals").ToListAsync(cancellationToken);
    var sourceRecords = goalRecords.Count == 0 ? new List<WorkItem>() : await db.WorkItems.AsNoTracking()
        .Where(entry => entry.Module == "commercial" || entry.Module == "referrals" || entry.Module == "cs" || entry.Module == "lia")
        .ToListAsync(cancellationToken);
    var goalFeatures = await db.CustomerCatalogOptions.AsNoTracking().Where(entry => entry.Active && (entry.Catalog == "csFeatureBase" || entry.Catalog == "csFeature" || entry.Catalog == "csFeatureActive" || entry.Catalog == "csFeaturePlus"))
        .Select(entry => new { entry.Catalog, entry.Name, entry.Description }).ToListAsync(cancellationToken);
    var defaultFeatures = goalFeatures.Where(entry => entry.Catalog == "csFeatureBase" || entry.Description.Contains("\"featureBase\":true") || entry.Description.Contains("\"featureBase\": true")).Select(entry => entry.Name).ToArray();
    var goalCatalogs = await db.CustomerCatalogOptions.AsNoTracking().Where(entry => entry.Catalog == "funnelStage" || entry.Catalog == "commercialProduct").ToListAsync(cancellationToken);
    var performanceGoals = goalRecords.Select(entry => GoalProgress.Calculate(entry, sourceRecords, defaultFeatures, goalCatalogs, includeHistory: true))
        .Where(entry => entry is not null && entry.Active && string.CompareOrdinal(entry.PeriodStart, localEnd.ToString("yyyy-MM-dd")) < 0 && string.CompareOrdinal(entry.PeriodEnd, localStart.ToString("yyyy-MM-dd")) >= 0)
        .ToList();
    var journeys = workItems.Where(entry => entry.Module == "cs" || entry.Module == "lia")
        .Select(entry => new PublicJourneyEntry(entry.Module, entry.Team, entry.Owner, entry.Status, entry.CreatedAt, entry.UpdatedAt))
        .ToList();
    var departmentMetrics = departments.Select(department =>
    {
        var employeeIds = memberships.Where(entry => entry.DepartmentId == department.Id).Select(entry => entry.UserId).ToHashSet();
        var departmentTasks = tasks.Where(entry => entry.CurrentDepartmentId == department.Id).ToList();
        var departmentCalendarIds = calendars.Where(entry => entry.DepartmentId == department.Id).Select(entry => entry.Id).ToHashSet();
        var departmentCommitments = commitments.Where(entry => departmentCalendarIds.Contains(entry.AgendaId)).ToList();
        // Department dashboards are intentionally strict: a collaborator may belong to more than one
        // department, so owner-based fallback would duplicate the same CRM/support record in unrelated tabs.
        var departmentServices = services.Where(entry => RelatedMetric(entry.Sector, department.Name)).ToList();
        var departmentGoals = goals.Where(entry => RelatedMetric(entry.Department, department.Name)).ToList();
        var departmentCommercial = commercial.Where(entry => RelatedMetric(entry.Team, department.Name)).ToList();
        var departmentJourneys = journeys.Where(entry => RelatedMetric(entry.Team, department.Name)).ToList();
        var departmentCs = departmentJourneys.Where(entry => entry.Module == "cs").ToList();
        var departmentLia = departmentJourneys.Where(entry => entry.Module == "lia").ToList();
        var hasCommercialLink = departmentCommercial.Count > 0;
        var highlights = users.Where(entry => employeeIds.Contains(entry.Id)).Select(employee =>
        {
            var completedTasks = departmentTasks.Count(entry => entry.AssigneeUserId == employee.Id && (entry.IsFinal || entry.CompletedAt.HasValue) && !entry.Cancelled);
            var solvedServices = departmentServices.Count(entry => SameMetric(entry.Responsible, employee.DisplayName) && IsPublicResolved(entry.Status));
            return new { employee.Id, employee.DisplayName, employee.JobTitle, employee.PhotoDataUrl, Solutions = completedTasks + solvedServices };
        }).Where(entry => entry.Solutions > 0).OrderByDescending(entry => entry.Solutions).ThenBy(entry => entry.DisplayName).Take(5).ToList();
        var sales = departmentCommercial.Where(entry => entry.Won).ToList();
        var revenueCents = sales.Sum(entry => entry.AmountCents);
        var pipelineCents = departmentCommercial.Where(entry => !entry.Won && !entry.Rejected).Sum(entry => entry.AmountCents);
        var valueGoalCents = (long)Math.Round(departmentGoals.Where(entry => SameMetric(entry.Metric, "salesValue")).Sum(entry => entry.Target) * 100);
        var salesGoal = (int)Math.Round(departmentGoals.Where(entry => SameMetric(entry.Metric, "salesCount")).Sum(entry => entry.Target));
        var trackingGoal = (int)Math.Round(departmentGoals.Where(entry => SameMetric(entry.Metric, "clientCount")).Sum(entry => entry.Target));
        var trackingCount = departmentCs.Count + departmentLia.Count;
        var sellerRanking = departmentCommercial.GroupBy(entry => entry.Seller)
            .Where(group => !string.IsNullOrWhiteSpace(group.Key))
            .Select(group => new { name = group.Key, sales = group.Count(entry => entry.Won), revenueCents = group.Where(entry => entry.Won).Sum(entry => entry.AmountCents), opportunities = group.Count() })
            .OrderByDescending(entry => entry.revenueCents).ThenByDescending(entry => entry.sales).Take(5).ToList();
        return new
        {
            id = department.Id,
            name = department.Name,
            commitments = departmentCommitments.Count,
            upcomingCommitments = departmentCommitments.Count(entry => entry.StartsAt >= DateTimeOffset.UtcNow),
            tasks = departmentTasks.Count,
            activeTasks = departmentTasks.Count(entry => !entry.IsFinal && !entry.CompletedAt.HasValue && !entry.Cancelled),
            completedTasks = departmentTasks.Count(entry => (entry.IsFinal || entry.CompletedAt.HasValue) && !entry.Cancelled),
            attendances = departmentServices.Count,
            solvedAttendances = departmentServices.Count(entry => IsPublicResolved(entry.Status)),
            followUps = departmentCs.Count,
            completedFollowUps = departmentCs.Count(entry => IsPublicResolved(entry.Status)),
            liaFollowUps = departmentLia.Count,
            completedLiaFollowUps = departmentLia.Count(entry => IsPublicResolved(entry.Status)),
            collaborators = employeeIds.Count,
            sources = new
            {
                agenda = departmentCommitments.Count > 0,
                tasks = departmentTasks.Count > 0,
                support = departmentServices.Count > 0,
                commercial = hasCommercialLink,
                followUp = departmentCs.Count > 0 || departmentGoals.Any(entry => SameMetric(entry.Metric, "clientCount") || SameMetric(entry.Metric, "usageScore")),
                lia = departmentLia.Count > 0
            },
            goals = new
            {
                salesValueCents = valueGoalCents,
                salesCount = salesGoal,
                trackingCount = trackingGoal,
                trackingActual = trackingCount,
                trackingProgress = Percentage(trackingCount, trackingGoal)
            },
            topCollaborators = highlights.Select(entry => new { id = entry.Id, name = entry.DisplayName, role = entry.JobTitle, photo = entry.PhotoDataUrl, solutions = entry.Solutions }),
            activityByDay = days.Select(day => new
            {
                date = day.ToString("yyyy-MM-dd"),
                commitments = departmentCommitments.Count(entry => LocalDate(entry.StartsAt) == day),
                tasks = departmentTasks.Count(entry => LocalDate(entry.CreatedAt) == day),
                attendances = departmentServices.Count(entry => LocalDate(entry.CreatedAt) == day),
                followUps = departmentCs.Count(entry => LocalDate(entry.UpdatedAt) == day),
                lia = departmentLia.Count(entry => LocalDate(entry.UpdatedAt) == day),
                sales = departmentCommercial.Count(entry => entry.Won && entry.Date == day)
            }),
            commercial = new
            {
                enabled = hasCommercialLink,
                leads = departmentCommercial.Count(entry => !entry.Direct),
                opportunities = departmentCommercial.Count,
                sales = sales.Count,
                directSales = sales.Count(entry => entry.Direct),
                revenueCents,
                pipelineCents,
                conversionRate = Percentage(sales.Count, departmentCommercial.Count),
                valueGoalCents,
                salesGoal,
                valueProgress = Percentage(revenueCents, valueGoalCents),
                salesProgress = Percentage(sales.Count, salesGoal),
                topSellers = sellerRanking
            }
        };
    }).ToList();

    var topAttendanceCollaborators = users.Select(user => new
    {
        name = user.DisplayName,
        photo = user.PhotoDataUrl,
        department = (from membership in memberships
                      join department in departments on membership.DepartmentId equals department.Id
                      where membership.UserId == user.Id && membership.IsPrimary
                      select department.Name).FirstOrDefault() ?? "Setor não informado",
        count = services.Count(entry => SameMetric(entry.Responsible, user.DisplayName))
    })
        .Where(entry => entry.count > 0)
        .OrderByDescending(entry => entry.count)
        .ThenBy(entry => entry.name)
        .Take(3)
        .ToList();
    var overallSales = commercial.Where(entry => entry.Won).ToList();
    var overallSalesGoal = (int)Math.Round(goals.Where(entry => SameMetric(entry.Metric, "salesCount")).Sum(entry => entry.Target));
    var overallValueGoalCents = (long)Math.Round(goals.Where(entry => SameMetric(entry.Metric, "salesValue")).Sum(entry => entry.Target) * 100);
    var overallTrackingGoal = (int)Math.Round(goals.Where(entry => SameMetric(entry.Metric, "clientCount")).Sum(entry => entry.Target));
    var topSenders = referrals.GroupBy(entry => entry.SenderName)
        .Where(group => !string.IsNullOrWhiteSpace(group.Key))
        .Select(group =>
        {
            var collaborator = users.FirstOrDefault(user => SameMetric(user.DisplayName, group.Key));
            return new { name = group.Key, department = group.First().SenderDepartment, photo = collaborator?.PhotoDataUrl ?? "", count = group.Count() };
        })
        .OrderByDescending(entry => entry.count).ThenBy(entry => entry.name).Take(3).ToList();
    var referralModules = referrals.GroupBy(entry => string.IsNullOrWhiteSpace(entry.ModuleName) ? "Não informado" : entry.ModuleName)
        .Select(group => new { name = group.Key, count = group.Count() })
        .OrderByDescending(entry => entry.count).ThenBy(entry => entry.name).Take(3).ToList();
    var referralSectors = referrals.GroupBy(entry => string.IsNullOrWhiteSpace(entry.SenderDepartment) ? "Não informado" : entry.SenderDepartment)
        .Select(group => new { name = group.Key, count = group.Count() })
        .OrderByDescending(entry => entry.count).ThenBy(entry => entry.name).Take(3).ToList();

    return Results.Ok(new
    {
        generatedAt = DateTimeOffset.UtcNow,
        performanceGoals,
        saleEvents = await SalesCelebrationService.RecentAsync(db, cancellationToken),
        month = localStart.ToString("yyyy-MM"),
        monthLabel = range == true
            ? string.IsNullOrEmpty(from) && string.IsNullOrEmpty(to) ? "Todos os períodos"
                : string.IsNullOrEmpty(from) ? $"Até {localEnd.AddDays(-1):dd/MM/yyyy}"
                : string.IsNullOrEmpty(to) ? $"A partir de {localStart:dd/MM/yyyy}"
                : $"{localStart:dd/MM/yyyy} a {localEnd.AddDays(-1):dd/MM/yyyy}"
            : localStart.ToString("MMMM 'de' yyyy", new System.Globalization.CultureInfo("pt-BR")),
        refreshAfterSeconds = 15,
        overview = new
        {
            departments = departmentMetrics.Count,
            commitments = commitments.Count,
            tasks = tasks.Count,
            activeTasks = tasks.Count(entry => !entry.IsFinal && !entry.CompletedAt.HasValue && !entry.Cancelled),
            completedTasks = tasks.Count(entry => (entry.IsFinal || entry.CompletedAt.HasValue) && !entry.Cancelled),
            attendances = services.Count,
            solvedAttendances = services.Count(entry => IsPublicResolved(entry.Status)),
            followUps = journeys.Count(entry => entry.Module == "cs"),
            completedFollowUps = journeys.Count(entry => entry.Module == "cs" && IsPublicResolved(entry.Status)),
            liaFollowUps = journeys.Count(entry => entry.Module == "lia"),
            completedLiaFollowUps = journeys.Count(entry => entry.Module == "lia" && IsPublicResolved(entry.Status)),
            collaborators = users.Count,
            goals = new
            {
                salesValueCents = overallValueGoalCents,
                salesValueActualCents = overallSales.Sum(entry => entry.AmountCents),
                salesValueProgress = Percentage(overallSales.Sum(entry => entry.AmountCents), overallValueGoalCents),
                salesCount = overallSalesGoal,
                salesActual = overallSales.Count,
                salesProgress = Percentage(overallSales.Count, overallSalesGoal),
                trackingCount = overallTrackingGoal,
                trackingActual = journeys.Count,
                trackingProgress = Percentage(journeys.Count, overallTrackingGoal)
            },
            topAttendances = topAttendanceCollaborators,
            activityByDay = days.Select(day => new
            {
                date = day.ToString("yyyy-MM-dd"),
                commitments = commitments.Count(entry => LocalDate(entry.StartsAt) == day),
                tasks = tasks.Count(entry => LocalDate(entry.CreatedAt) == day),
                attendances = services.Count(entry => LocalDate(entry.CreatedAt) == day),
                followUps = journeys.Count(entry => entry.Module == "cs" && LocalDate(entry.UpdatedAt) == day),
                lia = journeys.Count(entry => entry.Module == "lia" && LocalDate(entry.UpdatedAt) == day),
                referrals = referrals.Count(entry => LocalDate(entry.CreatedAt) == day),
                sales = commercial.Count(entry => entry.Won && entry.Date == day)
            })
        },
        departments = departmentMetrics,
        referrals = new
        {
            total = referrals.Count,
            forwarded = referrals.Count(entry => entry.Forwarded),
            hired = referrals.Count(entry => entry.Hired),
            configured = referrals.Count(entry => entry.Configured),
            approved = referrals.Count(entry => SameMetric(entry.Phase, "approved")),
            topSenders,
            modules = referralModules,
            sectors = referralSectors
        }
    });
}).RequireRateLimiting("operations");

var localAuth = app.MapGroup("/api/auth");
localAuth.MapPost("/login", async (
    LocalLoginRequest request,
    IConfiguration configuration,
    ILocalAuthenticationService authentication,
    CancellationToken cancellationToken) =>
{
    if (!configuration.GetValue("Authentication:LocalPasswordEnabled", false))
        throw new DomainException("O login local está desabilitado.", 404);
    return Results.Ok(await authentication.LoginAsync(request.Email ?? "", request.Password ?? "", cancellationToken));
});
localAuth.MapPost("/forgot-password", async (
    LocalPasswordRecoveryRequest request,
    IConfiguration configuration,
    ILocalAuthenticationService authentication,
    CancellationToken cancellationToken) =>
{
    if (!configuration.GetValue("Authentication:LocalPasswordEnabled", false))
        throw new DomainException("O login local está desabilitado.", 404);
    await authentication.RequestPasswordRecoveryAsync(request.Email ?? "", cancellationToken);
    return Results.Accepted();
}).RequireRateLimiting("password-recovery");
localAuth.MapPost("/signout", async (
    HttpRequest request,
    ILocalAuthenticationService authentication,
    CancellationToken cancellationToken) =>
{
    await authentication.SignOutAsync(request.Headers["X-Local-Session"].FirstOrDefault() ?? "", cancellationToken);
    return Results.NoContent();
});
localAuth.MapPost("/change-password", async (
    LocalPasswordChangeRequest request,
    ClaimsPrincipal principal,
    ILocalAuthenticationService authentication,
    CancellationToken cancellationToken) =>
{
    await authentication.ChangePasswordAsync(
        principal.ToIdentity().Email,
        request.CurrentPassword ?? "",
        request.NewPassword ?? "",
        cancellationToken);
    return Results.Ok(new { message = "Senha alterada com sucesso." });
}).RequireAuthorization();

// Links públicos de pesquisa usam tokens individuais e não expõem o restante
// do snapshot operacional. As respostas continuam persistidas no PostgreSQL.
app.MapGet("/api/public-surveys/{token}", async (string token, OperationsDbContext db, CancellationToken cancellationToken) =>
{
    var surveys = await db.WorkItems.AsNoTracking().Where(item => item.Module == "surveys").ToListAsync(cancellationToken);
    foreach (var item in surveys)
    {
        JsonObject? detail;
        try { detail = JsonNode.Parse(item.Description)?.AsObject(); } catch { continue; }
        if (detail?["kind"]?.GetValue<string>() != "satisfactionSurvey" || detail["active"]?.GetValue<bool>() == false) continue;
        var assignment = detail["assignments"]?.AsArray().FirstOrDefault(entry => entry?["token"]?.GetValue<string>() == token);
        if (assignment is null) continue;
        return Results.Ok(new
        {
            name = detail["name"]?.GetValue<string>() ?? item.Title,
            sectorName = detail["sectorName"]?.GetValue<string>() ?? item.Team,
            collaboratorName = assignment["employeeName"]?.GetValue<string>() ?? "Equipe Dontus",
            questions = detail["questions"]
        });
    }
    return Results.Problem(statusCode: 404, title: "Pesquisa não encontrada", detail: "Este link não existe ou a pesquisa não está mais ativa.");
}).RequireRateLimiting("operations");

app.MapPost("/api/public-surveys/{token}", async (string token, PublicSurveyResponseRequest request, HttpContext httpContext, OperationsDbContext db, CancellationToken cancellationToken) =>
{
    var surveys = await db.WorkItems.Where(item => item.Module == "surveys").ToListAsync(cancellationToken);
    foreach (var item in surveys)
    {
        JsonObject? detail;
        try { detail = JsonNode.Parse(item.Description)?.AsObject(); } catch { continue; }
        if (detail?["kind"]?.GetValue<string>() != "satisfactionSurvey" || detail["active"]?.GetValue<bool>() == false) continue;
        var assignment = detail["assignments"]?.AsArray().FirstOrDefault(entry => entry?["token"]?.GetValue<string>() == token);
        if (assignment is null) continue;
        var responses = detail["responses"] as JsonArray ?? new JsonArray();
        detail["responses"] = responses;
        var forwardedFor = httpContext.Request.Headers["X-Forwarded-For"].FirstOrDefault();
        var ipAddress = !string.IsNullOrWhiteSpace(forwardedFor)
            ? forwardedFor.Split(',')[0].Trim()
            : httpContext.Connection.RemoteIpAddress?.ToString() ?? "Não identificado";
        var employeeName = assignment["employeeName"]?.GetValue<string>() ?? "Equipe Dontus";
        responses.Add(JsonSerializer.SerializeToNode(new
        {
            id = Guid.NewGuid().ToString(),
            token,
            employeeId = assignment["employeeId"]?.GetValue<string>() ?? "",
            employeeName,
            respondentName = request.RespondentName?.Trim() ?? "",
            submittedAt = DateTimeOffset.UtcNow,
            ipAddress,
            userAgent = httpContext.Request.Headers.UserAgent.ToString(),
            answers = request.Answers ?? new Dictionary<string, string>()
        }));
        item.Description = detail.ToJsonString();
        item.UpdatedAt = DateTimeOffset.UtcNow;
        item.Version++;
        db.AuditEvents.Add(new AuditEvent
        {
            ActorEmail = "pesquisa-publica",
            Action = "SurveyResponse",
            Resource = "SatisfactionSurvey",
            ResourceId = item.Id.ToString(),
            Module = "surveys",
            DetailsJson = JsonSerializer.Serialize(new { IpAddress = ipAddress, Employee = employeeName, Survey = item.Title, Token = token }),
            Result = "Sucesso"
        });
        await db.SaveChangesAsync(cancellationToken);
        return Results.Ok(new { submitted = true });
    }
    return Results.Problem(statusCode: 404, title: "Pesquisa não encontrada", detail: "Este link não existe ou a pesquisa não está mais ativa.");
}).RequireRateLimiting("operations");

app.MapGet("/api/public-service-requests", async (HttpContext context, IConfiguration configuration, OperationsDbContext db, CancellationToken cancellationToken) =>
{
    if (!ValidServiceRequestKey(context, configuration))
        return Results.Problem(statusCode: 401, title: "Chave inválida", detail: "Informe a chave da integração no cabeçalho X-API-Key.");
    if (context.Request.Query.TryGetValue("clientId", out var queryId))
    {
        context.Response.Headers.CacheControl = "no-store";
        var clientId = queryId.ToString();
        if (!Regex.IsMatch(clientId, "^[0-9]{6}$"))
            return Results.Problem(statusCode: 400, detail: "Informe os seis dígitos do ID do cliente.");
        var candidates = await db.Customers.AsNoTracking()
            .Select(customer => new { customer.DocumentMasked, customer.TradeName, customer.LegalName, customer.Phone })
            .ToListAsync(cancellationToken);
        var matches = candidates.Where(customer => PublicCustomerCode(customer.DocumentMasked) == clientId).Take(2).ToArray();
        if (matches.Length != 1) return Results.Ok(new { matched = false });
        var match = matches[0];
        return Results.Ok(new { matched = true, companyName = string.IsNullOrWhiteSpace(match.TradeName) ? match.LegalName : match.TradeName, whatsapp = match.Phone });
    }
    return Results.Ok(new
    {
        endpoint = "/api/public-service-requests",
        method = "POST",
        contentType = "multipart/form-data",
        requiredFields = new[] { "clientId", "companyName", "whatsapp", "type", "summary" },
        aliases = new { companyName = new[] { "fullName" } },
        types = serviceRequestTypes,
        files = new { field = "files", required = false, maximum = 5, maximumSizeMb = 25 },
    });
}).RequireRateLimiting("public-service-requests");

app.MapGet("/api/portal/dispatch-status", async (string clientId, ClaimsPrincipal principal, IOperationsService service,
    IAccessControlService accessControl, CancellationToken cancellationToken) =>
{
    var actor = await accessControl.ResolveActorAsync(principal.ToIdentity(), cancellationToken);
    return Results.Ok(await service.GetDispatchStatusAsync(clientId, actor, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/service-request-ai-settings", async (
    ClaimsPrincipal principal,
    IAccessControlService accessControl,
    OperationsDbContext db,
    IDataProtectionProvider protectionProvider,
    CancellationToken cancellationToken) =>
{
    var actor = await accessControl.ResolveActorAsync(principal.ToIdentity(), cancellationToken);
    actor.RequirePermission("serviceRequests", "view");
    var setting = await db.ServiceRequestAiSettings.AsNoTracking().OrderByDescending(entry => entry.UpdatedAt).FirstOrDefaultAsync(cancellationToken);
    var hasApiKey = setting is not null && !string.IsNullOrWhiteSpace(setting.EncryptedApiKey);
    return Results.Ok(new
    {
        enabled = setting?.Enabled ?? false,
        provider = setting?.Provider ?? "openai",
        endpoint = setting?.Endpoint ?? "https://api.openai.com/v1/chat/completions",
        model = setting?.Model ?? "gpt-4.1-mini",
        systemPrompt = string.IsNullOrWhiteSpace(setting?.SystemPrompt) ? DefaultServiceRequestAiPrompt() : setting.SystemPrompt,
        timeoutSeconds = setting?.TimeoutSeconds ?? 20,
        hasApiKey,
        apiKeyMasked = hasApiKey ? MaskProtectedApiKey(setting!.EncryptedApiKey, protectionProvider) : "",
        updatedAt = setting?.UpdatedAt,
        updatedBy = setting?.UpdatedBy ?? "",
    });
}).RequireAuthorization().RequireRateLimiting("operations");

app.MapPut("/api/service-request-ai-settings", async (
    ServiceRequestAiSettingsRequest request,
    ClaimsPrincipal principal,
    IAccessControlService accessControl,
    OperationsDbContext db,
    IDataProtectionProvider protectionProvider,
    CancellationToken cancellationToken) =>
{
    var actor = await accessControl.ResolveActorAsync(principal.ToIdentity(), cancellationToken);
    if (!actor.HasPermission("serviceRequests", "manage") && !actor.HasPermission("serviceRequests", "edit"))
        throw new DomainException("Seu acesso não permite configurar a integração de IA dos chamados.", 403);

    var provider = (request.Provider ?? "openai").Trim().ToLowerInvariant();
    if (provider is not ("openai" or "azure-openai" or "compatible"))
        throw new DomainException("Selecione um provedor de IA válido.");
    if (!Uri.TryCreate(request.Endpoint?.Trim(), UriKind.Absolute, out var endpoint) || endpoint.Scheme is not ("http" or "https"))
        throw new DomainException("Informe um endpoint HTTP ou HTTPS válido.");
    var model = request.Model?.Trim() ?? "";
    if (model.Length is < 2 or > 160)
        throw new DomainException("Informe o modelo usado pela integração.");
    var prompt = string.IsNullOrWhiteSpace(request.SystemPrompt) ? DefaultServiceRequestAiPrompt() : request.SystemPrompt.Trim();
    if (prompt.Length > 6000)
        throw new DomainException("O prompt pode ter no máximo 6.000 caracteres.");
    var timeoutSeconds = Math.Clamp(request.TimeoutSeconds ?? 20, 5, 90);

    var setting = await db.ServiceRequestAiSettings.OrderByDescending(entry => entry.UpdatedAt).FirstOrDefaultAsync(cancellationToken);
    if (setting is null)
    {
        setting = new ServiceRequestAiSetting { UpdatedBy = actor.Email };
        db.ServiceRequestAiSettings.Add(setting);
    }
    setting.Provider = provider;
    setting.Endpoint = endpoint.ToString();
    setting.Model = model;
    setting.SystemPrompt = prompt;
    setting.TimeoutSeconds = timeoutSeconds;
    setting.Enabled = request.Enabled;
    setting.UpdatedBy = actor.Email;
    setting.UpdatedAt = DateTimeOffset.UtcNow;
    setting.Version++;
    if (request.ClearApiKey) setting.EncryptedApiKey = "";
    if (!string.IsNullOrWhiteSpace(request.ApiKey))
        setting.EncryptedApiKey = protectionProvider.CreateProtector("Dontus.ServiceRequests.AiCredentials.v1").Protect(request.ApiKey.Trim());
    if (setting.Enabled && string.IsNullOrWhiteSpace(setting.EncryptedApiKey))
        throw new DomainException("Informe a chave da API antes de ativar a integração.");

    db.AuditEvents.Add(new AuditEvent
    {
        ActorEmail = actor.Email,
        Action = "UpdateAiIntegration",
        Resource = "service_request_ai_settings",
        ResourceId = setting.Id.ToString(),
        Module = "serviceRequests",
        DetailsJson = JsonSerializer.Serialize(new { setting.Provider, setting.Endpoint, setting.Model, setting.Enabled, setting.TimeoutSeconds }),
        Result = "Sucesso",
    });
    await db.SaveChangesAsync(cancellationToken);
    return Results.Ok(new { saved = true, hasApiKey = !string.IsNullOrWhiteSpace(setting.EncryptedApiKey), updatedAt = setting.UpdatedAt });
}).RequireAuthorization().RequireRateLimiting("operations");

app.MapPost("/api/service-request-ai-settings/test", async (
    ClaimsPrincipal principal,
    IAccessControlService accessControl,
    OperationsDbContext db,
    IDataProtectionProvider protectionProvider,
    IHttpClientFactory httpClientFactory,
    CancellationToken cancellationToken) =>
{
    var actor = await accessControl.ResolveActorAsync(principal.ToIdentity(), cancellationToken);
    if (!actor.HasPermission("serviceRequests", "manage") && !actor.HasPermission("serviceRequests", "edit"))
        throw new DomainException("Seu acesso não permite testar a integração de IA dos chamados.", 403);
    var result = await ClassifyServiceRequestAsync("Bug", "O sistema apresenta erro ao salvar uma configuração e precisa de análise técnica.", db, protectionProvider, httpClientFactory, cancellationToken);
    return result.Source == "external"
        ? Results.Ok(new { connected = true, classification = result.Stage, priority = result.Priority, reason = result.Reason, confidence = result.Confidence })
        : Results.Problem(statusCode: 422, title: "Integração não validada", detail: result.IntegrationError ?? "Ative e salve a integração antes de testar.");
}).RequireAuthorization().RequireRateLimiting("operations");

app.MapPost("/api/public-service-requests", async (HttpContext context, IConfiguration configuration, OperationsDbContext db, ServiceRequestCreationService creationService, IDataProtectionProvider protectionProvider, IHttpClientFactory httpClientFactory, CancellationToken cancellationToken) =>
{
    if (!ValidServiceRequestKey(context, configuration))
        return Results.Problem(statusCode: 401, title: "Chave inválida", detail: "Informe a chave da integração no cabeçalho X-API-Key.");
    if (!context.Request.HasFormContentType)
        return Results.Problem(statusCode: 415, title: "Formato inválido", detail: "Envie os dados como multipart/form-data.");

    var form = await context.Request.ReadFormAsync(cancellationToken);
    var clientId = form["clientId"].ToString().Trim();
    var fullName = (form["companyName"].ToString().Trim() is { Length: > 0 } companyName ? companyName : form["fullName"].ToString().Trim());
    var whatsapp = form["whatsapp"].ToString().Trim();
    var selectedType = form["type"].ToString().Trim();
    var summary = form["summary"].ToString().Trim();
    if (!Regex.IsMatch(clientId, "^[0-9]{6}$"))
        return Results.Problem(statusCode: 400, title: "ID inválido", detail: "O ID deve conter exatamente 6 números.");
    if (fullName.Length < 3 || fullName.Length > 180)
        return Results.Problem(statusCode: 400, title: "Nome inválido", detail: "Informe o nome da empresa.");
    if (Regex.Replace(whatsapp, "[^0-9]", "").Length is < 10 or > 15)
        return Results.Problem(statusCode: 400, title: "WhatsApp inválido", detail: "Informe um contato com DDD.");
    if (!serviceRequestTypes.Contains(selectedType, StringComparer.OrdinalIgnoreCase))
        return Results.Problem(statusCode: 400, title: "Tipo inválido", detail: "Selecione um dos tipos disponíveis.");
    if (summary.Length < 10 || summary.Length > 1000)
        return Results.Problem(statusCode: 400, title: "Descrição inválida", detail: "Descreva a solicitação com 10 a 1000 caracteres.");
    if (form.Files.Count > 5 || form.Files.Any(file => file.Length <= 0))
        return Results.Problem(statusCode: 400, title: "Arquivos inválidos", detail: "Envie no máximo 5 arquivos não vazios.");

    var customers = await db.Customers.AsNoTracking().ToListAsync(cancellationToken);
    var customer = customers.FirstOrDefault(entry => PublicCustomerCode(entry.DocumentMasked) == clientId);
    var classification = await ClassifyServiceRequestAsync(selectedType, summary, db, protectionProvider, httpClientFactory, cancellationToken);
    var item = new WorkItem
    {
        Module = "serviceRequests",
        RecordType = "Chamado externo",
        Title = $"{classification.Stage} · {fullName}",
        CustomerId = customer?.Id,
        CustomerName = customer?.TradeName ?? fullName,
        Owner = "Triagem inteligente",
        Team = "Central de Chamados",
        Status = classification.Stage,
        Priority = classification.Priority,
        CreatedBy = "integracao-chamados",
    };
    var filesPath = configuration["ServiceRequests:FilesPath"] ?? Path.Combine(AppContext.BaseDirectory, "service-request-files");
    var requestPath = Path.Combine(filesPath, item.Id.ToString("N"));
    Directory.CreateDirectory(requestPath);
    var attachments = new List<object>();
    foreach (var file in form.Files)
    {
        var attachmentId = Guid.NewGuid();
        await using var stream = File.Create(Path.Combine(requestPath, attachmentId.ToString("N")));
        await file.CopyToAsync(stream, cancellationToken);
        attachments.Add(new { id = attachmentId, name = Path.GetFileName(file.FileName), contentType = file.ContentType, sizeBytes = file.Length });
    }
    var detail = JsonSerializer.SerializeToNode(new
    {
        kind = "serviceRequest",
        clientId,
        fullName,
        whatsapp,
        selectedType,
        summary,
        aiClassification = classification.Stage,
        aiReason = classification.Reason,
        aiConfidence = classification.Confidence,
        aiSource = classification.Source,
        attachments,
        comments = Array.Empty<object>(),
        history = new[] { new { text = $"Chamado recebido e classificado como {classification.Stage}.", at = DateTimeOffset.UtcNow, by = "Triagem inteligente" } },
        submittedAt = DateTimeOffset.UtcNow,
    })!.AsObject();
    var protocol = await creationService.CreateAsync(item, detail, cancellationToken);
    return Results.Created($"/api/public-service-requests/{item.Id}", new { id = item.Id, protocol, status = item.Status, classification = classification.Stage, customerMatched = customer is not null, message = "Chamado recebido com sucesso." });
}).DisableAntiforgery().RequireRateLimiting("public-service-requests");

app.MapGet("/api/service-request-files/{requestId:guid}/{attachmentId:guid}", async (Guid requestId, Guid attachmentId, HttpContext context, IConfiguration configuration, OperationsDbContext db, CancellationToken cancellationToken) =>
{
    var item = await db.WorkItems.AsNoTracking().SingleOrDefaultAsync(entry => entry.Id == requestId && (entry.Module == "serviceRequests" || entry.Module == "serviceFollowup"), cancellationToken);
    if (item is null) return Results.NotFound();
    using var document = JsonDocument.Parse(item.Description);
    if (!document.RootElement.TryGetProperty("attachments", out var values) || values.ValueKind != JsonValueKind.Array) return Results.NotFound();
    var attachment = values.EnumerateArray().FirstOrDefault(entry => entry.TryGetProperty("id", out var id) && Guid.TryParse(id.ToString(), out var parsed) && parsed == attachmentId);
    if (attachment.ValueKind == JsonValueKind.Undefined) return Results.NotFound();
    var path = Path.Combine(configuration["ServiceRequests:FilesPath"] ?? Path.Combine(AppContext.BaseDirectory, "service-request-files"), requestId.ToString("N"), attachmentId.ToString("N"));
    if (!File.Exists(path)) return Results.NotFound();
    var contentType = attachment.TryGetProperty("contentType", out var contentTypeValue) ? contentTypeValue.GetString() ?? "application/octet-stream" : "application/octet-stream";
    var name = attachment.TryGetProperty("name", out var nameValue) ? nameValue.GetString() ?? "arquivo" : "arquivo";
    var inline = context.Request.Query["inline"] == "true" && new[] { "image/png", "image/jpeg", "image/gif", "image/webp", "image/avif", "application/pdf", "video/mp4", "video/webm" }.Contains(contentType.ToLowerInvariant());
    context.Response.Headers.XContentTypeOptions = "nosniff";
    return Results.File(path, contentType, inline ? null : name, enableRangeProcessing: true);
}).RequireAuthorization().RequireRateLimiting("operations");

app.MapNotificationSource();

var operations = app.MapGroup("/api/operations")
    .RequireAuthorization()
    .RequireRateLimiting("operations");

operations.MapGet("/service-version", async (string clientId, ClaimsPrincipal principal, IOperationsService service,
    IAccessControlService accessControl, HttpResponse response, CancellationToken cancellationToken) =>
{
    response.Headers.CacheControl = "no-store";
    var actor = await accessControl.ResolveActorAsync(principal.ToIdentity(), cancellationToken);
    return Results.Ok(new { version = await service.GetServiceVersionAsync(clientId, actor, cancellationToken) });
});

operations.MapGet("", async (
    HttpContext context,
    ClaimsPrincipal principal,
    OperationsWorkspaceCache workspace,
    IAccessControlService accessControl,
    CancellationToken cancellationToken) =>
{
    var identity = principal.ToIdentity();
    var actor = await accessControl.ResolveActorAsync(identity, cancellationToken);
    var cached = await workspace.GetAsync(identity, actor, ct: cancellationToken, taskBoard: context.Request.Headers["x-dontus-task-view"] == "board");
    context.Response.Headers.CacheControl = "no-store";
    context.Response.Headers["x-dontus-realtime-cursor"] = cached.Cursor;
    context.Response.Headers["x-dontus-operations-cursor"] = cached.OperationsCursor;
    return Results.Bytes(cached.Json, "application/json; charset=utf-8");
});

var taskFiles = app.MapGroup("/api/tasks")
    .RequireAuthorization()
    .RequireRateLimiting("operations");

taskFiles.MapPost("/{taskId:guid}/attachments", async (
    Guid taskId,
    Guid? commentId,
    HttpRequest request,
    ClaimsPrincipal principal,
    ITaskService taskService,
    IAccessControlService accessControl,
    CancellationToken cancellationToken) =>
{
    if (!request.HasFormContentType)
        throw new DomainException("Envie os anexos no formato multipart/form-data.");
    var actor = await accessControl.ResolveActorAsync(principal.ToIdentity(), cancellationToken);
    var form = await request.ReadFormAsync(cancellationToken);
    if (form.Files.Count == 0)
        throw new DomainException("Selecione ao menos um arquivo.");
    if (form.Files.Count > 10)
        throw new DomainException("É permitido enviar no máximo 10 arquivos por vez.");

    var ids = new List<Guid>(form.Files.Count);
    foreach (var file in form.Files)
    {
        await using var content = file.OpenReadStream();
        ids.Add(await taskService.UploadAttachmentAsync(new UploadTaskAttachmentCommand(
            taskId, commentId, file.FileName, file.ContentType, file.Length, content), actor, cancellationToken));
    }
    return Results.Created($"/api/tasks/{taskId}/attachments", new { ok = true, ids });
}).WithMetadata(new DisableRequestSizeLimitAttribute()).DisableAntiforgery();

taskFiles.MapGet("/attachments/{attachmentId:guid}", async (
    Guid attachmentId,
    ClaimsPrincipal principal,
    ITaskService taskService,
    IAccessControlService accessControl,
    CancellationToken cancellationToken) =>
{
    var actor = await accessControl.ResolveActorAsync(principal.ToIdentity(), cancellationToken);
    var download = await taskService.GetAttachmentDownloadAsync(attachmentId, actor, cancellationToken);
    if (download.FilePath is not null) return Results.File(download.FilePath, download.ContentType, download.FileName, enableRangeProcessing: true);
    if (download.Content is not null)
        return Results.File(download.Content, download.ContentType, download.FileName, enableRangeProcessing: true);
    return Results.Redirect(download.Url);
});

taskFiles.MapDelete("/attachments/{attachmentId:guid}", async (
    Guid attachmentId,
    ClaimsPrincipal principal,
    ITaskService taskService,
    IAccessControlService accessControl,
    CancellationToken cancellationToken) =>
{
    var actor = await accessControl.ResolveActorAsync(principal.ToIdentity(), cancellationToken);
    await taskService.DeleteAttachmentAsync(attachmentId, actor, cancellationToken);
    return Results.NoContent();
});

var suggestionFiles = app.MapGroup("/api/suggestions")
    .RequireAuthorization()
    .RequireRateLimiting("operations");

suggestionFiles.MapPost("/{suggestionId:guid}/attachments", async (
    Guid suggestionId,
    HttpRequest request,
    ClaimsPrincipal principal,
    ISuggestionService suggestionService,
    IAccessControlService accessControl,
    CancellationToken cancellationToken) =>
{
    if (!request.HasFormContentType)
        throw new DomainException("Envie os anexos no formato multipart/form-data.");
    var actor = await accessControl.ResolveActorAsync(principal.ToIdentity(), cancellationToken);
    var form = await request.ReadFormAsync(cancellationToken);
    if (form.Files.Count == 0) throw new DomainException("Selecione ao menos um arquivo.");
    if (form.Files.Count > 10) throw new DomainException("É permitido enviar no máximo 10 arquivos por vez.");
    var ids = new List<Guid>(form.Files.Count);
    foreach (var file in form.Files)
    {
        await using var content = file.OpenReadStream();
        ids.Add(await suggestionService.UploadAttachmentAsync(new UploadSuggestionAttachmentCommand(
            suggestionId, file.FileName, file.ContentType, file.Length, content), actor, cancellationToken));
    }
    return Results.Created($"/api/suggestions/{suggestionId}/attachments", new { ok = true, ids });
}).DisableAntiforgery();

suggestionFiles.MapGet("/attachments/{attachmentId:guid}", async (
    Guid attachmentId,
    ClaimsPrincipal principal,
    ISuggestionService suggestionService,
    IAccessControlService accessControl,
    CancellationToken cancellationToken) =>
{
    var actor = await accessControl.ResolveActorAsync(principal.ToIdentity(), cancellationToken);
    var download = await suggestionService.GetAttachmentDownloadAsync(attachmentId, actor, cancellationToken);
    if (download.FilePath is not null) return Results.File(download.FilePath, download.ContentType, download.FileName, enableRangeProcessing: true);
    if (download.Content is not null)
        return Results.File(download.Content, download.ContentType, download.FileName, enableRangeProcessing: true);
    return Results.Redirect(download.Url);
});

var chatFiles = app.MapGroup("/api/chats")
    .RequireAuthorization()
    .RequireRateLimiting("operations");

chatFiles.MapPost("/{conversationId:guid}/attachments", async (
    Guid conversationId,
    HttpRequest request,
    ClaimsPrincipal principal,
    IChatService chatService,
    IAccessControlService accessControl,
    CancellationToken cancellationToken) =>
{
    if (!request.HasFormContentType) throw new DomainException("Envie o arquivo no formato multipart/form-data.");
    var actor = await accessControl.ResolveActorAsync(principal.ToIdentity(), cancellationToken);
    var form = await request.ReadFormAsync(cancellationToken);
    if (form.Files.Count == 0) throw new DomainException("Selecione ao menos um arquivo.");
    if (form.Files.Count > 10) throw new DomainException("É permitido enviar no máximo 10 arquivos por vez.");
    var internalNote = bool.TryParse(form["internal"], out var parsed) && parsed;
    var ids = new List<Guid>();
    foreach (var file in form.Files)
    {
        await using var content = file.OpenReadStream();
        ids.Add(await chatService.UploadAttachmentAsync(new UploadChatAttachmentCommand(
            conversationId, file.FileName, file.ContentType, file.Length, content, internalNote), actor, cancellationToken));
    }
    return Results.Created($"/api/chats/{conversationId}/attachments", new { ok = true, ids });
}).DisableAntiforgery();

chatFiles.MapGet("/attachments/{messageId:guid}", async (
    Guid messageId,
    ClaimsPrincipal principal,
    IChatService chatService,
    IAccessControlService accessControl,
    CancellationToken cancellationToken) =>
{
    var actor = await accessControl.ResolveActorAsync(principal.ToIdentity(), cancellationToken);
    var download = await chatService.GetAttachmentDownloadAsync(messageId, actor, cancellationToken);
    return Results.Redirect(download.Url);
});

var internalChatFiles = app.MapGroup("/api/internal-chats")
    .RequireAuthorization()
    .RequireRateLimiting("operations");

internalChatFiles.MapGet("", async (
    int? historyDays,
    Guid? roomId,
    Guid? messageId,
    ClaimsPrincipal principal,
    IInternalChatService internalChatService,
    IAccessControlService accessControl,
    CancellationToken cancellationToken) =>
{
    var actor = await accessControl.ResolveActorAsync(principal.ToIdentity(), cancellationToken);
    return Results.Ok(await internalChatService.GetModuleAsync(actor, cancellationToken, historyDays ?? 30, roomId, targetMessageId: messageId));
});

internalChatFiles.MapGet("/photos/{kind}/{id:guid}", async (
    string kind, Guid id, int? w, ClaimsPrincipal principal, OperationsDbContext db, ImageThumbnails thumbnails,
    WorkspaceFileStorage storage, IAccessControlService accessControl, HttpContext context, CancellationToken cancellationToken) =>
{
    var actor = await accessControl.ResolveActorAsync(principal.ToIdentity(), cancellationToken);
    IQueryable<PhotoSource>? source = null;
    if (kind == "user")
    {
        var canSeeProfiles = new[] { "internalChat", "tasks", "catalogs", "notices", "suggestions", "admin", "hr" }
            .Any(screen => actor.HasPermission(screen, "view"));
        source = db.Users.AsNoTracking().Where(user => user.Id == id && (user.Active || actor.HasPermission("admin", "manage"))
                && (canSeeProfiles || user.Email == actor.Email))
            .Select(user => new PhotoSource { Photo = user.PhotoDataUrl, UpdatedAt = user.UpdatedAt });
    }
    else if (kind == "room")
    {
        actor.RequirePermission("internalChat", "view");
        source = db.InternalChatRooms.AsNoTracking().Where(room => room.Id == id
            && db.InternalChatRoomMembers.Any(member => member.RoomId == room.Id
                && db.Users.Any(user => user.Id == member.UserId && user.Email == actor.Email)))
            .Select(room => new PhotoSource { Photo = room.PhotoDataUrl, UpdatedAt = room.UpdatedAt });
    }
    if (source is null) return Results.NotFound();
    // Only the start of the column: old photos are base64 of hundreds of KB, and the thumbnail is usually on disk already.
    var meta = await source.Select(entry => new { entry.UpdatedAt, Head = entry.Photo.Substring(0, 80) }).SingleOrDefaultAsync(cancellationToken);
    if (meta is null || string.IsNullOrEmpty(meta.Head)) return Results.NotFound();
    var width = ImageThumbnails.Normalize(w) ?? ImageThumbnails.ProfileWidth;
    // The URL carries ?v=<updatedAt>, so a changed photo always arrives under a new address.
    context.Response.Headers.CacheControl = context.Request.Query.ContainsKey("v") ? "private, max-age=31536000, immutable" : "private, max-age=300";
    context.Response.Headers.XContentTypeOptions = "nosniff";
    const string workspacePrefix = "/api/workspace-files/";
    if (meta.Head.StartsWith(workspacePrefix, StringComparison.Ordinal))
    {
        if (meta.Head.Length < workspacePrefix.Length + 36 || !Guid.TryParse(meta.Head.AsSpan(workspacePrefix.Length, 36), out var fileId)) return Results.NotFound();
        var fileKey = $"workspace-file:{fileId}";
        if (thumbnails.Cached(fileKey, width) is { } cachedFile) return Results.File(cachedFile, ImageThumbnails.ContentType);
        var (file, path) = await storage.DownloadAsync(fileId, actor, cancellationToken);
        if (!file.ContentType.StartsWith("image/", StringComparison.Ordinal)) return Results.NotFound();
        if (ImageThumbnails.Supports(file.ContentType) && await thumbnails.FromFileAsync(fileKey, path, width, cancellationToken) is { } fileThumbnail)
            return Results.File(fileThumbnail, ImageThumbnails.ContentType);
        return Results.File(path, file.ContentType);
    }
    if (!meta.Head.StartsWith("data:image/", StringComparison.Ordinal)) return Results.NotFound();
    var photoKey = $"{kind}-photo:{id}:{meta.UpdatedAt.ToUnixTimeMilliseconds()}";
    if (thumbnails.Cached(photoKey, width) is { } cachedPhoto) return Results.File(cachedPhoto, ImageThumbnails.ContentType);
    var photo = await source.Select(entry => entry.Photo).SingleOrDefaultAsync(cancellationToken);
    if (string.IsNullOrEmpty(photo)) return Results.NotFound();
    var separator = photo.IndexOf(";base64,", StringComparison.Ordinal);
    if (separator < 0) return Results.NotFound();
    var contentType = photo[5..separator];
    if (contentType is not ("image/png" or "image/jpeg" or "image/webp" or "image/gif")) return Results.NotFound();
    byte[] bytes;
    try { bytes = Convert.FromBase64String(photo[(separator + 8)..]); }
    catch (FormatException) { return Results.NotFound(); }
    if (ImageThumbnails.Supports(contentType) && await thumbnails.FromBytesAsync(photoKey, bytes, width, cancellationToken) is { } photoThumbnail)
        return Results.File(photoThumbnail, ImageThumbnails.ContentType);
    return Results.File(bytes, contentType);
});

internalChatFiles.MapPost("/{roomId:guid}/attachments", async (
    Guid roomId,
    HttpRequest request,
    ClaimsPrincipal principal,
    IInternalChatService internalChatService,
    IAccessControlService accessControl,
    CancellationToken cancellationToken) =>
{
    if (!request.HasFormContentType) throw new DomainException("Envie o arquivo no formato multipart/form-data.");
    var actor = await accessControl.ResolveActorAsync(principal.ToIdentity(), cancellationToken);
    var form = await request.ReadFormAsync(cancellationToken);
    if (form.Files.Count == 0) throw new DomainException("Selecione ao menos um arquivo.");
    if (form.Files.Count > 10) throw new DomainException("É permitido enviar no máximo 10 arquivos por vez.");
    Guid? replyToMessageId = null;
    if (!string.IsNullOrWhiteSpace(form["replyToMessageId"]))
    {
        if (!Guid.TryParse(form["replyToMessageId"], out var replyId)) throw new DomainException("Mensagem de resposta inválida.");
        replyToMessageId = replyId;
    }
    var ids = new List<Guid>();
    foreach (var file in form.Files)
    {
        await using var content = file.OpenReadStream();
        ids.Add(await internalChatService.UploadAttachmentAsync(new UploadInternalChatAttachmentCommand(
            roomId, file.FileName, file.ContentType, file.Length, content, replyToMessageId), actor, cancellationToken));
    }
    return Results.Created($"/api/internal-chats/{roomId}/attachments", new { ok = true, ids });
}).WithMetadata(new DisableRequestSizeLimitAttribute()).DisableAntiforgery();

internalChatFiles.MapGet("/attachments/{messageId:guid}", async (
    Guid messageId,
    int? w,
    ClaimsPrincipal principal,
    HttpResponse response,
    IInternalChatService internalChatService,
    IAccessControlService accessControl,
    ImageThumbnails thumbnails,
    CancellationToken cancellationToken) =>
{
    var actor = await accessControl.ResolveActorAsync(principal.ToIdentity(), cancellationToken);
    var attachment = await internalChatService.GetAttachmentAsync(messageId, actor, cancellationToken);
    response.Headers.XContentTypeOptions = "nosniff";
    // A message's file never changes after upload; revisiting the room should not download it again.
    response.Headers.CacheControl = "private, max-age=86400";
    if (ImageThumbnails.Normalize(w) is { } width && ImageThumbnails.Supports(attachment.ContentType)
        && await thumbnails.FromFileAsync($"internal-chat:{messageId}", attachment.FullPath, width, cancellationToken) is { } thumbnail)
        return Results.File(thumbnail, ImageThumbnails.ContentType);
    var inline = attachment.ContentType is "image/png" or "image/jpeg" or "image/gif" or "image/webp" or "image/avif"
        or "video/mp4" or "video/webm" or "video/ogg" or "video/quicktime"
        or "audio/mpeg" or "audio/wav" or "audio/ogg" or "audio/webm" or "audio/mp4" or "application/pdf";
    return Results.File(attachment.FullPath, attachment.ContentType, fileDownloadName: inline ? null : attachment.FileName, enableRangeProcessing: true);
});

app.MapGet("/api/integrations/whatsapp/webhook", async (
    HttpRequest request,
    IChatService chatService,
    CancellationToken cancellationToken) =>
{
    var mode = request.Query["hub.mode"].ToString();
    var token = request.Query["hub.verify_token"].ToString();
    var challenge = request.Query["hub.challenge"].ToString();
    if (mode == "subscribe" && await chatService.VerifyWebhookAsync(token, cancellationToken))
        return Results.Text(challenge, "text/plain");
    return Results.StatusCode(StatusCodes.Status403Forbidden);
});

app.MapPost("/api/integrations/whatsapp/webhook", async (
    HttpRequest request,
    IChatService chatService,
    CancellationToken cancellationToken) =>
{
    using var reader = new StreamReader(request.Body);
    var payload = await reader.ReadToEndAsync(cancellationToken);
    using var document = JsonDocument.Parse(payload);
    var root = document.RootElement;
    if (!root.TryGetProperty("entry", out var entries)) return Results.Ok();
    foreach (var entry in entries.EnumerateArray())
        foreach (var change in entry.GetProperty("changes").EnumerateArray())
        {
            var value = change.GetProperty("value");
            var field = change.TryGetProperty("field", out var fieldElement) ? fieldElement.GetString() ?? "" : "";
            var historicalField = field == "history";
            var phoneNumberId = value.TryGetProperty("metadata", out var metadata) &&
                                metadata.TryGetProperty("phone_number_id", out var phoneId)
                ? phoneId.GetString() ?? ""
                : "";
            var wabaId = entry.TryGetProperty("id", out var entryId) ? entryId.GetString() ?? "" : "";
            if (!await chatService.VerifyWebhookSignatureAsync(
                    string.IsNullOrWhiteSpace(phoneNumberId) ? wabaId : phoneNumberId,
                    payload,
                    request.Headers["X-Hub-Signature-256"].ToString(),
                    cancellationToken))
                return Results.StatusCode(StatusCodes.Status401Unauthorized);

            await ((IWhatsAppAdminService)chatService).ProcessWhatsAppStatusAsync(value, cancellationToken);
            if (value.TryGetProperty("messages", out var messages))
            {
                var contactName = value.TryGetProperty("contacts", out var contacts) && contacts.GetArrayLength() > 0
                    ? contacts[0].GetProperty("profile").GetProperty("name").GetString() ?? ""
                    : "";
                foreach (var message in messages.EnumerateArray())
                {
                    var externalId = message.GetProperty("id").GetString() ?? Guid.NewGuid().ToString("N");
                    var type = message.GetProperty("type").GetString() ?? "unknown";
                    await chatService.ReceiveWebhookAsync(new ReceiveWhatsAppWebhookCommand(
                        externalId, phoneNumberId, externalId,
                        message.GetProperty("from").GetString() ?? "", contactName, "Entrada", type,
                        WhatsAppMessageBody(message, type, "recebido"),
                        WhatsAppTimestamp(message), historicalField, payload), cancellationToken);
                }
            }

            JsonElement echoes;
            if (value.TryGetProperty("message_echoes", out echoes) ||
                value.TryGetProperty("smb_message_echoes", out echoes))
            {
                var echoContactName = value.TryGetProperty("contacts", out var echoContacts) &&
                                      echoContacts.GetArrayLength() > 0 &&
                                      echoContacts[0].TryGetProperty("profile", out var echoProfile) &&
                                      echoProfile.TryGetProperty("username", out var echoUsername)
                    ? echoUsername.GetString() ?? ""
                    : "";
                foreach (var message in echoes.EnumerateArray())
                {
                    var externalId = message.GetProperty("id").GetString() ?? Guid.NewGuid().ToString("N");
                    var type = message.GetProperty("type").GetString() ?? "unknown";
                    var contactPhone = message.TryGetProperty("to", out var recipient)
                        ? recipient.GetString() ?? ""
                        : message.TryGetProperty("from", out var sender) ? sender.GetString() ?? "" : "";
                    await chatService.ReceiveWebhookAsync(new ReceiveWhatsAppWebhookCommand(
                        $"echo:{externalId}", phoneNumberId, externalId,
                        contactPhone, echoContactName, "Saida", type,
                        WhatsAppMessageBody(message, type, "enviado pelo WhatsApp Business"),
                        WhatsAppTimestamp(message), historicalField, payload),
                        cancellationToken);
                }
            }

            if (value.TryGetProperty("history", out var historyChunks))
            {
                var businessPhone = metadata.ValueKind == JsonValueKind.Object &&
                                    metadata.TryGetProperty("display_phone_number", out var displayPhone)
                    ? new string((displayPhone.GetString() ?? "").Where(char.IsDigit).ToArray())
                    : "";
                foreach (var chunk in historyChunks.EnumerateArray())
                {
                    if (!chunk.TryGetProperty("threads", out var threads)) continue;
                    foreach (var thread in threads.EnumerateArray())
                    {
                        var contactPhone = thread.TryGetProperty("id", out var threadId) ? threadId.GetString() ?? "" : "";
                        var contactName = "";
                        if (thread.TryGetProperty("context", out var context))
                        {
                            if (context.TryGetProperty("wa_id", out var waId) && !string.IsNullOrWhiteSpace(waId.GetString()))
                                contactPhone = waId.GetString()!;
                            else if (string.IsNullOrWhiteSpace(contactPhone) &&
                                     context.TryGetProperty("user_id", out var userId))
                                contactPhone = userId.GetString() ?? "";
                            if (context.TryGetProperty("username", out var username))
                                contactName = username.GetString() ?? "";
                        }
                        if (!thread.TryGetProperty("messages", out var historyMessages)) continue;
                        foreach (var message in historyMessages.EnumerateArray())
                        {
                            var externalId = message.GetProperty("id").GetString() ?? Guid.NewGuid().ToString("N");
                            var type = message.GetProperty("type").GetString() ?? "unknown";
                            var from = message.TryGetProperty("from", out var fromElement)
                                ? new string((fromElement.GetString() ?? "").Where(char.IsDigit).ToArray())
                                : "";
                            var direction = !string.IsNullOrWhiteSpace(businessPhone) && from == businessPhone
                                ? "Saida"
                                : "Entrada";
                            await chatService.ReceiveWebhookAsync(new ReceiveWhatsAppWebhookCommand(
                                $"history:{externalId}", phoneNumberId, externalId, contactPhone, contactName,
                                direction, type, WhatsAppMessageBody(message, type, "importado"),
                                WhatsAppTimestamp(message), true, payload), cancellationToken);
                        }
                    }
                }
            }
        }
    return Results.Ok();
}).DisableAntiforgery();

operations.MapPost("", async (
    OperationsRequest request,
    HttpContext context,
    RealtimeBroker realtime,
    OperationsWorkspaceCache workspace,
    ClaimsPrincipal principal,
    IOperationsService service,
    IAgendaService agendaService,
    ISuggestionService suggestionService,
    ITaskService taskService,
    IChatService chatService,
    IInternalChatService internalChatService,
    ILocalAuthenticationService authentication,
    IAccessControlService accessControl,
    ServiceRequestRoutingService serviceRequestRouting,
    WaitingQueueContactService waitingQueueContact,
    CommercialFollowupService commercialFollowup,
    CancellationTaskService cancellationTasks,
    ReferralCommissionRulesService referralCommissionRules,
    CancellationToken cancellationToken) =>
{
    var identity = principal.ToIdentity();
    var actor = await accessControl.ResolveActorAsync(identity, cancellationToken);
    var taskBoard = context.Request.Headers["x-dontus-task-view"] == "board";
    if (request.Action?.Trim() == "refreshOperations")
    {
        context.Response.Headers.CacheControl = "no-store";
        var realtimeCursor = realtime.Cursor;
        var operationsCursor = realtime.OperationsCursor;
        // Only an active database listener can prove that no data changed.
        if (realtime.Available && context.Request.Headers["x-dontus-operations-cursor"] == operationsCursor)
        {
            context.Response.Headers["x-dontus-realtime-cursor"] = realtimeCursor;
            context.Response.Headers["x-dontus-operations-cursor"] = operationsCursor;
            return Results.NoContent();
        }
        var cached = await workspace.GetAsync(identity, actor, request.KnownWorkItemVersions, cancellationToken, taskBoard);
        context.Response.Headers["x-dontus-realtime-cursor"] = cached.Cursor;
        context.Response.Headers["x-dontus-operations-cursor"] = cached.OperationsCursor;
        return Results.Bytes(cached.Json, "application/json; charset=utf-8");
    }
    Guid? id = null;
    string? createdProtocol = null;

    switch (request.Action?.Trim())
    {
        case "sendCommercialAgendaFollowup":
            id = await commercialFollowup.SendAsync(new(request.Id ?? throw new DomainException("Card comercial obrigatório."),
                request.Version ?? 0, request.CommercialFollowupTrack ?? "", request.CommercialClientId, request.ProductVersion,
                request.Owner, request.AgendaId, request.ResponsibleUserId, request.StartsAt, request.Description, request.AgendaTypeId, request.CommercialObservation), actor, cancellationToken);
            break;
        case "contactWaitingQueue":
            id = await waitingQueueContact.ContactAsync(request.Id ?? throw new DomainException("Registro obrigatório."), request.Version ?? 0,
                request.ResponsibleUserId ?? throw new DomainException("Responsável obrigatório."), request.RouteTarget ?? "", request.QueueDestination, actor, cancellationToken);
            break;
        case "routeServiceRequest":
            id = await serviceRequestRouting.RouteAsync(request.Id ?? throw new DomainException("Chamado obrigatório."),
                request.Version ?? 0, request.RouteTarget ?? "", request.TaskDraft, actor, cancellationToken);
            break;
        case "createCustomer":
            id = await service.CreateCustomerAsync(new CreateCustomerCommand(
                request.LegalName ?? "",
                request.TradeName,
                request.DocumentMasked,
                request.Segment,
                request.Owner,
                request.CsOwner,
                request.ClinicsCount ?? 1,
                request.MonthlyRevenueCents ?? 0,
                request.Strategic ?? false,
                request.StrategicNetworkId,
                request.Status, request.Project, request.ProductVersion, request.DueDay,
                request.Server, request.PaymentMethod, request.InvoiceCompany, request.GraceDays,
                request.DueDays, request.Subscription, request.Email, request.Phone, request.Website,
                request.Notes, request.Address, request.City, request.State), actor, cancellationToken);
            break;

        case "updateCustomer":
            await service.UpdateCustomerAsync(new UpdateCustomerCommand(
                request.Id ?? throw new DomainException("Cliente obrigatório."),
                request.LegalName, request.TradeName, request.DocumentMasked, request.Segment,
                request.Owner, request.CsOwner, request.ClinicsCount, request.MonthlyRevenueCents,
                request.Strategic, request.StrategicNetworkId, request.Status, request.Project, request.ProductVersion,
                request.DueDay, request.Server, request.PaymentMethod, request.InvoiceCompany,
                request.GraceDays, request.DueDays, request.Subscription, request.Email,
                request.Phone, request.Website, request.Notes, request.Address, request.City,
                request.State, request.StrategicTrainingRequired, request.StrategicObservation, request.StrategicLeadId, request.StrategicLeadVersion), actor, cancellationToken);
            break;

        case "saveCustomerCatalog":
            id = await service.SaveCustomerCatalogAsync(request.Id, request.Catalog ?? "", request.Name ?? "", request.CatalogDescription, request.Active ?? true, actor, cancellationToken);
            break;

        case "saveReferralCommissionRules":
            {
                var revision = await referralCommissionRules.SaveAsync(request.CollaboratorId ?? throw new DomainException("Colaborador obrigatório."),
                    request.ReferralRules ?? [], actor, cancellationToken);
                return Results.Ok(new { ok = true, referralRulesRevision = revision, customerModule = await service.GetCustomerModuleAsync(actor, cancellationToken) });
            }
        case "copyReferralCommissionRules":
            {
                var revision = await referralCommissionRules.CopyAsync(request.CollaboratorId ?? throw new DomainException("Colaborador obrigatório."),
                    request.TargetCollaboratorIds ?? [], request.ReferralRulesRevision ?? "", actor, cancellationToken);
                return Results.Ok(new { ok = true, referralRulesRevision = revision, customerModule = await service.GetCustomerModuleAsync(actor, cancellationToken) });
            }

        case "deleteCustomerCatalog":
            await service.DeleteCustomerCatalogAsync(request.Id ?? throw new DomainException("Cadastro obrigatório."), actor, cancellationToken);
            break;

        case "saveNote":
            id = await service.SaveNoteAsync(request.Id, request.Title ?? "", request.Description, request.Color, request.Status, actor, cancellationToken, request.DepartmentId, request.CustomerCode, request.CustomerId);
            break;

        case "deleteNote":
            await service.DeleteNoteAsync(request.Id ?? throw new DomainException("Anotação obrigatória."), actor, cancellationToken);
            break;

        case "duplicateNote":
            id = await service.DuplicateNoteAsync(request.Id ?? throw new DomainException("Anotação obrigatória."), actor, cancellationToken);
            break;

        case "reorderNotes":
            await service.ReorderNotesAsync(request.NoteIds ?? [], actor, cancellationToken);
            break;

        case "createWorkItem":
            id = await service.CreateWorkItemAsync(new CreateWorkItemCommand(
                request.Module ?? "",
                request.RecordType ?? "",
                request.Title ?? "",
                request.CustomerId,
                request.CustomerName,
                request.Owner,
                request.Team,
                request.Priority,
                request.DueAt,
                request.SlaDueAt,
                request.AmountCents ?? 0,
                request.Description,
                request.Tags,
                request.OriginType,
                request.OriginId,
                request.Status), actor, cancellationToken);
            break;

        case "updateWorkItem":
            await service.UpdateWorkItemAsync(new UpdateWorkItemCommand(
                request.Id ?? throw new DomainException("ID obrigatório."),
                request.Title ?? "",
                request.Owner,
                request.AmountCents ?? 0,
                request.Description,
                request.RecordType,
                request.CustomerName,
                request.Version ?? 0,
                request.ResponsibleUserId,
                request.DistributionVersion,
                request.ExpectedNextResponsibleUserId), actor, cancellationToken);
            break;

        case "acknowledgeStrategicUnit":
            await service.AcknowledgeStrategicUnitAsync(request.Id ?? throw new DomainException("Rede obrigatória."),
                request.StrategicUnitId ?? throw new DomainException("Unidade obrigatória."), actor, cancellationToken);
            break;

        case "completeHrVacationPeriod":
            await service.CompleteHrVacationPeriodAsync(request.Id ?? throw new DomainException("Colaborador obrigatório."),
                request.EntitlementYear ?? throw new DomainException("Período aquisitivo obrigatório."), request.Version ?? 0, request.Description, actor, cancellationToken);
            break;

        case "deleteWorkItem":
            await service.DeleteWorkItemAsync(
                request.Id ?? throw new DomainException("ID obrigatório."), actor, cancellationToken);
            break;

        case "transitionWorkItem":
            await service.TransitionWorkItemAsync(new TransitionWorkItemCommand(
                request.Id ?? throw new DomainException("ID obrigatório."),
                request.NextStatus ?? "",
                request.Version ?? 0,
                request.Confirmed ?? false,
                request.BoardMove ?? false, request.Reason, request.NotifyPublicWin), actor, cancellationToken);
            break;

        case "createAppointment":
            id = await service.CreateAppointmentAsync(new CreateAppointmentCommand(
                request.Title ?? "",
                request.Kind,
                request.CustomerId,
                request.CustomerName,
                request.Owner ?? actor.DisplayName,
                request.Team,
                request.StartsAt ?? throw new DomainException("Início obrigatório."),
                request.EndsAt ?? throw new DomainException("Término obrigatório."),
                request.MeetingUrl), actor, cancellationToken);
            break;

        case "decideApproval":
            await service.DecideApprovalAsync(new DecideApprovalCommand(
                request.Id ?? throw new DomainException("ID obrigatório."),
                request.Decision ?? "",
                request.Justification), actor, cancellationToken);
            break;

        case "seedDemo":
            await service.SeedDemoAsync(actor, cancellationToken);
            break;

        case "createAccessUser":
            id = await accessControl.CreateUserAsync(new CreateAccessUserCommand(
                request.Email ?? "",
                request.DisplayName ?? "",
                request.Department ?? "",
                request.Active ?? true,
                request.GroupIds ?? []), actor, cancellationToken);
            break;

        case "updateAccessUser":
            await accessControl.UpdateUserAsync(new UpdateAccessUserCommand(
                request.Id ?? throw new DomainException("ID obrigatório."),
                request.Email ?? "",
                request.DisplayName ?? "",
                request.Department ?? "",
                request.Active ?? true,
                request.GroupIds ?? []), actor, cancellationToken);
            break;

        case "saveAgendaCalendar":
            id = await agendaService.SaveCalendarAsync(new SaveAgendaCalendarCommand(
                request.Id, request.Name ?? "", request.Description,
                request.DepartmentId ?? throw new DomainException("Setor obrigatório."), request.Active ?? true), actor, cancellationToken);
            break;

        case "saveAgendaType":
            id = await agendaService.SaveTypeAsync(new SaveAgendaTypeCommand(
                request.Id, request.Name ?? "", request.Description, request.Color, request.Active ?? true), actor, cancellationToken);
            break;

        case "saveAgendaStatus":
            id = await agendaService.SaveStatusAsync(new SaveAgendaStatusCommand(
                request.Id, request.Name ?? "", request.Description, request.Color, request.Active ?? true), actor, cancellationToken);
            break;

        case "deleteAgendaCalendar":
            await agendaService.DeleteCalendarAsync(request.Id ?? throw new DomainException("Agenda obrigatória."), actor, cancellationToken);
            break;

        case "deleteAgendaType":
            await agendaService.DeleteTypeAsync(request.Id ?? throw new DomainException("Tipo obrigatório."), actor, cancellationToken);
            break;

        case "deleteAgendaStatus":
            await agendaService.DeleteStatusAsync(request.Id ?? throw new DomainException("Status obrigatório."), actor, cancellationToken);
            break;

        case "createAgendaCommitment":
            var commitments = await agendaService.CreateCommitmentAsync(new CreateAgendaCommitmentCommand(
                request.AgendaId ?? throw new DomainException("Agenda obrigatória."),
                request.AgendaTypeId ?? throw new DomainException("Tipo obrigatório."),
                request.AgendaStatusId ?? throw new DomainException("Status obrigatório."),
                request.ResponsibleUserId ?? throw new DomainException("Responsável obrigatório."),
                request.Title ?? "", request.Description,
                request.StartsAt ?? throw new DomainException("Início obrigatório."),
                request.EndsAt ?? throw new DomainException("Término obrigatório."),
                request.ParticipantUserIds, request.Recurrence, request.RecurrenceDates), actor, cancellationToken);
            id = commitments.FirstOrDefault();
            break;

        case "updateAgendaCommitment":
            await agendaService.UpdateCommitmentAsync(new UpdateAgendaCommitmentCommand(
                request.Id ?? throw new DomainException("Compromisso obrigatório."),
                request.AgendaId ?? throw new DomainException("Agenda obrigatória."),
                request.AgendaTypeId ?? throw new DomainException("Tipo obrigatório."),
                request.AgendaStatusId ?? throw new DomainException("Status obrigatório."),
                request.ResponsibleUserId ?? throw new DomainException("Responsável obrigatório."),
                request.Title ?? "", request.Description,
                request.StartsAt ?? throw new DomainException("Início obrigatório."),
                request.EndsAt ?? throw new DomainException("Término obrigatório."), request.ParticipantUserIds), actor, cancellationToken);
            break;

        case "changeAgendaCommitmentStatus":
            await agendaService.ChangeCommitmentStatusAsync(new ChangeAgendaCommitmentStatusCommand(
                request.Id ?? throw new DomainException("Compromisso obrigatório."),
                request.AgendaStatusId ?? throw new DomainException("Status obrigatório.")), actor, cancellationToken);
            break;

        case "assignAgendaCommitment":
            await agendaService.AssignCommitmentAsync(new AssignAgendaCommitmentCommand(
                request.Id ?? throw new DomainException("Compromisso obrigatório."),
                request.ResponsibleUserId ?? throw new DomainException("Responsável obrigatório.")), actor, cancellationToken);
            break;

        case "deleteAgendaCommitment":
        case "deleteAgendaCommitmentSeries":
            await agendaService.DeleteCommitmentAsync(request.Id ?? throw new DomainException("Compromisso obrigatório."), actor, cancellationToken, deleteSeries: request.Action == "deleteAgendaCommitmentSeries");
            break;

        case "saveSuggestionPriority":
            id = await suggestionService.SavePriorityAsync(new SaveSuggestionPriorityCommand(
                request.Id, request.Name ?? "", request.Description, request.Color, request.DisplayOrder ?? 0, request.Active ?? true), actor, cancellationToken);
            break;

        case "saveSuggestionStatus":
            id = await suggestionService.SaveStatusAsync(new SaveSuggestionStatusCommand(
                request.Id, request.Name ?? "", request.Description, request.KanbanColumn, request.Color, request.DisplayOrder ?? 0,
                request.IsInitial ?? false, request.Active ?? true), actor, cancellationToken);
            break;

        case "deleteSuggestionPriority":
            await suggestionService.DeletePriorityAsync(
                request.Id ?? throw new DomainException("Prioridade obrigatória."), actor, cancellationToken);
            break;

        case "deleteSuggestionStatus":
            await suggestionService.DeleteStatusAsync(
                request.Id ?? throw new DomainException("Status obrigatório."), actor, cancellationToken);
            break;

        case "createSuggestion":
            var createdSuggestion = await suggestionService.CreateSuggestionAsync(new CreateSuggestionCommand(
                request.Name ?? "", request.Description, request.CustomerId,
                request.PriorityId ?? throw new DomainException("Prioridade obrigatória."),
                request.StrategicClient ?? false, request.CancellationRisk ?? false), actor, cancellationToken);
            id = createdSuggestion.Id;
            createdProtocol = createdSuggestion.Protocol;
            break;

        case "updateSuggestion":
            await suggestionService.UpdateSuggestionAsync(new UpdateSuggestionCommand(
                request.Id ?? throw new DomainException("Sugestão obrigatória."),
                request.Name ?? "", request.Description, request.CustomerId,
                request.PriorityId ?? throw new DomainException("Prioridade obrigatória."),
                request.StrategicClient ?? false, request.CancellationRisk ?? false,
                request.Version ?? 0), actor, cancellationToken);
            break;

        case "changeSuggestionStatus":
            await suggestionService.ChangeStatusAsync(new ChangeSuggestionStatusCommand(
                request.Id ?? throw new DomainException("Sugestão obrigatória."),
                request.StatusId ?? throw new DomainException("Status obrigatório."),
                request.Version ?? 0), actor, cancellationToken);
            break;

        case "changeSuggestionPriority":
            await suggestionService.ChangePriorityAsync(new ChangeSuggestionPriorityCommand(
                request.Id ?? throw new DomainException("Sugestão obrigatória."),
                request.PriorityId ?? throw new DomainException("Prioridade obrigatória."),
                request.Version ?? 0), actor, cancellationToken);
            break;

        case "addSuggestionComment":
            id = await suggestionService.AddCommentAsync(new AddSuggestionCommentCommand(
                request.Id ?? throw new DomainException("Sugestão obrigatória."), request.Body ?? ""), actor, cancellationToken);
            break;

        case "updateSuggestionComment":
            await suggestionService.UpdateCommentAsync(new UpdateSuggestionCommentCommand(
                request.Id ?? throw new DomainException("Comentário obrigatório."), request.Body ?? ""), actor, cancellationToken);
            break;

        case "deleteSuggestionAttachment":
            await suggestionService.DeleteAttachmentAsync(request.Id ?? throw new DomainException("Anexo obrigatório."), actor, cancellationToken);
            break;
        case "deleteSuggestion":
            await suggestionService.DeleteSuggestionAsync(
                request.Id ?? throw new DomainException("Sugestão obrigatória."), actor, cancellationToken);
            break;

        case "createEmployee":
            var createdEmployee = await accessControl.CreateEmployeeAsync(new CreateEmployeeCommand(
                request.DisplayName ?? "",
                request.Email ?? "",
                request.BirthDate,
                request.StartedAt,
                request.DepartmentIds ?? (request.DepartmentId is { } employeeDepartmentId ? [employeeDepartmentId] : []),
                request.EmployeeLevelId ?? throw new DomainException("Nível obrigatório."),
                request.PhotoDataUrl, request.JobTitle, request.IsCoordinator ?? false,
                request.SubordinateUserIds, request.GroupIds, request.AgendaDepartmentIds, request.FullAccess ?? false, request.AgendaCalendarIds, request.AccessSchedule), actor, cancellationToken);
            id = createdEmployee.Id;
            break;

        case "resetEmployeePassword":
            await authentication.ResetEmployeePasswordAsync(
                request.Id ?? throw new DomainException("Colaborador obrigatório."), actor, cancellationToken);
            break;

        case "updateEmployee":
            await accessControl.UpdateEmployeeAsync(new UpdateEmployeeCommand(
                request.Id ?? throw new DomainException("Colaborador obrigatório."),
                request.DisplayName ?? "", request.Email ?? "", request.BirthDate, request.StartedAt,
                request.DepartmentIds ?? (request.DepartmentId is { } departmentId ? [departmentId] : []),
                request.EmployeeLevelId ?? throw new DomainException("Nível obrigatório."),
                request.PhotoDataUrl, request.JobTitle, request.IsCoordinator ?? false,
                request.SubordinateUserIds, request.Active ?? true, request.GroupIds, request.AgendaDepartmentIds, request.FullAccess ?? false, request.AgendaCalendarIds, request.AccessSchedule), actor, cancellationToken);
            break;

        case "deleteEmployee":
            await accessControl.DeleteEmployeeAsync(request.Id ?? throw new DomainException("Colaborador obrigatório."), actor, cancellationToken);
            break;

        case "saveEmployeeDepartment":
            id = await accessControl.SaveEmployeeDepartmentAsync(
                new SaveEmployeeDepartmentCommand(request.Id, request.Name ?? "", request.Description, request.Active ?? true, request.CoordinatorUserIds, request.ApproverUserId), actor, cancellationToken);
            break;

        case "saveEmployeeLevel":
            id = await accessControl.SaveEmployeeLevelAsync(
                new SaveEmployeeLevelCommand(request.Id, request.Name ?? "", request.Description, request.Active ?? true), actor, cancellationToken);
            break;

        case "deleteEmployeeDepartment":
            await accessControl.DeleteEmployeeDepartmentAsync(request.Id ?? throw new DomainException("Setor obrigatório."), actor, cancellationToken);
            break;

        case "deleteEmployeeLevel":
            await accessControl.DeleteEmployeeLevelAsync(request.Id ?? throw new DomainException("Nível obrigatório."), actor, cancellationToken);
            break;

        case "createAccessGroup":
            id = await accessControl.CreateGroupAsync(new CreateAccessGroupCommand(
                request.Name ?? "",
                request.GroupDescription ?? "",
                request.Active ?? true), actor, cancellationToken);
            if (request.Permissions is { Count: > 0 })
                await accessControl.UpdateGroupAsync(new UpdateAccessGroupCommand(
                    id.Value,
                    request.Name ?? "",
                    request.GroupDescription ?? "",
                    request.Active ?? true,
                    request.Permissions), actor, cancellationToken);
            break;

        case "updateAccessGroup":
            await accessControl.UpdateGroupAsync(new UpdateAccessGroupCommand(
                request.Id ?? throw new DomainException("ID obrigatório."),
                request.Name ?? "",
                request.GroupDescription ?? "",
                request.Active ?? true,
                request.Permissions ?? []), actor, cancellationToken);
            break;

        case "deleteAccessGroup":
            await accessControl.DeleteGroupAsync(request.Id ?? throw new DomainException("Grupo obrigatório."), actor, cancellationToken);
            break;

        case "createTask":
            var createdTask = await taskService.CreateAsync(new CreateCorporateTaskCommand(
                request.Title ?? "", request.Description ?? "",
                request.TypeId ?? throw new DomainException("Tipo obrigatório."),
                request.PriorityId, request.StatusId,
                request.SourceDepartmentId ?? throw new DomainException("Setor de origem obrigatório."),
                request.CurrentDepartmentId ?? throw new DomainException("Setor atual obrigatório."),
                request.AssigneeUserId, request.CustomerId, request.CustomerCode,
                request.CustomerName, request.ClientWhatsApp ?? "", request.ExternalLink, request.InternalNotes,
                request.DueAt, request.SlaPolicyId, request.CancellationRequest ?? false,
                request.ParticipantUserIds, request.AttachmentLinks), actor, cancellationToken);
            id = createdTask.Id;
            createdProtocol = createdTask.Protocol;
            break;

        case "createCancellationTask":
            var cancellationTask = await cancellationTasks.CreateAsync(
                request.Id ?? throw new DomainException("Cancelamento obrigatório."),
                request.Version ?? throw new DomainException("Versão do cancelamento obrigatória."),
                request.TaskCreationId ?? throw new DomainException("Identificação da criação de tarefa obrigatória."),
                request.TaskDraft ?? throw new DomainException("Preencha os dados da tarefa."), actor, cancellationToken);
            id = cancellationTask.Id;
            createdProtocol = cancellationTask.Protocol;
            break;

        case "requestTaskApproval":
        case "changeTaskStatus":
            await taskService.ChangeStatusAsync(new ChangeTaskStatusCommand(
                request.TaskId ?? request.Id ?? throw new DomainException("Tarefa obrigatória."),
                request.StatusId ?? throw new DomainException("Status obrigatório."),
                request.Justification, request.Version ?? 0, request.Action == "requestTaskApproval"), actor, cancellationToken);
            break;

        case "changeTaskPriority":
            await taskService.ChangePriorityAsync(new ChangeTaskPriorityCommand(
                request.TaskId ?? request.Id ?? throw new DomainException("Tarefa obrigatória."),
                request.PriorityId ?? throw new DomainException("Prioridade obrigatória."),
                request.Version ?? 0), actor, cancellationToken);
            break;

        case "generateTaskPriority":
            await taskService.GeneratePriorityAlertAsync(request.TaskId ?? request.Id ?? throw new DomainException("Tarefa obrigatória."), request.Version ?? 0, actor, cancellationToken);
            break;

        case "changeTaskSla":
            await taskService.ChangeSlaAsync(new ChangeTaskSlaCommand(
                request.TaskId ?? request.Id ?? throw new DomainException("Tarefa obrigatória."),
                request.SlaPolicyId, request.Version ?? 0), actor, cancellationToken);
            break;

        case "transferTask":
            await taskService.TransferAsync(new TransferTaskCommand(
                request.TaskId ?? request.Id ?? throw new DomainException("Tarefa obrigatória."),
                request.DepartmentId ?? throw new DomainException("Setor de destino obrigatório."),
                request.AssigneeUserId, request.Reason ?? "", request.RecalculateSla ?? true,
                request.Version ?? 0), actor, cancellationToken);
            break;

        case "assignTask":
            await taskService.AssignAsync(new AssignTaskCommand(
                request.TaskId ?? request.Id ?? throw new DomainException("Tarefa obrigatória."),
                request.AssigneeUserId, request.Version ?? 0), actor, cancellationToken);
            break;

        case "updateTaskDetails":
            await taskService.UpdateDetailsAsync(new UpdateTaskDetailsCommand(
                request.TaskId ?? throw new DomainException("Tarefa obrigatória."),
                request.TaskDetailField ?? "", request.Description, request.DueAt,
                request.Version ?? 0), actor, cancellationToken);
            break;

        case "sendTaskToDevelopment":
            await taskService.SendToDevelopmentAsync(new SendTaskToDevelopmentCommand(
                request.TaskId ?? throw new DomainException("Tarefa obrigatória."),
                request.DevelopmentVersionId ?? throw new DomainException("Selecione a versão."),
                request.AssigneeUserId, request.DevelopmentStage,
                request.Version ?? 0), actor, cancellationToken);
            id = request.TaskId;
            break;

        case "changeTaskDevelopmentVersion":
            await taskService.ChangeDevelopmentVersionAsync(new ChangeTaskDevelopmentVersionCommand(
                request.TaskId ?? throw new DomainException("Tarefa obrigatória."),
                request.DevelopmentVersionId ?? throw new DomainException("Selecione a versão."),
                request.Version ?? 0), actor, cancellationToken);
            id = request.TaskId;
            break;

        case "removeTaskFromDevelopment":
            await taskService.RemoveFromDevelopmentAsync(new RemoveTaskFromDevelopmentCommand(
                request.TaskId ?? throw new DomainException("Tarefa obrigatória."),
                request.Version ?? 0), actor, cancellationToken);
            id = request.TaskId;
            break;

        case "moveDevelopmentTasks":
            await taskService.MoveDevelopmentTasksAsync(new MoveDevelopmentTasksCommand(
                request.DevelopmentVersionId ?? throw new DomainException("Selecione a versão de origem."),
                request.TargetVersionId ?? throw new DomainException("Selecione a versão de destino.")),
                actor, cancellationToken);
            break;

        case "completeDevelopmentVersion":
            await taskService.CompleteDevelopmentVersionAsync(new CompleteDevelopmentVersionCommand(
                request.DevelopmentVersionId ?? throw new DomainException("Selecione a versão.")),
                actor, cancellationToken);
            break;

        case "moveTaskDevelopment":
            await taskService.MoveDevelopmentAsync(new MoveTaskDevelopmentCommand(
                request.TaskId ?? throw new DomainException("Tarefa obrigatória."),
                request.DevelopmentStage ?? "",
                request.Version ?? 0), actor, cancellationToken);
            break;

        case "updateTask":
            await taskService.UpdateAsync(new UpdateCorporateTaskCommand(
                request.TaskId ?? request.Id ?? throw new DomainException("Tarefa obrigatória."),
                request.Title ?? "", request.Description ?? "",
                request.TypeId ?? throw new DomainException("Tipo obrigatório."),
                request.CustomerId, request.CustomerCode, request.CustomerName,
                request.ClientWhatsApp ?? "", request.CancellationRequest ?? false,
                request.ParticipantUserIds, request.Version ?? 0), actor, cancellationToken);
            break;

        case "deleteTask":
            await taskService.DeleteAsync(new DeleteCorporateTaskCommand(
                request.TaskId ?? request.Id ?? throw new DomainException("Tarefa obrigatória."),
                request.Version ?? 0), actor, cancellationToken);
            break;

        case "saveNotice":
            id = await service.SaveNoticeAsync(
                request.Id, request.Title ?? "", request.Body ?? "",
                request.NoticeType ?? "Informativo", request.NoticeKind ?? "Aviso",
                request.Audience ?? "Todos", request.TargetUserId,
                request.EventAt, request.ExpiresAt, request.ImageDataUrl,
                request.Active ?? true, actor, cancellationToken);
            break;

        case "deleteNotice":
            await service.DeleteNoticeAsync(
                request.Id ?? throw new DomainException("Aviso obrigatório."), actor, cancellationToken);
            break;

        case "markNoticeRead":
            await service.MarkNoticeReadAsync(
                request.Id ?? throw new DomainException("Aviso obrigatório."), actor, cancellationToken);
            break;

        case "markNoticeViewed":
            await service.MarkNoticeViewedAsync(
                request.Id ?? throw new DomainException("Aviso obrigatório."), actor, cancellationToken);
            break;

        case "addTaskComment":
            id = await taskService.AddCommentAsync(new AddTaskCommentCommand(
                request.TaskId ?? request.Id ?? throw new DomainException("Tarefa obrigatória."),
                request.Body ?? "", request.MentionedUserIds, request.CommentHasAttachments ?? false, request.CommentAttachmentCount ?? 0), actor, cancellationToken);
            break;

        case "publishTaskComment":
            await taskService.PublishCommentAsync(
                request.TaskId ?? throw new DomainException("Tarefa obrigatória."),
                request.Id ?? throw new DomainException("Comentário obrigatório."), actor, cancellationToken);
            break;

        case "updateTaskComment":
            await taskService.UpdateCommentAsync(new UpdateTaskCommentCommand(
                request.TaskId ?? throw new DomainException("Tarefa obrigatória."),
                request.Id ?? throw new DomainException("Comentário obrigatório."),
                request.Body ?? ""), actor, cancellationToken);
            break;

        case "communicateWithClient":
            await taskService.CommunicateWithClientAsync(new ClientCommunicationCommand(
                request.TaskId ?? request.Id ?? throw new DomainException("Tarefa obrigatória."),
                request.ClientAction ?? "", request.Channel ?? "Interno", request.Message ?? ""), actor, cancellationToken);
            break;

        case "saveTaskDepartment":
            id = await taskService.SaveDepartmentAsync(new SaveTaskDepartmentCommand(
                request.Id, request.Name ?? "", request.CatalogDescription ?? "", request.Active ?? true,
                request.RequiresAssigneeOnTransfer ?? false, request.CoordinatorUserIds ?? [], request.ApproverUserId), actor, cancellationToken);
            break;

        case "saveTaskPriority":
            id = await taskService.SavePriorityAsync(new SaveTaskPriorityCommand(
                request.Id, request.Name ?? "", request.SeverityOrder ?? 0, request.Color ?? "#64748b",
                request.DefaultDueMinutes, request.Active ?? true), actor, cancellationToken);
            break;

        case "saveTaskStatus":
            id = await taskService.SaveStatusAsync(new SaveTaskStatusCommand(
                request.Id, request.Name ?? "", request.DepartmentId, request.DisplayOrder ?? 0,
                request.KanbanColumn ?? request.Name ?? "", request.IsInitial ?? false, request.IsFinal ?? false,
                request.AcceptsNewTasks ?? true, request.ManualMovement ?? true,
                request.RequiresJustification ?? false, request.Active ?? true), actor, cancellationToken);
            break;

        case "saveTaskSla":
            id = await taskService.SaveSlaPolicyAsync(new SaveTaskSlaPolicyCommand(
                request.Id, request.Name ?? "", request.DepartmentId ?? throw new DomainException("Setor obrigatório."),
                request.TypeId, request.PriorityId, request.FirstResponseMinutes ?? 0,
                request.ServiceStartMinutes ?? 0, request.CompletionMinutes ?? 0,
                request.BusinessDays ?? [1, 2, 3, 4, 5], request.BusinessStart ?? "08:00",
                request.BusinessEnd ?? "18:00", request.AlertBeforeMinutes ?? 60,
                request.EscalationMinutes ?? 0, request.RecalculateSla ?? true,
                request.PauseStatusIds ?? [], request.Active ?? true), actor, cancellationToken);
            break;

        case "saveTaskType":
            id = await taskService.SaveTypeAsync(new SaveTaskTypeCommand(
                request.Id, request.Name ?? "", request.CatalogDescription ?? "", request.DefaultPriorityId,
                request.DefaultSlaPolicyId, request.InitialStatusId ?? throw new DomainException("Status inicial obrigatório."),
                request.DepartmentIds ?? [], request.AllowedStatusIds ?? [], request.Active ?? true), actor, cancellationToken);
            break;

        case "saveTaskCollaborator":
            await taskService.SaveCollaboratorAsync(new SaveTaskCollaboratorCommand(
                request.UserId ?? throw new DomainException("Colaborador obrigatório."),
                request.Phone ?? "", request.JobTitle ?? "", request.Active ?? true,
                request.DepartmentIds ?? [], request.CoordinatorDepartmentIds ?? []), actor, cancellationToken);
            break;

        case "deleteTaskCatalog":
            await taskService.DeleteCatalogEntryAsync(
                request.Catalog ?? throw new DomainException("Cadastro obrigatório."),
                request.Id ?? request.UserId ?? throw new DomainException("Registro obrigatório."), actor, cancellationToken);
            break;

        case "createTaskCollaborator":
            id = await taskService.CreateCollaboratorAsync(new CreateTaskCollaboratorCommand(
                request.DisplayName ?? "", request.Email ?? "", request.Phone ?? "",
                request.JobTitle ?? "", request.Active ?? true, request.DepartmentIds ?? [],
                request.CoordinatorDepartmentIds ?? []), actor, cancellationToken);
            break;

        case "markTaskNotificationRead":
            await taskService.MarkNotificationReadAsync(
                request.NotificationId ?? throw new DomainException("Notificação obrigatória."), actor, cancellationToken);
            break;

        case "createInternalChatRoom":
            id = await internalChatService.CreateRoomAsync(new CreateInternalChatRoomCommand(
                request.Name, request.PhotoDataUrl, request.IsGroup ?? false, request.MemberUserIds), actor, cancellationToken);
            break;

        case "editInternalChatMessage":
            await internalChatService.EditMessageAsync(new(request.RoomId ?? throw new DomainException("Conversa obrigatória."), request.Id ?? throw new DomainException("Mensagem obrigatória."), request.Body ?? "", request.Version ?? 0), actor, cancellationToken);
            break;
        case "deleteInternalChatMessage":
            await internalChatService.DeleteMessageAsync(new(request.RoomId ?? throw new DomainException("Conversa obrigatória."), request.Id ?? throw new DomainException("Mensagem obrigatória."), request.Version ?? 0), actor, cancellationToken);
            break;
        case "sendInternalChatMessage":
            id = await internalChatService.SendMessageAsync(new SendInternalChatMessageCommand(
                request.RoomId ?? throw new DomainException("Conversa obrigatória."),
                request.Body, request.MessageType, request.ReplyToMessageId, request.Mentions), actor, cancellationToken);
            break;

        case "createInternalChatPoll":
            id = await internalChatService.CreatePollAsync(new CreateInternalChatPollCommand(
                request.RoomId ?? throw new DomainException("Grupo obrigatório."), request.PollQuestion, request.PollOptions, request.ReplyToMessageId), actor, cancellationToken);
            break;

        case "voteInternalChatPoll":
            await internalChatService.VotePollAsync(new VoteInternalChatPollCommand(
                request.RoomId ?? throw new DomainException("Grupo obrigatório."),
                request.Id ?? throw new DomainException("Enquete obrigatória."),
                request.PollOptionIndex ?? throw new DomainException("Opção obrigatória.")), actor, cancellationToken);
            break;

        case "setInternalChatMessageReaction":
            await internalChatService.SetMessageReactionAsync(new(request.RoomId ?? throw new DomainException("Conversa obrigatória."),
                request.Id ?? throw new DomainException("Mensagem obrigatória."), request.Emoji ?? "", request.Reacted ?? true), actor, cancellationToken);
            break;
        case "setInternalChatMessagePinned":
            await internalChatService.SetMessagePinnedAsync(new SetInternalChatMessagePinnedCommand(
                request.RoomId ?? throw new DomainException("Grupo obrigatório."),
                request.Id ?? throw new DomainException("Mensagem obrigatória."),
                request.Pinned ?? true), actor, cancellationToken);
            break;

        case "setInternalChatRoomMuted":
            await internalChatService.SetMutedAsync(new SetInternalChatRoomMutedCommand(
                request.RoomId ?? throw new DomainException("Conversa obrigatória."), request.Muted ?? true), actor, cancellationToken);
            break;

        case "setInternalChatRoomArchived":
            await internalChatService.SetArchivedAsync(new SetInternalChatRoomArchivedCommand(
                request.RoomId ?? throw new DomainException("Conversa obrigatória."), request.Archived ?? true), actor, cancellationToken);
            break;

        case "markInternalChatRoomRead":
            await internalChatService.MarkReadAsync(new MarkInternalChatRoomReadCommand(
                request.RoomId ?? throw new DomainException("Conversa obrigatória."), request.ReadThroughMessageId), actor, cancellationToken);
            break;

        case "addInternalChatMembers":
        case "removeInternalChatMember":
        case "leaveInternalChatGroup":
            await internalChatService.ChangeMembersAsync(new ChangeInternalChatMembersCommand(
                request.RoomId ?? throw new DomainException("Grupo obrigatório."),
                request.Action == "addInternalChatMembers" ? request.MemberUserIds : null,
                request.Action == "removeInternalChatMember" ? request.Id : null,
                request.Action == "leaveInternalChatGroup"), actor, cancellationToken);
            break;

        case "updateInternalChatGroup":
            await internalChatService.UpdateGroupAsync(new UpdateInternalChatGroupCommand(
                request.RoomId ?? throw new DomainException("Grupo obrigatório."), request.Name, request.PhotoDataUrl), actor, cancellationToken);
            break;

        case "createChatConversation":
            id = await chatService.CreateConversationAsync(new CreateChatConversationCommand(
                request.ContactName ?? "", request.Phone ?? "", request.Email ?? "", request.CustomerId,
                request.CompanyName ?? "", request.ChannelId ?? throw new DomainException("Canal obrigatório."),
                request.QueueId, request.AssigneeUserId, request.Subject ?? "", request.Priority ?? "Normal",
                request.InitialMessage, request.IsGroup ?? false, request.GroupName,
                request.GroupParticipants), actor, cancellationToken);
            break;

        case "sendChatMessage":
            id = await chatService.SendMessageAsync(new SendChatMessageCommand(
                request.ConversationId ?? throw new DomainException("Conversa obrigatória."),
                request.Body ?? "", request.Internal ?? false, request.ReplyToMessageId), actor, cancellationToken);
            break;

        case "updateChatConversation":
            await chatService.UpdateConversationAsync(new UpdateChatConversationCommand(
                request.ConversationId ?? throw new DomainException("Conversa obrigatória."),
                request.Status, request.Priority, request.Favorite, request.MarkRead, request.Subject,
                request.SatisfactionScore, request.SatisfactionComment, request.Version ?? 0), actor, cancellationToken);
            break;

        case "assignChatConversation":
            await chatService.AssignAsync(new AssignChatConversationCommand(
                request.ConversationId ?? throw new DomainException("Conversa obrigatória."),
                request.AssigneeUserId, request.QueueId, request.Version ?? 0), actor, cancellationToken);
            break;

        case "transferChatConversation":
            await chatService.TransferAsync(new TransferChatConversationCommand(
                request.ConversationId ?? throw new DomainException("Conversa obrigatória."),
                request.ToDepartmentId ?? throw new DomainException("Setor de destino obrigatório."),
                request.ToChannelId ?? throw new DomainException("Canal de destino obrigatório."),
                request.ToQueueId ?? throw new DomainException("Fila de destino obrigatória."),
                request.AssigneeUserId, request.Reason ?? "", request.Version ?? 0), actor, cancellationToken);
            break;

        case "batchCloseChatConversations":
            await chatService.BatchCloseAsync(new BatchCloseChatConversationsCommand(
                request.ConversationIds ?? []), actor, cancellationToken);
            break;

        case "saveChatQueue":
            id = await chatService.SaveQueueAsync(new SaveChatQueueCommand(
                request.Id, request.Name ?? "", request.CatalogDescription ?? "",
                request.DepartmentId ?? throw new DomainException("Setor obrigatório."),
                request.DistributionStrategy ?? "Manual", request.Active ?? true), actor, cancellationToken);
            break;

        case "saveChatChannel":
            id = await chatService.SaveChannelAsync(new SaveChatChannelCommand(
                request.Id, request.Name ?? "", request.ChannelType ?? "Interno",
                request.DepartmentId ?? throw new DomainException("Setor obrigatório."),
                request.QueueId, request.AssigneeUserId, request.Active ?? true,
                request.AiEnabled ?? false, request.AllowTransfer ?? true, request.AutoCreateTask ?? false,
                request.GreetingMessage ?? "", request.AwayMessage ?? "",
                request.SendClosingMessage ?? false, request.ClosingMessage ?? ""), actor, cancellationToken);
            break;

        case "saveChatWhatsAppNumber":
            id = await chatService.SaveWhatsAppNumberAsync(new SaveChatWhatsAppNumberCommand(
                request.Id, request.ChannelId ?? throw new DomainException("Canal obrigatório."),
                request.DepartmentId ?? throw new DomainException("Setor obrigatório."),
                request.InternalName ?? "", request.DisplayName ?? "", request.Phone ?? "",
                request.PhoneNumberId ?? "", request.WabaId ?? "", request.BusinessManagerId ?? "",
                request.ConnectionMode ?? "Coexistence", request.MetaAppId ?? "",
                request.EmbeddedSignupConfigId ?? "",
                request.AccessToken, request.VerifyToken, request.AppSecret, request.ApiVersion ?? "v23.0",
                request.Active ?? true), actor, cancellationToken);
            break;

        case "completeChatWhatsAppCoexistence":
            id = await chatService.CompleteWhatsAppCoexistenceAsync(
                new CompleteWhatsAppCoexistenceCommand(
                    request.Id ?? throw new DomainException("Número WhatsApp obrigatório."),
                    request.AuthorizationCode ?? "",
                    request.WabaId ?? ""),
                actor,
                cancellationToken);
            break;

        case "retryChatWhatsAppCoexistence":
            id = await chatService.RetryWhatsAppCoexistenceAsync(
                request.Id ?? throw new DomainException("Número WhatsApp obrigatório."),
                actor,
                cancellationToken);
            break;

        case "saveChatTag":
            id = await chatService.SaveTagAsync(new SaveChatTagCommand(
                request.Id, request.Name ?? "", request.Color ?? "#2563eb",
                request.DepartmentId, request.Active ?? true), actor, cancellationToken);
            break;

        case "saveChatQuickReply":
            id = await chatService.SaveQuickReplyAsync(new SaveChatQuickReplyCommand(
                request.Id, request.Shortcut ?? "", request.Title ?? "", request.Body ?? "",
                request.DepartmentId, request.Active ?? true), actor, cancellationToken);
            break;

        case "setChatTag":
            await chatService.SetTagAsync(new SetChatTagCommand(
                request.ConversationId ?? throw new DomainException("Conversa obrigatória."),
                request.TagId ?? throw new DomainException("Etiqueta obrigatória."),
                request.Remove ?? false), actor, cancellationToken);
            break;

        default:
            throw new DomainException("A operação solicitada não é suportada.");
    }

    // Chat commands only need the chat projection; rebuilding every module here
    // can time out after a message has already been persisted.
    if (request.Action?.Contains("InternalChat", StringComparison.Ordinal) == true)
        return Results.Ok(new
        {
            ok = true,
            id,
            internalChatModule = await internalChatService.GetModuleAsync(actor, cancellationToken,
            roomId: request.Action == "createInternalChatRoom" ? id : request.RoomId,
            changedMessageId: request.Action == "sendInternalChatMessage" && request.ChatMessageDelta ? id : null)
        });
    if (request.Action?.Contains("Chat", StringComparison.Ordinal) == true
        || request.Action is "completeWhatsAppCoexistence" or "retryWhatsAppCoexistence")
        return Results.Ok(new { ok = true, id });
    if (request.Action is "markNoticeViewed" or "markNoticeRead")
        return Results.Ok(new { ok = true, noticesModule = await service.GetNoticesModuleAsync(actor, cancellationToken) });
    if (request is { Action: "changeTaskStatus", TaskBoardMove: true, TaskId: { } movedTaskId } && actor.HasPermission("tasks", "view"))
    {
        var slice = await taskService.GetTaskSliceAsync(movedTaskId, actor, cancellationToken);
        return Results.Ok(new
        {
            ok = true,
            taskBoardChange = new { taskId = movedTaskId, task = slice.Tasks.FirstOrDefault(), notifications = slice.Notifications },
        });
    }

    if ((request.Action is "createTask" or "updateTask" or "updateTaskDetails" or "moveTaskDevelopment" or "sendTaskToDevelopment" or "changeTaskDevelopmentVersion" or "removeTaskFromDevelopment" or "moveDevelopmentTasks" or "completeDevelopmentVersion" or "deleteTask" or "changeTaskStatus" or "requestTaskApproval"
        or "generateTaskPriority" or "changeTaskPriority" or "changeTaskSla" or "transferTask" or "assignTask"
        or "addTaskComment" or "publishTaskComment" or "updateTaskComment" or "communicateWithClient" or "markTaskNotificationRead")
        && actor.HasPermission("tasks", "view"))
    {
        // A task mutation does not require rebuilding chats, calendars or administrative data.
        var result = new Dictionary<string, object?>
        {
            ["ok"] = true,
            ["id"] = id,
            ["createdProtocol"] = createdProtocol,
            ["taskModule"] = taskBoard ? await taskService.GetBoardIndexAsync(actor, cancellationToken) : await taskService.GetModuleAsync(actor, cancellationToken)
        };
        if (request.Action == "communicateWithClient" && actor.HasPermission("notices", "view"))
            result["noticesModule"] = await service.GetNoticesModuleAsync(actor, cancellationToken);
        if (request.Action is "createTask" or "updateTask" or "deleteTask" or "changeTaskStatus" or "requestTaskApproval")
        {
            // Keep customer open-task protocols current when links or completion change.
            var changed = await service.GetSnapshotAsync(actor, cancellationToken, includeWorkspaceDetails: false, knownWorkItemVersions: request.KnownWorkItemVersions);
            result["customers"] = changed.Customers;
        }
        return id.HasValue ? Results.Json(result, statusCode: StatusCodes.Status201Created) : Results.Ok(result);
    }
    if ((request.Action is "addSuggestionComment" or "updateSuggestionComment" or "deleteSuggestionAttachment") && actor.HasPermission("suggestions", "view"))
        return Results.Ok(new { ok = true, id, suggestionModule = await suggestionService.GetModuleAsync(actor, cancellationToken) });
    if (request.Action is "createWorkItem" or "updateWorkItem" or "transitionWorkItem" or "deleteWorkItem" or "acknowledgeStrategicUnit" or "sendCommercialAgendaFollowup")
    {
        if (request is { Action: "updateWorkItem", LightResponse: true, Id: { } lightId, ResponsibleUserId: null })
        {
            // Edição de um único card (comentário de indicação, atualização/comentário do acompanhamento,
            // interação do lead comercial):
            // devolve só o card alterado. A resposta completa remonta todos os clientes, registros, diário e
            // módulo de CS a cada salvamento, o que deixava o envio lento. Troca de responsável fica de fora
            // porque também altera a agenda.
            var lightItem = await service.GetAuthorizedWorkItemAsync(lightId, actor, cancellationToken);
            if (lightItem?.Module is "referrals" or "cs" or "commercial")
                return Results.Ok(new Dictionary<string, object?>
                {
                    ["ok"] = true,
                    ["id"] = id,
                    ["updatedItems"] = new[] { lightItem }
                });
        }
        // Generic card edits do not change chat rooms, task catalogs or administrative access.
        // Preserve those client projections instead of rebuilding all of them on every keystroke/save.
        var changed = await service.GetSnapshotAsync(actor, cancellationToken, includeWorkspaceDetails: false, knownWorkItemVersions: request.KnownWorkItemVersions);
        var result = new Dictionary<string, object?>
        {
            ["ok"] = true,
            ["id"] = id,
            ["createdProtocol"] = createdProtocol,
            ["customers"] = changed.Customers,
            ["approvals"] = changed.Approvals,
            ["moduleCounts"] = changed.ModuleCounts
        };
        OperationsResponseProjection.AddItems(result, changed.Items, request.KnownWorkItemVersions);
        if (actor.HasPermission("diary", "view")) result["diaryModule"] = await service.GetDiaryModuleAsync(actor, cancellationToken);
        if (request.ResponsibleUserId.HasValue && actor.HasPermission("work", "view"))
            result["agendaModule"] = await agendaService.GetModuleAsync(actor, cancellationToken);
        if (actor.HasPermission("cs", "view")) result["customerModule"] = await service.GetCustomerModuleAsync(actor, cancellationToken);
        return id.HasValue ? Results.Json(result, statusCode: StatusCodes.Status201Created) : Results.Ok(result);
    }

    if (request.Action != "refreshOperations")
        actor = await accessControl.ResolveActorAsync(principal.ToIdentity(), cancellationToken);
    var snapshot = await service.GetSnapshotAsync(actor, cancellationToken, knownWorkItemVersions: request.KnownWorkItemVersions);
    if (actor.HasPermission("diary", "view"))
        snapshot = snapshot with { DiaryModule = await service.GetDiaryModuleAsync(actor, cancellationToken) };
    if (actor.HasPermission("notes", "view"))
        snapshot = snapshot with { NotesModule = await service.GetNotesModuleAsync(actor, cancellationToken) };
    if (actor.HasPermission("work", "view"))
        snapshot = snapshot with { AgendaModule = await agendaService.GetModuleAsync(actor, cancellationToken) };
    if (actor.HasPermission("suggestions", "view"))
        snapshot = snapshot with { SuggestionModule = await suggestionService.GetModuleAsync(actor, cancellationToken) };
    if (actor.HasPermission("tasks", "view") || actor.HasPermission("catalogs", "view"))
        snapshot = snapshot with { TaskModule = taskBoard ? await taskService.GetBoardIndexAsync(actor, cancellationToken) : await taskService.GetModuleAsync(actor, cancellationToken) };
    if (actor.HasPermission("internalChat", "view"))
        snapshot = snapshot with { InternalChatModule = await internalChatService.GetModuleAsync(actor, cancellationToken) };
    if (actor.HasPermission("notices", "view"))
        snapshot = snapshot with { NoticesModule = await service.GetNoticesModuleAsync(actor, cancellationToken) };
    if (OperationsProjectionPolicy.CanViewCustomerCatalogs(actor))
        snapshot = snapshot with { CustomerModule = await service.GetCustomerModuleAsync(actor, cancellationToken) };
    var access = actor.HasPermission("admin", "manage")
        ? await accessControl.GetManagementAsync(actor, cancellationToken)
        : null;
    var response = snapshot with { Ok = true, Id = id, CreatedProtocol = createdProtocol, Access = access };
    var projected = OperationsResponseProjection.Create(response, request.KnownWorkItemVersions);
    return id.HasValue ? Results.Json(projected, statusCode: StatusCodes.Status201Created) : Results.Ok(projected);
});

await InitializeDatabaseAsync(app);
await app.RunAsync();

static bool ValidServiceRequestKey(HttpContext context, IConfiguration configuration)
{
    var expected = configuration["PublicServiceRequests:ApiKey"];
    var supplied = context.Request.Headers["X-API-Key"].FirstOrDefault();
    return !string.IsNullOrWhiteSpace(expected) && !string.IsNullOrWhiteSpace(supplied) &&
           string.Equals(expected.Trim(), supplied.Trim(), StringComparison.Ordinal);
}

static string PublicCustomerCode(string value)
{
    var digits = Regex.Replace(value ?? "", "[^0-9]", "");
    return digits.Length >= 6 ? digits[^6..] : "";
}

static ServiceRequestClassification ClassifyServiceRequest(string selectedType, string summary)
{
    var text = $"{selectedType} {summary}".ToLowerInvariant();
    if (Regex.IsMatch(text, "cancel|encerrar contrato|rescis")) return new("Cancelamento", "P0", "Foram identificados sinais explícitos de cancelamento.", .98, "local");
    if (Regex.IsMatch(text, "erro|bug|falha|integra|api|desenvolv")) return new("Desenvolvimento", "P1", "O relato indica erro técnico, integração ou necessidade de desenvolvimento.", .94, "local");
    if (Regex.IsMatch(text, "reclama|insatis|demora|ruim|problema")) return new("Reclamação", "P1", "O texto apresenta insatisfação ou reclamação sobre o atendimento/produto.", .92, "local");
    if (Regex.IsMatch(text, "elog|parab[eé]ns|excelente|agradec")) return new("Elogio", "P3", "O conteúdo possui manifestação positiva ou elogio.", .96, "local");
    if (Regex.IsMatch(text, "sugest|melhoria|ideia|poderia")) return new("Sugestão", "P3", "O cliente propõe uma melhoria ou nova ideia.", .93, "local");
    if (Regex.IsMatch(text, "contrat|comprar|adquirir|nova unidade|proposta")) return new("Nova contratação", "P1", "Foi detectado interesse comercial em nova contratação.", .94, "local");
    if (Regex.IsMatch(text, "tarefa|solicita|ajustar|configurar|cadastro")) return new("Tarefa", "P2", "A solicitação descreve uma ação operacional executável.", .86, "local");
    var stage = selectedType switch
    {
        "Bug" => "Desenvolvimento",
        "Dúvida sobre o sistema" => "Tarefa",
        _ => selectedType,
    };
    return new(stage, "P2", "Classificação baseada no tipo selecionado e no contexto informado.", .78, "local");
}

static async Task<ServiceRequestClassification> ClassifyServiceRequestAsync(
    string selectedType,
    string summary,
    OperationsDbContext db,
    IDataProtectionProvider protectionProvider,
    IHttpClientFactory httpClientFactory,
    CancellationToken cancellationToken)
{
    var fallback = ClassifyServiceRequest(selectedType, summary);
    var setting = await db.ServiceRequestAiSettings.AsNoTracking().OrderByDescending(entry => entry.UpdatedAt).FirstOrDefaultAsync(cancellationToken);
    if (setting is null || !setting.Enabled)
        return fallback;
    if (string.IsNullOrWhiteSpace(setting.EncryptedApiKey))
        return fallback with { Source = "local-fallback", IntegrationError = "A integração está ativa, mas não possui uma chave de API salva." };

    try
    {
        var apiKey = protectionProvider.CreateProtector("Dontus.ServiceRequests.AiCredentials.v1").Unprotect(setting.EncryptedApiKey);
        var payload = new Dictionary<string, object?>
        {
            ["messages"] = new object[]
            {
                new { role = "system", content = string.IsNullOrWhiteSpace(setting.SystemPrompt) ? DefaultServiceRequestAiPrompt() : setting.SystemPrompt },
                new { role = "user", content = $"Tipo informado: {selectedType}\nDescrição: {summary}" },
            },
            ["temperature"] = 0.1,
        };
        if (!string.Equals(setting.Provider, "azure-openai", StringComparison.OrdinalIgnoreCase))
            payload["model"] = setting.Model;

        using var request = new HttpRequestMessage(HttpMethod.Post, setting.Endpoint) { Content = JsonContent.Create(payload) };
        if (string.Equals(setting.Provider, "azure-openai", StringComparison.OrdinalIgnoreCase))
            request.Headers.TryAddWithoutValidation("api-key", apiKey);
        else
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", apiKey);

        var client = httpClientFactory.CreateClient();
        client.Timeout = TimeSpan.FromSeconds(Math.Clamp(setting.TimeoutSeconds, 5, 90));
        using var response = await client.SendAsync(request, cancellationToken);
        var responseText = await response.Content.ReadAsStringAsync(cancellationToken);
        if (!response.IsSuccessStatusCode)
            throw new InvalidOperationException($"O provedor respondeu HTTP {(int)response.StatusCode}.");

        using var responseJson = JsonDocument.Parse(responseText);
        var content = responseJson.RootElement.GetProperty("choices")[0].GetProperty("message").GetProperty("content").GetString() ?? "";
        content = Regex.Replace(content.Trim(), "^```(?:json)?\\s*|\\s*```$", "", RegexOptions.IgnoreCase);
        using var classificationJson = JsonDocument.Parse(content);
        var root = classificationJson.RootElement;
        var stage = root.TryGetProperty("stage", out var stageValue) ? stageValue.GetString()?.Trim() ?? "" : "";
        var priority = root.TryGetProperty("priority", out var priorityValue) ? priorityValue.GetString()?.Trim().ToUpperInvariant() ?? "" : "";
        var reason = root.TryGetProperty("reason", out var reasonValue) ? reasonValue.GetString()?.Trim() ?? "" : "";
        var confidence = root.TryGetProperty("confidence", out var confidenceValue) && confidenceValue.TryGetDouble(out var parsedConfidence) ? parsedConfidence : .8;
        var allowedStages = new[] { "Desenvolvimento", "Tarefa", "Reclamação", "Sugestão", "Elogio", "Cancelamento", "Nova contratação" };
        if (!allowedStages.Contains(stage, StringComparer.OrdinalIgnoreCase))
            throw new InvalidOperationException("A IA retornou uma etapa que não existe na Central de Chamados.");
        stage = allowedStages.First(value => string.Equals(value, stage, StringComparison.OrdinalIgnoreCase));
        if (priority is not ("P0" or "P1" or "P2" or "P3")) priority = fallback.Priority;
        if (confidence > 1) confidence /= 100;
        confidence = Math.Clamp(confidence, 0, 1);
        if (string.IsNullOrWhiteSpace(reason)) reason = "Classificação realizada pela integração de IA configurada.";
        return new(stage, priority, reason, confidence, "external");
    }
    catch (Exception exception) when (exception is not OperationCanceledException || !cancellationToken.IsCancellationRequested)
    {
        return fallback with
        {
            Source = "local-fallback",
            Reason = $"Contingência local aplicada. {fallback.Reason}",
            IntegrationError = exception.Message.Length > 300 ? exception.Message[..300] : exception.Message,
        };
    }
}

static string DefaultServiceRequestAiPrompt() =>
    "Classifique chamados da Dontus em exatamente uma destas etapas: Desenvolvimento, Tarefa, Reclamação, Sugestão, Elogio, Cancelamento ou Nova contratação. " +
    "Defina também a prioridade entre P0, P1, P2 e P3. Responda somente JSON válido no formato " +
    "{\"stage\":\"Tarefa\",\"priority\":\"P2\",\"reason\":\"justificativa objetiva\",\"confidence\":0.90}.";

static string MaskProtectedApiKey(string encryptedApiKey, IDataProtectionProvider protectionProvider)
{
    try
    {
        var value = protectionProvider.CreateProtector("Dontus.ServiceRequests.AiCredentials.v1").Unprotect(encryptedApiKey);
        var suffix = value.Length <= 4 ? value : value[^4..];
        return $"••••••••{suffix}";
    }
    catch { return "••••••••"; }
}

static PublicServiceEntry ParsePublicService(string team, string owner, string status, string description, DateTimeOffset createdAt)
{
    try
    {
        using var document = JsonDocument.Parse(description);
        var root = document.RootElement;
        return new PublicServiceEntry(
            PublicJsonString(root, "sector", team),
            PublicJsonString(root, "responsible", owner),
            PublicJsonString(root, "status", status),
            PublicJsonString(root, "problem", "Atendimento"),
            createdAt);
    }
    catch
    {
        return new PublicServiceEntry(team, owner, status, "Atendimento", createdAt);
    }
}

static PublicReferralEntry? ParsePublicReferral(string team, string owner, string description, DateTimeOffset createdAt)
{
    try
    {
        using var document = JsonDocument.Parse(description);
        var root = document.RootElement;
        if (!SameMetric(PublicJsonString(root, "kind", ""), "referral")) return null;
        return new PublicReferralEntry(
            PublicJsonString(root, "senderName", owner),
            PublicJsonString(root, "senderDepartment", team),
            PublicJsonString(root, "moduleName", "Não informado"),
            PublicJsonString(root, "phase", "tracking"),
            PublicJsonBoolean(root, "forwarded"),
            PublicJsonBoolean(root, "hired"),
            PublicJsonBoolean(root, "configured"),
            createdAt);
    }
    catch
    {
        return null;
    }
}

static PublicCommercialEntry ParsePublicCommercial(string team, string owner, string status, string recordType, long amountCents, string description, DateTimeOffset createdAt)
{
    try
    {
        using var document = JsonDocument.Parse(description);
        var root = document.RootElement;
        var kind = PublicJsonString(root, "kind", recordType);
        var stage = PublicJsonString(root, "stage", status);
        var direct = RelatedMetric(kind, "directSale") || RelatedMetric(recordType, "venda direta");
        var won = direct || IsPublicWon($"{stage} {status}");
        var date = PublicJsonDate(root, "saleDate") ?? PublicJsonDate(root, "entryDate") ?? LocalDate(createdAt);
        return new PublicCommercialEntry(
            PublicJsonString(root, "team", team),
            PublicJsonString(root, "seller", PublicJsonString(root, "sellerName", owner)),
            stage,
            PublicJsonString(root, "origin", PublicJsonString(root, "source", "Não informada")),
            date,
            Math.Max(0, PublicJsonLong(root, "totalCents", PublicJsonLong(root, "valueCents", amountCents))),
            direct,
            won,
            IsPublicRejected($"{stage} {status}"));
    }
    catch
    {
        return new PublicCommercialEntry(team, owner, status, "Não informada", LocalDate(createdAt), Math.Max(0, amountCents), false, IsPublicWon(status), IsPublicRejected(status));
    }
}

static PublicGoalEntry? ParsePublicGoal(string team, string owner, string description)
{
    try
    {
        using var document = JsonDocument.Parse(description);
        var root = document.RootElement;
        if (!SameMetric(PublicJsonString(root, "kind", ""), "performanceGoal")) return null;
        var start = PublicJsonDate(root, "periodStart");
        var end = PublicJsonDate(root, "periodEnd");
        if (!start.HasValue || !end.HasValue) return null;
        return new PublicGoalEntry(
            PublicJsonString(root, "departmentName", team),
            PublicJsonString(root, "employeeName", owner),
            PublicJsonString(root, "metric", ""),
            PublicJsonDouble(root, "target"),
            start.Value,
            end.Value,
            !root.TryGetProperty("active", out var active) || active.ValueKind != JsonValueKind.False);
    }
    catch
    {
        return null;
    }
}

static string PublicJsonString(JsonElement root, string name, string fallback) =>
    root.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String
        ? value.GetString() ?? fallback
        : fallback;

static bool PublicJsonBoolean(JsonElement root, string name) =>
    root.TryGetProperty(name, out var value) && value.ValueKind is JsonValueKind.True;

static double PublicJsonDouble(JsonElement root, string name) =>
    root.TryGetProperty(name, out var value) && value.TryGetDouble(out var result) ? result : 0;

static long PublicJsonLong(JsonElement root, string name, long fallback) =>
    root.TryGetProperty(name, out var value) && value.TryGetInt64(out var result) ? result : fallback;

static DateTime? PublicJsonDate(JsonElement root, string name) =>
    root.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String && DateTime.TryParse(value.GetString(), out var result)
        ? result.Date
        : null;

static DateTime LocalDate(DateTimeOffset value) => value.ToOffset(TimeSpan.FromHours(-3)).Date;

static int Percentage(long value, long total) => total > 0 ? (int)Math.Min(100, Math.Round(value * 100d / total)) : 0;

static bool SameMetric(string? left, string? right) =>
    string.Equals(left?.Trim(), right?.Trim(), StringComparison.OrdinalIgnoreCase);

static string MetricKey(string? value) => (value ?? "").Trim().ToLowerInvariant()
    .Replace("á", "a").Replace("à", "a").Replace("â", "a").Replace("ã", "a")
    .Replace("é", "e").Replace("ê", "e").Replace("í", "i")
    .Replace("ó", "o").Replace("ô", "o").Replace("õ", "o").Replace("ú", "u").Replace("ç", "c");

static bool RelatedMetric(string? left, string? right)
{
    var leftKey = MetricKey(left);
    var rightKey = MetricKey(right);
    return leftKey.Length > 0 && rightKey.Length > 0 && (leftKey.Contains(rightKey) || rightKey.Contains(leftKey));
}

static bool IsPublicWon(string? status)
{
    var normalized = MetricKey(status);
    return normalized.Contains("ganho") || normalized.Contains("vendid") || normalized.Contains("fechad") || normalized.Contains("contrat") || normalized.Contains("conclu");
}

static bool IsPublicRejected(string? status)
{
    var normalized = MetricKey(status);
    return normalized.Contains("reprov") || normalized.Contains("cancel") || normalized.Contains("perdid") || normalized.Contains("descart");
}

static bool IsPublicResolved(string? status)
{
    var normalized = status?.Trim().ToLowerInvariant() ?? "";
    return normalized.Contains("conclu") || normalized.Contains("resolvid") || normalized.Contains("finaliz") || normalized.Contains("encerrad");
}

static string WhatsAppMessageBody(JsonElement message, string type, string fallback)
{
    if (type == "text" && message.TryGetProperty("text", out var text) &&
        text.TryGetProperty("body", out var body))
        return body.GetString() ?? "";
    if (message.TryGetProperty(type, out var content) &&
        content.TryGetProperty("caption", out var caption) &&
        !string.IsNullOrWhiteSpace(caption.GetString()))
        return caption.GetString()!;
    return $"[{type} {fallback}]";
}

static DateTimeOffset? WhatsAppTimestamp(JsonElement message)
{
    if (!message.TryGetProperty("timestamp", out var timestamp)) return null;
    var raw = timestamp.ValueKind == JsonValueKind.String ? timestamp.GetString() : timestamp.GetRawText();
    return long.TryParse(raw, out var unixSeconds)
        ? DateTimeOffset.FromUnixTimeSeconds(unixSeconds)
        : null;
}

static async Task InitializeDatabaseAsync(WebApplication app)
{
    for (var attempt = 1; attempt <= 10; attempt++)
    {
        try
        {
            await using var scope = app.Services.CreateAsyncScope();
            var service = scope.ServiceProvider.GetRequiredService<IOperationsService>();
            await service.InitializeAsync();
            var accessControl = scope.ServiceProvider.GetRequiredService<IAccessControlService>();
            await accessControl.InitializeAsync();
            var taskService = scope.ServiceProvider.GetRequiredService<ITaskService>();
            await taskService.InitializeAsync();
            var chatService = scope.ServiceProvider.GetRequiredService<IChatService>();
            await chatService.InitializeAsync();
            var suggestionService = scope.ServiceProvider.GetRequiredService<ISuggestionService>();
            await suggestionService.InitializeAsync();
            await ServiceRequestWorkflow.ReconcileExistingAsync(scope.ServiceProvider.GetRequiredService<OperationsDbContext>());
            return;
        }
        catch when (attempt < 10)
        {
            await Task.Delay(TimeSpan.FromSeconds(Math.Min(attempt * 2, 10)));
        }
    }
}

sealed record PublicServiceEntry(string Sector, string Responsible, string Status, string Problem, DateTimeOffset CreatedAt);
sealed record PublicReferralEntry(string SenderName, string SenderDepartment, string ModuleName, string Phase, bool Forwarded, bool Hired, bool Configured, DateTimeOffset CreatedAt);
sealed record PublicCommercialEntry(string Team, string Seller, string Stage, string Origin, DateTime Date, long AmountCents, bool Direct, bool Won, bool Rejected);
sealed record PublicGoalEntry(string Department, string Employee, string Metric, double Target, DateTime PeriodStart, DateTime PeriodEnd, bool Active);
sealed record PublicJourneyEntry(string Module, string Team, string Owner, string Status, DateTimeOffset CreatedAt, DateTimeOffset UpdatedAt);
sealed record ServiceRequestClassification(string Stage, string Priority, string Reason, double Confidence, string Source, string? IntegrationError = null);

public sealed class OperationsRequest
{
    public string? CommercialFollowupTrack { get; init; }
    public string? CommercialClientId { get; init; }
    public string? CommercialObservation { get; init; }
    public bool ChatMessageDelta { get; init; }
    /// <summary>Pede apenas o registro alterado na resposta de updateWorkItem (edições de um único card).</summary>
    public bool LightResponse { get; init; }
    public Dictionary<Guid, long>? KnownWorkItemVersions { get; init; }
    public Guid? CollaboratorId { get; init; }
    public IReadOnlyCollection<ReferralCommissionRuleInput>? ReferralRules { get; init; }
    public IReadOnlyCollection<Guid>? TargetCollaboratorIds { get; init; }
    public string? ReferralRulesRevision { get; init; }
    public string? RouteTarget { get; init; }
    public CreateWorkItemCommand? QueueDestination { get; init; }
    public CreateCorporateTaskCommand? TaskDraft { get; init; }
    public Guid? TaskCreationId { get; init; }
    public string? Action { get; init; }
    public Guid? Id { get; init; }
    public string? Module { get; init; }
    public string? RecordType { get; init; }
    public string? Title { get; init; }
    public Guid? CustomerId { get; init; }
    public Guid? AgendaId { get; init; }
    public Guid? AgendaTypeId { get; init; }
    public Guid? AgendaStatusId { get; init; }
    public Guid? ResponsibleUserId { get; init; }
    public string? DistributionVersion { get; init; }
    public Guid? ExpectedNextResponsibleUserId { get; init; }
    public string? CustomerName { get; init; }
    public string? LegalName { get; init; }
    public string? TradeName { get; init; }
    public string? DocumentMasked { get; init; }
    public string? Segment { get; init; }
    public string? Project { get; init; }
    public string? ProductVersion { get; init; }
    public string? DueDay { get; init; }
    public string? Server { get; init; }
    public string? PaymentMethod { get; init; }
    public string? InvoiceCompany { get; init; }
    public string? GraceDays { get; init; }
    public string? DueDays { get; init; }
    public string? Subscription { get; init; }
    public string? Website { get; init; }
    public string? Notes { get; init; }
    public string? Address { get; init; }
    public string? City { get; init; }
    public string? State { get; init; }
    public string? Owner { get; init; }
    public string? CsOwner { get; init; }
    public string? Team { get; init; }
    public int? ClinicsCount { get; init; }
    public long? MonthlyRevenueCents { get; init; }
    public bool? Strategic { get; init; }
    public Guid? StrategicNetworkId { get; init; }
    public bool? StrategicTrainingRequired { get; init; }
    public string? StrategicObservation { get; init; }
    public Guid? StrategicLeadId { get; init; }
    public long? StrategicLeadVersion { get; init; }
    public bool? StrategicClient { get; init; }
    public bool? CancellationRisk { get; init; }
    public string? Priority { get; init; }
    public string? Status { get; init; }
    public int? CommentAttachmentCount { get; init; }
    public bool? CommentHasAttachments { get; init; }
    public string? TaskDetailField { get; init; }
    public string? DevelopmentStage { get; init; }
    public Guid? DevelopmentVersionId { get; init; }
    public Guid? TargetVersionId { get; init; }
    public DateTimeOffset? DueAt { get; init; }
    public DateTimeOffset? SlaDueAt { get; init; }
    public long? AmountCents { get; init; }
    public string? Description { get; init; }
    public IReadOnlyCollection<string>? Tags { get; init; }
    public string? OriginType { get; init; }
    public Guid? OriginId { get; init; }
    public string? NextStatus { get; init; }
    public long? Version { get; init; }
    public int? EntitlementYear { get; init; }
    public bool? Confirmed { get; init; }
    public bool? BoardMove { get; init; }
    public string? Kind { get; init; }
    public DateTimeOffset? StartsAt { get; init; }
    public DateTimeOffset? EndsAt { get; init; }
    public string? MeetingUrl { get; init; }
    public string? Decision { get; init; }
    public string? Justification { get; init; }
    public string? Email { get; init; }
    public string? DisplayName { get; init; }
    public DateOnly? BirthDate { get; init; }
    public DateOnly? StartedAt { get; init; }
    public Guid? EmployeeLevelId { get; init; }
    public string? PhotoDataUrl { get; init; }
    public string? Department { get; init; }
    public bool? Active { get; init; }
    public bool? IsCoordinator { get; init; }
    public bool? FullAccess { get; init; }
    public IReadOnlyCollection<Guid>? SubordinateUserIds { get; init; }
    public IReadOnlyCollection<Guid>? GroupIds { get; init; }
    public string? Name { get; init; }
    public string? GroupDescription { get; init; }
    public IReadOnlyCollection<GroupPermissionDto>? Permissions { get; init; }
    public Guid? TaskId { get; init; }
    public bool TaskBoardMove { get; init; }
    public string? StrategicUnitId { get; init; }
    public bool? NotifyPublicWin { get; init; }
    public Guid? TypeId { get; init; }
    public Guid? PriorityId { get; init; }
    public Guid? StatusId { get; init; }
    public Guid? SourceDepartmentId { get; init; }
    public Guid? CurrentDepartmentId { get; init; }
    public Guid? DepartmentId { get; init; }
    public Guid? AssigneeUserId { get; init; }
    public Guid? SlaPolicyId { get; init; }
    public string? CustomerCode { get; init; }
    public string? ClientWhatsApp { get; init; }
    public string? ExternalLink { get; init; }
    public string? InternalNotes { get; init; }
    public IReadOnlyCollection<Guid>? ParticipantUserIds { get; init; }
    public IReadOnlyCollection<string>? AttachmentLinks { get; init; }
    public string? Reason { get; init; }
    public bool? RecalculateSla { get; init; }
    public bool? CancellationRequest { get; init; }
    public string? Body { get; init; }
    public string? NoticeType { get; init; }
    public string? NoticeKind { get; init; }
    public string? Audience { get; init; }
    public Guid? TargetUserId { get; init; }
    public DateTimeOffset? EventAt { get; init; }
    public DateTimeOffset? ExpiresAt { get; init; }
    public string? ImageDataUrl { get; init; }
    public IReadOnlyCollection<Guid>? MentionedUserIds { get; init; }
    public IReadOnlyCollection<Guid>? NoteIds { get; init; }
    public string? ClientAction { get; init; }
    public string? Channel { get; init; }
    public string? Message { get; init; }
    public string? CatalogDescription { get; init; }
    public string? Catalog { get; init; }
    public bool? RequiresAssigneeOnTransfer { get; init; }
    public IReadOnlyCollection<Guid>? CoordinatorUserIds { get; init; }
    public Guid? ApproverUserId { get; init; }
    public int? SeverityOrder { get; init; }
    public string? Color { get; init; }
    public string? Recurrence { get; init; }
    public IReadOnlyCollection<DateOnly>? RecurrenceDates { get; init; }
    public int? DefaultDueMinutes { get; init; }
    public int? DisplayOrder { get; init; }
    public string? KanbanColumn { get; init; }
    public bool? IsInitial { get; init; }
    public bool? IsFinal { get; init; }
    public bool? AcceptsNewTasks { get; init; }
    public bool? ManualMovement { get; init; }
    public bool? RequiresJustification { get; init; }
    public int? FirstResponseMinutes { get; init; }
    public int? ServiceStartMinutes { get; init; }
    public int? CompletionMinutes { get; init; }
    public IReadOnlyCollection<int>? BusinessDays { get; init; }
    public string? BusinessStart { get; init; }
    public string? BusinessEnd { get; init; }
    public int? AlertBeforeMinutes { get; init; }
    public int? EscalationMinutes { get; init; }
    public IReadOnlyCollection<Guid>? PauseStatusIds { get; init; }
    public Guid? DefaultPriorityId { get; init; }
    public Guid? DefaultSlaPolicyId { get; init; }
    public Guid? InitialStatusId { get; init; }
    public IReadOnlyCollection<Guid>? DepartmentIds { get; init; }
    public IReadOnlyCollection<Guid>? AgendaDepartmentIds { get; init; }
    public IReadOnlyCollection<Guid>? AgendaCalendarIds { get; init; }
    public EmployeeAccessSchedule? AccessSchedule { get; init; }
    public IReadOnlyCollection<Guid>? AllowedStatusIds { get; init; }
    public Guid? UserId { get; init; }
    public string? Phone { get; init; }
    public string? JobTitle { get; init; }
    public IReadOnlyCollection<Guid>? CoordinatorDepartmentIds { get; init; }
    public Guid? NotificationId { get; init; }
    public Guid? ConversationId { get; init; }
    public IReadOnlyCollection<Guid>? ConversationIds { get; init; }
    public Guid? RoomId { get; init; }
    public bool? IsGroup { get; init; }
    public string? GroupName { get; init; }
    public IReadOnlyCollection<string>? GroupParticipants { get; init; }
    public bool? Archived { get; init; }
    public bool? Muted { get; init; }
    public IReadOnlyCollection<Guid>? MemberUserIds { get; init; }
    public string? MessageType { get; init; }
    public string? PollQuestion { get; init; }
    public IReadOnlyCollection<string>? PollOptions { get; init; }
    public int? PollOptionIndex { get; init; }
    public bool? Pinned { get; init; }
    public string? Emoji { get; init; }
    public bool? Reacted { get; init; }
    public string? ContactName { get; init; }
    public string? CompanyName { get; init; }
    public Guid? ChannelId { get; init; }
    public Guid? QueueId { get; init; }
    public string? Subject { get; init; }
    public string? InitialMessage { get; init; }
    public bool? Internal { get; init; }
    public Guid? ReplyToMessageId { get; init; }
    public IReadOnlyCollection<InternalChatMentionDto>? Mentions { get; init; }
    public Guid? ReadThroughMessageId { get; init; }
    public bool? Favorite { get; init; }
    public bool? MarkRead { get; init; }
    public Guid? ToDepartmentId { get; init; }
    public Guid? ToChannelId { get; init; }
    public Guid? ToQueueId { get; init; }
    public string? DistributionStrategy { get; init; }
    public string? ChannelType { get; init; }
    public bool? AiEnabled { get; init; }
    public bool? AllowTransfer { get; init; }
    public bool? AutoCreateTask { get; init; }
    public string? GreetingMessage { get; init; }
    public string? AwayMessage { get; init; }
    public bool? SendClosingMessage { get; init; }
    public string? ClosingMessage { get; init; }
    public string? InternalName { get; init; }
    public string? PhoneNumberId { get; init; }
    public string? WabaId { get; init; }
    public string? BusinessManagerId { get; init; }
    public string? ConnectionMode { get; init; }
    public string? MetaAppId { get; init; }
    public string? EmbeddedSignupConfigId { get; init; }
    public string? AuthorizationCode { get; init; }
    public string? AccessToken { get; init; }
    public string? VerifyToken { get; init; }
    public string? AppSecret { get; init; }
    public string? ApiVersion { get; init; }
    public string? Shortcut { get; init; }
    public Guid? TagId { get; init; }
    public bool? Remove { get; init; }
    public int? SatisfactionScore { get; init; }
    public string? SatisfactionComment { get; init; }
}

public sealed class LocalLoginRequest
{
    public string? Email { get; init; }
    public string? Password { get; init; }
}

public sealed class PublicSurveyResponseRequest
{
    public string? RespondentName { get; init; }
    public Dictionary<string, string>? Answers { get; init; }
}

public sealed class ServiceRequestAiSettingsRequest
{
    public bool Enabled { get; init; }
    public string? Provider { get; init; }
    public string? Endpoint { get; init; }
    public string? Model { get; init; }
    public string? ApiKey { get; init; }
    public bool ClearApiKey { get; init; }
    public string? SystemPrompt { get; init; }
    public int? TimeoutSeconds { get; init; }
}

public sealed class LocalPasswordChangeRequest
{
    public string? CurrentPassword { get; init; }
    public string? NewPassword { get; init; }
}

public sealed class LocalPasswordRecoveryRequest
{
    public string? Email { get; init; }
}

internal static class ClaimsPrincipalExtensions
{
    public static AuthenticatedIdentity ToIdentity(this ClaimsPrincipal principal) =>
        new(
            principal.FindFirstValue(ClaimTypes.Email) ?? throw new DomainException("Usuário não autenticado.", 401),
            principal.FindFirstValue(ClaimTypes.Name) ?? "Usuário Dontus")
        {
            SessionId = Guid.TryParse(principal.FindFirstValue("dontus:session-id"), out var sessionId) ? sessionId : null,
            SessionActor = principal.FindFirstValue("dontus:session-actor") is { } json ? JsonSerializer.Deserialize<ActorContext>(json) : null,
        };
}

internal sealed class LocalAuthenticationHandler(
    IOptionsMonitor<AuthenticationSchemeOptions> options,
    ILoggerFactory logger,
    UrlEncoder encoder,
    IConfiguration configuration,
    IServiceScopeFactory scopeFactory)
    : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
{
    protected override async Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        if (configuration.GetValue("Authentication:LocalPasswordEnabled", false))
        {
            var token = Request.Headers["X-Local-Session"].FirstOrDefault();
            if (!string.IsNullOrWhiteSpace(token))
            {
                await using var scope = scopeFactory.CreateAsyncScope();
                var authentication = scope.ServiceProvider.GetRequiredService<ILocalAuthenticationService>();
                var identity = await authentication.ResolveSessionAsync(token, Context.RequestAborted);
                if (identity is not null)
                    return Authenticate(identity.Email, identity.DisplayName, "Colaborador", identity);
            }
        }

        if (!configuration.GetValue("Authentication:DevelopmentBypass", false))
            return AuthenticateResult.Fail("Autenticação necessária.");

        var email = DecodeHeader("X-User-Email", "gestor@dontus.local");
        var name = DecodeHeader("X-User-Name", "Gestor Dontus");
        var role = DecodeHeader("X-User-Role", "Administrador técnico");
        return Authenticate(email, name, role);
    }

    private AuthenticateResult Authenticate(string email, string name, string role, AuthenticatedIdentity? session = null)
    {
        var claims = new[]
        {
            new Claim(ClaimTypes.Email, email),
            new Claim(ClaimTypes.Name, name),
            new Claim(ClaimTypes.Role, role),
            new Claim("department", "Gestão"),
        };
        var identity = new ClaimsIdentity(claims, Scheme.Name);
        if (session?.SessionId is { } sessionId && session.SessionActor is { } actor)
        {
            identity.AddClaim(new Claim("dontus:session-id", sessionId.ToString()));
            identity.AddClaim(new Claim("dontus:session-actor", JsonSerializer.Serialize(actor)));
        }
        var ticket = new AuthenticationTicket(new ClaimsPrincipal(identity), Scheme.Name);
        return AuthenticateResult.Success(ticket);
    }

    private string DecodeHeader(string name, string fallback)
    {
        var encoded = Request.Headers[name].FirstOrDefault();
        return string.IsNullOrWhiteSpace(encoded) ? fallback : Uri.UnescapeDataString(encoded);
    }
}

/// <summary>User or room photo column plus the timestamp that versions its URL.</summary>
internal sealed class PhotoSource
{
    public string Photo { get; set; } = "";
    public DateTimeOffset UpdatedAt { get; set; }
}

public partial class Program;
