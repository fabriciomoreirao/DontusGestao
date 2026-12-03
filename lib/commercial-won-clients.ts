import type {
  CommercialAnalyticsEntry,
  CommercialAnalyticsItem,
} from "./commercial-analytics.ts";

const detailOf = (item: CommercialAnalyticsItem): Record<string, unknown> => {
  try {
    return JSON.parse(item.description || "{}");
  } catch {
    return {};
  }
};
const text = (value: unknown) =>
  typeof value === "string" ? value.trim() : "";
const trackName = (value: unknown) =>
  ({
    activation: "Ativação",
    retention: "Retenção",
    lia: "LIA",
    enterprise: "Contas estratégicas",
  })[text(value)] || "Acompanhamento";

export function commercialWonClients(
  sales: CommercialAnalyticsEntry[],
  items: CommercialAnalyticsItem[],
) {
  const journeys = new Map<string, Array<{ track: string; owner: string }>>();
  for (const item of items) {
    if (!["cs", "lia"].includes(item.module)) continue;
    const detail = detailOf(item);
    if (detail.kind === "enterpriseNetwork" && Array.isArray(detail.units)) {
      for (const unit of detail.units) {
        if (!unit || typeof unit !== "object") continue;
        const source = text(unit.sourceLeadId);
        if (source)
          journeys.set(source, [
            ...(journeys.get(source) || []),
            { track: "Contas estratégicas", owner: item.owner },
          ]);
      }
      continue;
    }
    if (!["csJourney", "liaJourney"].includes(text(detail.kind))) continue;
    const id = text(detail.sourceLeadId);
    if (!id) continue;
    journeys.set(id, [
      ...(journeys.get(id) || []),
      {
        track: trackName(item.module === "lia" ? "lia" : detail.track),
        owner: item.owner,
      },
    ]);
  }
  return [...new Map(sales.map((entry) => [entry.item.id, entry])).values()]
    .sort(
      (a, b) =>
        b.saleDate.localeCompare(a.saleDate) ||
        a.item.title.localeCompare(b.item.title, "pt-BR"),
    )
    .map((entry) => {
      const onboarding =
        entry.detail.onboarding && typeof entry.detail.onboarding === "object"
          ? (entry.detail.onboarding as Record<string, unknown>)
          : {};
      const linked = journeys.get(entry.item.id) || [];
      const sent =
        linked.length > 0 ||
        ["sent", "scheduled"].includes(text(onboarding.status));
      return {
        entry,
        clientId: text(entry.detail.clientId) || text(onboarding.clientId),
        version: text(entry.detail.version) || text(onboarding.version),
        phone: text(entry.detail.phone) || text(entry.detail.contact),
        sent,
        followup: linked.length
          ? [...new Set(linked.map((journey) => journey.track))].join(", ")
          : sent
            ? "Encaminhado"
            : "Não enviado",
        responsible: [
          ...new Set(linked.map((journey) => journey.owner).filter(Boolean)),
        ].join(", "),
        sentAt: text(onboarding.sentAt),
        appointment: [text(onboarding.date), text(onboarding.time)]
          .filter(Boolean)
          .join(" "),
      };
    });
}
