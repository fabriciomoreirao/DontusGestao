using Dontus.Operations.Application;
using Dontus.Operations.Infrastructure.Redis;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using StackExchange.Redis;

namespace Dontus.Operations.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddOperationsInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("Operations")
            ?? throw new InvalidOperationException("ConnectionStrings:Operations não foi configurada.");

        services.AddDbContext<OperationsDbContext>(options =>
            options.UseNpgsql(connectionString, npgsql =>
            {
                npgsql.MigrationsAssembly(typeof(OperationsDbContext).Assembly.FullName)
                    .EnableRetryOnFailure(5);
                npgsql.CommandTimeout(Math.Clamp(configuration.GetValue("Database:CommandTimeoutSeconds", 90), 30, 600));
                npgsql.UseQuerySplittingBehavior(QuerySplittingBehavior.SplitQuery);
            }));
        services.AddScoped<LiaFormService>();
        services.AddScoped<GoalProgressService>();
        services.Configure<DontusIntegrationOptions>(configuration.GetSection("DontusIntegration"));
        services.AddScoped<DontusIntegrationService>();
        services.AddHttpClient<DontusApiClient>(client => client.Timeout = TimeSpan.FromSeconds(12))
            .ConfigurePrimaryHttpMessageHandler(() => new HttpClientHandler { AllowAutoRedirect = false });
        services.AddScoped<CommissionConfirmationService>();
        services.AddScoped<WorkspaceFileAudit>();
        services.AddScoped<InlineCommentFileExtraction>();
        services.AddScoped<ReferralCommissionRulesService>();
        services.AddScoped<ServiceRequestCreationService>();
        services.AddScoped<ServiceRequestRoutingService>();
        services.AddScoped<WaitingQueueContactService>();
        services.AddScoped<CancellationTaskService>();
        services.AddScoped<EmployeeProfileService>();
        services.AddSingleton<RealtimeBroker>();
        services.AddSingleton<OperationsWorkspaceCache>();

        // Redis só para o cache de sessão do login. Sem Redis:ConnectionString, a autenticação consulta o banco direto.
        var redisConnectionString = configuration["Redis:ConnectionString"];
        if (!string.IsNullOrWhiteSpace(redisConnectionString))
        {
            services.AddSingleton<IConnectionMultiplexer>(_ =>
                ConnectionMultiplexer.Connect(RedisLocalSessionCache.CreateOptions(redisConnectionString)));
            services.AddSingleton<ILocalSessionCache, RedisLocalSessionCache>();
        }
        services.AddScoped<RealtimePresencePublisher>();
        services.AddScoped<InternalChatTypingService>();
        services.AddHostedService<RealtimeListener>();
        services.AddHostedService<WorkspaceFilePreservationWorker>();
        services.AddScoped<IOperationsService, OperationsService>();
        services.AddScoped<IAccessControlService, AccessControlService>();
        services.AddScoped<IAgendaService, AgendaService>();
        services.AddScoped<ISuggestionService, SuggestionService>();
        services.AddSingleton<IPasswordRecoveryEmailSender, SmtpPasswordRecoveryEmailSender>();
        services.AddScoped<ILocalAuthenticationService, LocalAuthenticationService>();
        services.AddSingleton<ITaskFileStorage, S3TaskFileStorage>();
        services.AddScoped<ITaskService, TaskService>();
        services.AddScoped<IInternalChatService, InternalChatService>();
        var keyPath = configuration["Chat:DataProtectionKeysPath"]
            ?? Path.Combine(AppContext.BaseDirectory, "data-protection-keys");
        services.AddDataProtection()
            .SetApplicationName("Dontus.Operations")
            .PersistKeysToFileSystem(new DirectoryInfo(keyPath));
        services.Configure<WhatsAppSuiteOptions>(configuration.GetSection("WhatsAppSuite"));
        services.AddHttpClient<IChatService, ChatService>(client => client.Timeout = TimeSpan.FromSeconds(35))
            .ConfigurePrimaryHttpMessageHandler(() => new HttpClientHandler { AllowAutoRedirect = false });
        services.AddScoped<IWhatsAppAdminService>(provider => (IWhatsAppAdminService)provider.GetRequiredService<IChatService>());
        services.AddHostedService<WhatsAppCampaignWorker>();
        return services;
    }
}
