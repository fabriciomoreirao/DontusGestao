using System.Text.Json.Nodes;
using Dontus.Operations.Application;
using Dontus.Operations.Domain;
using static Dontus.Operations.Infrastructure.CommissionConfirmationService;

namespace Dontus.Operations.Infrastructure;

internal static class LiaJourneyTimeline
{
    internal static readonly string[] Stages = ["AguardandoKickoff", "KickoffAgendado", "ConfiguracaoInicial", "EmTesteCliente", "EmAjustes", "AguardandoAprovacao", "GoLiveAgendado", "EmProducaoAssistida", "ImplantacaoPrincipalConcluida", "ConfigurandoCRC", "AcompanhamentoFinal", "Concluida"];
    internal static string Normalize(string description, string status, WorkItem? previous = null, ActorContext? actor = null, string? reviewReason = null)
    {
        var detail = Detail(description);
        if (Text(detail, "kind") != "liaJourney") return description;
        var old = Detail(previous?.Description ?? "{}");
        var now = DateTimeOffset.UtcNow;
        var plan = Text(detail, "liaPlan").Trim();
        if (plan.Length == 0 && detail["products"] is JsonArray products)
            plan = string.Join(" + ", products.OfType<JsonObject>().Where(product => Text(product, "product").Contains("LIA", StringComparison.OrdinalIgnoreCase))
                .Select(product => Text(product, "plan").Trim()).Where(value => value.Length > 0).Distinct());
        if (plan.Length > 0) detail["liaPlan"] = plan;
        if (previous is null && Text(detail, "sourceLeadId").Length > 0 && plan.Length == 0)
            throw new DomainException("Informe o plano LIA contratado antes de encaminhar o cliente.");
        if (previous?.Status == "Validacao" && status != "Validacao" &&
            (Text(old, "validationConfirmedAt").Length == 0 || Text(old, "validationConfirmedBy").Length == 0 || plan.Length == 0))
            throw new DomainException("Confira os dados e o plano contratado e encaminhe para um responsável antes do onboarding.", 409);
        if (previous?.Status == "Validacao" && status is not ("Validacao" or "AguardandoKickoff" or "KickoffAgendado"))
            throw new DomainException("Encaminhe o cliente validado para o onboarding.", 409);
        if (status == "Validacao" && previous is not null && previous.Status != status)
        {
            detail.Remove("validationConfirmedAt");
            detail.Remove("validationConfirmedBy");
        }
        var importingCompleted = previous is null && status == "Concluida" && detail["importedCompleted"]?.ToString() == "true";
        if (importingCompleted && (plan.Length == 0 || !System.Text.RegularExpressions.Regex.IsMatch(Text(detail, "clientId"), "^[0-9]{6}$") || CsJourneyTimeline.ReadDate(Text(detail, "startDate")) is not { } startDate || startDate > CsJourneyTimeline.ReadDate(now.ToString("O"))!.Value))
            throw new DomainException("Informe plano e data de início válida para importar um cliente concluído.");
        foreach (var key in new[] { "configurationStartedAt", "clientTestsStartedAt", "releaseStartedAt", "finalFollowupStartedAt", "completedAt", "finalConferenceSentAt", "finalReviewedAt", "finalReviewedBy", "finalReviewDecision", "finalReviewReason", "finalReviews" })
        {
            detail.Remove(key);
            if (old[key] is not null) detail[key] = old[key]!.DeepClone();
        }
        var field = status switch
        {
            "ConfiguracaoInicial" => "configurationStartedAt",
            "EmTesteCliente" or "EmAjustes" => "clientTestsStartedAt",
            "AguardandoAprovacao" or "GoLiveAgendado" or "EmProducaoAssistida" or "ImplantacaoPrincipalConcluida" or "ConfigurandoCRC" => "releaseStartedAt",
            "AcompanhamentoFinal" => "finalFollowupStartedAt",
            "Concluida" => "completedAt",
            _ => null
        };
        if (field is not null && string.IsNullOrWhiteSpace(Text(detail, field))) detail[field] = now.ToString("O");
        // Re-entering final follow-up starts a fresh observation period.
        if (status == "AcompanhamentoFinal" && previous?.Status != status) detail["finalFollowupStartedAt"] = now.ToString("O");
        if (status == "ConferenciaFinal" && previous?.Status != status) detail["finalConferenceSentAt"] = now.ToString("O");
        // Concluir direto só vale para cards que já existem; um cadastro novo ainda precisa ser uma importação.
        if (status == "Concluida" && previous is null && !importingCompleted)
            throw new DomainException("Importe o cliente como concluído para cadastrá-lo nesta etapa.", 409);
        if (previous?.Status == "Concluida" && status != previous.Status) detail.Remove("completedAt");
        var reason = reviewReason?.Trim() ?? "";
        var reviewer = actor is not null && (actor.HasPermission("lia", "approve") || actor.HasPermission("lia", "manage"));
        // Mover o card é livre; só conta como parecer a decisão de quem tem aprovação (a reprovação exige motivo).
        var reviewed = previous?.Status == "ConferenciaFinal" && reviewer && (status == "Concluida" || status == "AcompanhamentoFinal" && reason.Length > 0);
        if (status == "Concluida" && previous is not null && previous.Status != status && !reviewed)
            foreach (var key in new[] { "finalReviewedAt", "finalReviewedBy", "finalReviewDecision", "finalReviewReason" }) detail.Remove(key);
        if (reviewed)
        {
            var decision = status == "Concluida" ? "approved" : "rejected";
            detail["finalReviewedAt"] = now.ToString("O"); detail["finalReviewedBy"] = actor.DisplayName;
            detail["finalReviewDecision"] = decision; detail["finalReviewReason"] = reason;
            var reviews = detail["finalReviews"] as JsonArray ?? new JsonArray();
            if (detail["finalReviews"] is null) detail["finalReviews"] = reviews;
            reviews.Add(new JsonObject { ["decision"] = decision, ["reason"] = reason, ["at"] = now.ToString("O"), ["author"] = actor!.DisplayName });
            var history = detail["history"] as JsonArray ?? new JsonArray();
            if (detail["history"] is null) detail["history"] = history;
            history.Add(new JsonObject { ["id"] = Guid.NewGuid().ToString(), ["text"] = decision == "approved" ? "Conferência aprovada. Acompanhamento concluído." : $"Conferência reprovada: {reason}. Cliente devolvido ao acompanhamento final.", ["at"] = now.ToString("O"), ["author"] = actor.DisplayName });
        }
        return detail.ToJsonString();
    }

    internal static string RecordBoardMove(string description, string previousStatus, string status, string author)
    {
        var detail = Detail(description);
        if (detail["history"] is not JsonArray history)
        {
            history = new JsonArray();
            detail["history"] = history;
        }
        history.Add(new JsonObject
        {
            ["id"] = Guid.NewGuid().ToString(),
            ["text"] = $"Etapa alterada de {previousStatus} para {status}.",
            ["at"] = DateTimeOffset.UtcNow.ToString("O"),
            ["author"] = author,
        });
        return detail.ToJsonString();
    }

    internal static JsonObject CommissionStages(JsonObject detail, string status)
    {
        var index = Array.IndexOf(Stages, status);
        string Progress(string key, int start, int end) => Text(detail, key) is { Length: > 0 } stamp ? stamp : index > end ? "Concluída" : index >= start ? "Em andamento" : "Pendente";
        return new JsonObject
        {
            ["configuration"] = Progress("configurationStartedAt", 2, 2),
            ["tests"] = Progress("clientTestsStartedAt", 3, 4),
            ["release"] = Progress("releaseStartedAt", 5, 9),
            ["current"] = status switch { "ConferenciaFinal" => "Conferência", "Validacao" => "Validação", "Concluida" => "Concluído", "AcompanhamentoFinal" => "Acompanhamento", _ => index is 0 or 1 ? "Onboarding" : index == 2 ? "Configuração Inicial" : index is 3 or 4 ? "Testes do Cliente" : index >= 5 ? "Liberação" : status }
        };
    }
}
