using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Dontus.Operations.Infrastructure;

public sealed class WorkspaceFilePreservationWorker(IServiceScopeFactory scopes, ILogger<WorkspaceFilePreservationWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await Task.Yield();
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var scope = scopes.CreateScope();
                var result = await scope.ServiceProvider.GetRequiredService<WorkspaceFileStorage>().PreserveLegacyFilesAsync(stoppingToken);
                logger.LogInformation("Workspace file preservation: {Preserved} preserved, {Missing} missing originals.", result.Preserved, result.Missing);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { break; }
            catch (Exception error) { logger.LogError(error, "Workspace file preservation will retry."); }
            try { await Task.Delay(TimeSpan.FromMinutes(5), stoppingToken); }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { break; }
        }
    }
}
