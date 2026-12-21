// Vínculo entre um cancelamento, o cadastro do cliente e os acompanhamentos de CS.
// O vínculo é sempre por identificador (ID do cliente, cadastro ou item de origem).
// Nunca por nome: clientes diferentes podem ter o mesmo nome.

type CustomerRef = { id: string; document_masked?: string | null };

type ItemRef = {
  id: string;
  module: string;
  customer_id: string | null;
  origin_type?: string | null;
  origin_id?: string | null;
  description: string;
};

type CancellationRef = {
  clientId?: string;
  linkedCsItemId?: string;
  sourceItemId?: string;
};

type JourneyRef = {
  track?: unknown;
  clientId?: unknown;
  phase?: unknown;
};

const CLOSED_PHASES = new Set([
  "finished",
  "unsuccessful",
  "cancelled",
  "cancelledWithoutTraining",
]);

export const onlyDigits = (value: unknown) =>
  String(value ?? "").replace(/\D/g, "");

export function parseCsJourney(value: string): JourneyRef | null {
  try {
    const data = JSON.parse(value) as Record<string, unknown>;
    return data?.kind === "csJourney" ? data : null;
  } catch {
    return null;
  }
}

/**
 * Cadastro do cliente do cancelamento. A ordem de prioridade é: cadastro já
 * vinculado ao cancelamento, ID do cliente igual ao cadastro, ID do cliente
 * igual ao documento público. Não compara nomes.
 */
export function cancellationCustomer<T extends CustomerRef>(
  customers: T[],
  detail: Pick<CancellationRef, "clientId">,
  item?: { customer_id: string | null },
): T | undefined {
  const clientId = String(detail.clientId ?? "").trim();
  const clientDigits = onlyDigits(clientId);
  return (
    (item?.customer_id
      ? customers.find((customer) => customer.id === item.customer_id)
      : undefined) ??
    (clientId
      ? customers.find((customer) => customer.id === clientId)
      : undefined) ??
    (clientDigits
      ? customers.find(
          (customer) => onlyDigits(customer.document_masked) === clientDigits,
        )
      : undefined)
  );
}

function directLinkIds(
  detail: CancellationRef,
  item?: Pick<ItemRef, "origin_type" | "origin_id">,
) {
  return [
    detail.linkedCsItemId,
    detail.sourceItemId,
    item?.origin_type === "cs" ? item.origin_id : undefined,
  ].filter((id): id is string => Boolean(id));
}

/**
 * Acompanhamentos de CS (Ativação ou Retenção) do mesmo cliente do
 * cancelamento. Um acompanhamento só entra se tiver o mesmo ID de cliente ou o
 * mesmo cadastro, ou se for o acompanhamento de origem do cancelamento.
 * Acompanhamentos já encerrados do mesmo cliente ficam de fora, porque não
 * estão mais em andamento; o de origem entra sempre.
 */
export function linkedCsJourneys<T extends ItemRef>(
  items: T[],
  detail: CancellationRef,
  item: Pick<ItemRef, "origin_type" | "origin_id"> | undefined,
  customer: { id: string } | undefined,
): T[] {
  const clientDigits = onlyDigits(detail.clientId);
  const direct = new Set(directLinkIds(detail, item));
  return items.filter((candidate) => {
    if (candidate.module !== "cs") return false;
    const journey = parseCsJourney(candidate.description);
    if (!journey) return false;
    if (journey.track !== "activation" && journey.track !== "retention")
      return false;
    if (direct.has(candidate.id)) return true;
    if (CLOSED_PHASES.has(String(journey.phase ?? ""))) return false;
    return (
      (clientDigits !== "" && onlyDigits(journey.clientId) === clientDigits) ||
      (Boolean(customer) && candidate.customer_id === customer?.id)
    );
  });
}

/**
 * Acompanhamento de uma trilha usado ao reiniciar um onboarding. Aqui um
 * acompanhamento encerrado do mesmo cliente pode ser reaproveitado, mas
 * somente quando o ID do cliente ou o cadastro coincidem.
 */
export function linkedCsJourneyForTrack<T extends ItemRef>(
  items: T[],
  detail: CancellationRef,
  item: Pick<ItemRef, "origin_type" | "origin_id"> | undefined,
  customer: { id: string } | undefined,
  track?: "activation" | "retention",
): T | undefined {
  const clientId = String(detail.clientId ?? "").trim();
  const clientDigits = onlyDigits(clientId);
  const direct = new Set(directLinkIds(detail, item));
  return items.find((candidate) => {
    if (candidate.module !== "cs") return false;
    const journey = parseCsJourney(candidate.description);
    if (!journey) return false;
    if (journey.track !== "activation" && journey.track !== "retention")
      return false;
    if (track && journey.track !== track) return false;
    return (
      direct.has(candidate.id) ||
      (clientDigits !== "" && onlyDigits(journey.clientId) === clientDigits) ||
      (clientId !== "" && candidate.customer_id === clientId) ||
      (Boolean(customer) && candidate.customer_id === customer?.id)
    );
  });
}
