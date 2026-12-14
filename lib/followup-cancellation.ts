type LinkedRecord = {
  id: string;
  module: string;
  description: string;
  created_at?: string;
  origin_id?: string | null;
  origin_type?: string;
};

const digits = (value: unknown) => String(value ?? "").replace(/\D/g, "");

const newest = (records: LinkedRecord[]) =>
  [...records].sort((a, b) =>
    (b.created_at || "").localeCompare(a.created_at || ""),
  )[0];

const cardLink = (id: string) =>
  "/?mod=cancellations&cancellation=" + encodeURIComponent(id);

export function followupCancellationLink(
  sourceId: string,
  journey: {
    cancellationTaskId?: string;
    cancellationTaskLink?: string;
    clientId?: string;
  },
  items: LinkedRecord[],
) {
  let linkedId = journey.cancellationTaskId;
  if (!linkedId && journey.cancellationTaskLink) {
    try {
      const link = new URL(
        journey.cancellationTaskLink,
        "https://workspace.invalid",
      );
      if (link.searchParams.get("mod") === "cancellations")
        linkedId =
          link.searchParams.get("cancellation") ||
          link.searchParams.get("card") ||
          undefined;
    } catch {
      /* Legacy records may have an incomplete link. */
    }
  }
  if (
    linkedId &&
    !items.some(
      (item) => item.id === linkedId && item.module !== "cancellations",
    )
  )
    return cardLink(linkedId);
  const candidates = items
    .filter((item) => {
      if (item.module !== "cancellations") return false;
      if (
        item.origin_id === sourceId &&
        (!item.origin_type || ["cs", "lia"].includes(item.origin_type))
      )
        return true;
      try {
        const detail = JSON.parse(item.description);
        return (
          detail?.kind === "cancellationJourney" &&
          (detail.sourceItemId === sourceId ||
            detail.linkedCsItemId === sourceId)
        );
      } catch {
        return false;
      }
    });
  const linked = newest(candidates);
  if (linked) return cardLink(linked.id);

  // Cancelamento cadastrado direto na ferramenta de Cancelamentos: não guarda
  // o acompanhamento de origem, então o vínculo é pelo ID Dontus do cliente
  // (o mesmo critério que Cancelamentos usa para achar o acompanhamento).
  // Cards já ligados explicitamente a outro registro ficam de fora.
  const clientId = digits(journey.clientId);
  if (!clientId) return "";
  const sameClient = items.filter((item) => {
    if (item.module !== "cancellations" || item.origin_id) return false;
    try {
      const detail = JSON.parse(item.description);
      return (
        detail?.kind === "cancellationJourney" &&
        !detail.sourceItemId &&
        !detail.linkedCsItemId &&
        digits(detail.clientId) === clientId
      );
    } catch {
      return false;
    }
  });
  const byClient = newest(sameClient);
  return byClient ? cardLink(byClient.id) : "";
}
