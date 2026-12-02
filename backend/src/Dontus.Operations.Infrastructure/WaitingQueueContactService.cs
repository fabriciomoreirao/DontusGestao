using System.Text.Json.Nodes;
using Dontus.Operations.Application;
using Dontus.Operations.Domain;
using Microsoft.EntityFrameworkCore;

namespace Dontus.Operations.Infrastructure;

public sealed class WaitingQueueContactService(OperationsDbContext db, IOperationsService operations)
{
    private static string Module(string target) => target switch {
        "commercial-crm" or "commercial-retention" => "commercial", "cs-activation" or "cs-retention" or "enterprise" => "cs",
        "lia" => "lia", "support" => "support", "marketing" => "marketing", "ti" => "ti", "recruitment" => "admin", _ => ""
    };
    private static string Label(string target) => target switch {
        "commercial-crm" => "CRM Comercial", "commercial-retention" => "CRM Retenção", "cs-activation" => "Acompanhamento Ativação",
        "cs-retention" => "Acompanhamento Retenção", "enterprise" => "Contas estratégicas", "lia" => "Acompanhamento LIA",
        "support" => "Suporte", "marketing" => "Gestão de Marketing", "ti" => "Desenvolvimento", "recruitment" => "Processo seletivo", _ => target
    };

    public async Task<Guid> ContactAsync(Guid id, long version, Guid responsibleId, string target, CreateWorkItemCommand? destination, ActorContext actor, CancellationToken ct = default)
    {
        actor.RequirePermission("waitingQueue", "edit");
        return await db.Database.CreateExecutionStrategy().ExecuteAsync(async () => {
            db.ChangeTracker.Clear();
            await using var transaction = db.Database.IsRelational() ? await db.Database.BeginTransactionAsync(ct) : null;
            if (db.Database.ProviderName?.Contains("Npgsql") == true)
                await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock(hashtextextended({id.ToString()}, 0))", ct);
            var source = await db.WorkItems.SingleOrDefaultAsync(item => item.Id == id && item.Module == "waitingQueue", ct) ?? throw new DomainException("Registro da fila não encontrado.", 404);
            var detail = ServiceRequestWorkflow.Read(source.Description) ?? throw new DomainException("Dados da fila inválidos.");
            if (detail["kind"]?.ToString() != "waitingQueue") throw new DomainException("Registro da fila inválido.");
            if (detail["state"]?.ToString() == "contacted") return Guid.TryParse(detail["linkedWorkItemId"]?.ToString(), out var existing) ? existing : source.Id;
            if (source.Version != version) throw new DomainException("O registro foi alterado. Atualize a tela.", 409);
            Guid.TryParse(detail["departmentId"]?.ToString(), out var departmentId);
            var departmentName = detail["departmentName"]?.ToString() ?? "";
            var department = await db.TaskDepartments.SingleOrDefaultAsync(d => d.Active && (departmentId != Guid.Empty ? d.Id == departmentId : d.Name == departmentName), ct) ?? throw new DomainException("Selecione um setor ativo.");
            departmentId = department.Id;
            var responsible = await db.Users.SingleOrDefaultAsync(user => user.Id == responsibleId && user.Active && user.BlockedAt == null, ct) ?? throw new DomainException("Selecione um responsável ativo.");
            if (!await db.UserDepartments.AnyAsync(member => member.UserId == responsibleId && member.DepartmentId == departmentId, ct) && !string.Equals(responsible.Department.Trim(), department.Name.Trim(), StringComparison.OrdinalIgnoreCase))
                throw new DomainException("O responsável deve pertencer ao setor de destino.");
            var linked = (department.Description ?? "").Contains("[[dontus-fila:linked]]", StringComparison.OrdinalIgnoreCase);
            Guid? destinationId = null;
            if (linked)
            {
                var module = Module(target);
                if (module.Length == 0 || destination is null || destination.Module != module) throw new DomainException("Selecione a funcionalidade de destino.");
                actor.RequirePermission(module, "create");
                destinationId = await operations.CreateWorkItemAsync(destination with { Title = source.Title, CustomerId = source.CustomerId, CustomerName = source.CustomerName, Owner = responsible.DisplayName, OriginType = "waitingQueue", OriginId = source.Id }, actor, ct);
                detail["destinationId"] = target; detail["destinationLabel"] = Label(target); detail["linkedWorkItemId"] = destinationId.Value.ToString();
            }
            else if (!string.IsNullOrEmpty(target)) throw new DomainException("O setor está configurado para contato convencional.");
            detail["queueMode"] = linked ? "linked" : "conventional";
            detail["state"] = "contacted"; detail["responsibleUserId"] = responsible.Id.ToString(); detail["responsibleName"] = responsible.DisplayName;
            detail["contactedAt"] = DateTimeOffset.UtcNow.ToString("O"); detail["contactedById"] = responsible.Id.ToString(); detail["contactedByName"] = responsible.DisplayName;
            await operations.UpdateWorkItemAsync(new(source.Id, source.Title, responsible.DisplayName, source.AmountCents, detail.ToJsonString(), null, source.CustomerName, source.Version), actor, ct);
            if (transaction is not null) await transaction.CommitAsync(ct);
            return destinationId ?? source.Id;
        });
    }
}
