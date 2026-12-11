import { LIA_FINAL_FOLLOWUP_DAYS } from "./lia-followup.ts";

export type LiaCatalog = {
  id: string;
  catalog: string;
  name: string;
  active: boolean;
  description?: string;
};
export type LiaStage = {
  key: string;
  label: string;
  statuses: readonly string[];
  target: string;
  color?: string;
  builtin?: boolean;
};

export const LIA_STAGE_ORDER_CATALOG = "liaStageOrder";
export const LIA_STAGE_CUSTOM_COLOR = "#06b6d4";

export const LIA_STAGES: readonly LiaStage[] = [
  {
    key: "validation",
    label: "1. Validação",
    statuses: ["Validacao"],
    target: "Validacao",
  },
  {
    key: "onboarding",
    label: "2. Onboarding",
    statuses: ["AguardandoKickoff", "KickoffAgendado"],
    target: "AguardandoKickoff",
  },
  {
    key: "configuration",
    label: "3. Configuração inicial",
    statuses: ["ConfiguracaoInicial"],
    target: "ConfiguracaoInicial",
  },
  {
    key: "tests",
    label: "4. Testes do cliente",
    statuses: ["EmTesteCliente", "EmAjustes"],
    target: "EmTesteCliente",
  },
  {
    key: "release",
    label: "5. Liberação e Ativação CRC",
    statuses: [
      "AguardandoAprovacao",
      "GoLiveAgendado",
      "EmProducaoAssistida",
      "ImplantacaoPrincipalConcluida",
      "ConfigurandoCRC",
    ],
    target: "AguardandoAprovacao",
  },
  {
    key: "finalFollowup",
    label: "6. Acompanhamento Final",
    statuses: ["AcompanhamentoFinal"],
    target: "AcompanhamentoFinal",
  },
  {
    key: "conference",
    label: "7. Conferência",
    statuses: ["ConferenciaFinal"],
    target: "ConferenciaFinal",
  },
  {
    key: "completed",
    label: "8. Concluídos",
    statuses: ["Concluida"],
    target: "Concluida",
  },
];

export function liaCanReassign(owner: string, currentUser: string): boolean {
  return Boolean(
    owner.trim() &&
    owner.trim().toLocaleLowerCase("pt-BR") ===
      currentUser.trim().toLocaleLowerCase("pt-BR"),
  );
}

const parseJson = (value?: string): Record<string, unknown> => {
  try {
    const parsed = JSON.parse(value || "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
};

export const liaStageOrderEntry = (catalogs: LiaCatalog[]) =>
  catalogs.find((entry) => entry.catalog === LIA_STAGE_ORDER_CATALOG);

export function liaStageColor(value?: string) {
  const color = parseJson(value).color;
  return typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color)
    ? color
    : LIA_STAGE_CUSTOM_COLOR;
}

// O nome sem o número: a numeração acompanha a posição atual da etapa.
export const liaStageName = (label: string) => label.replace(/^\d+\.\s*/, "");

export function moveLiaStage(ids: string[], from: string, to: string) {
  const next = ids.filter((id) => id !== from);
  const at = next.indexOf(to);
  if (at < 0 || !ids.includes(from)) return ids;
  next.splice(ids.indexOf(from) < ids.indexOf(to) ? at + 1 : at, 0, from);
  return next;
}

/** Etapas padrão + adicionais na ordem salva, numeradas pela posição. */
export function orderedLiaStages(
  catalogs: LiaCatalog[],
  includeInactive = false,
): LiaStage[] {
  const known = new Set(LIA_STAGES.flatMap((stage) => [...stage.statuses]));
  const custom = catalogs.filter(
    (entry) =>
      (includeInactive || entry.active) &&
      entry.catalog === "liaWorkflowStage" &&
      !known.has(entry.name),
  );
  const scheduledKickoff = custom.find(
    (entry) =>
      liaStageName(entry.name)
        .toLowerCase()
        .replace(/[\s-]+/g, "") === "kickoffagendado",
  );
  const all: LiaStage[] = [
    ...LIA_STAGES.map((stage) => ({
      ...stage,
      builtin: true,
      statuses:
        scheduledKickoff && stage.key === "onboarding"
          ? stage.statuses.filter((status) => status !== "KickoffAgendado")
          : stage.statuses,
    })),
    ...custom
      .filter(
        (entry, index) =>
          custom.findIndex((other) => other.name === entry.name) === index,
      )
      .map((entry) => ({
        key: `custom:${entry.id}`,
        label: entry.name,
        statuses:
          entry === scheduledKickoff
            ? [entry.name, "KickoffAgendado"]
            : [entry.name],
        target: entry === scheduledKickoff ? "KickoffAgendado" : entry.name,
        color: liaStageColor(entry.description),
        builtin: false,
      })),
  ];
  const byKey = new Map(all.map((stage) => [stage.key, stage]));
  const settings = liaStageSettings(catalogs);
  const saved = settings.order;
  const ordered: LiaStage[] = [];
  if (Array.isArray(saved))
    for (const key of saved) {
      const stage = typeof key === "string" ? byKey.get(key) : undefined;
      if (stage && !ordered.includes(stage)) ordered.push(stage);
    }
  for (const stage of all) if (!ordered.includes(stage)) ordered.push(stage);
  // A validação é uma lista à parte e fica sempre antes das colunas do kanban.
  const validation = ordered.findIndex((stage) => stage.key === "validation");
  if (validation > 0) ordered.unshift(...ordered.splice(validation, 1));
  const reordered = ordered.some((stage, index) => stage !== all[index]);
  const renamed = Object.keys(settings.names).length > 0;
  // Sem ajustes, os nomes continuam como sempre foram exibidos.
  if (!reordered && !renamed && !Object.keys(settings.colors).length)
    return ordered;
  return ordered.map((stage, index) => ({
    ...stage,
    color: settings.colors[stage.key] ?? stage.color,
    label:
      reordered || renamed
        ? `${index + 1}. ${settings.names[stage.key] || liaStageName(stage.label)}`
        : stage.label,
  }));
}

export type LiaStageSettings = {
  order: string[];
  names: Record<string, string>;
  colors: Record<string, string>;
};

// Ordem, nomes e cores exibidos; só mudam o que aparece, não as regras da etapa.
export function liaStageSettings(catalogs: LiaCatalog[]): LiaStageSettings {
  const saved = parseJson(liaStageOrderEntry(catalogs)?.description);
  const pick = (value: unknown, valid: (text: string) => boolean) =>
    Object.fromEntries(
      Object.entries(
        value && typeof value === "object" ? (value as object) : {},
      ).filter(
        (entry): entry is [string, string] =>
          typeof entry[1] === "string" && valid(entry[1].trim()),
      ),
    );
  return {
    order: Array.isArray(saved.order)
      ? saved.order.filter((key): key is string => typeof key === "string")
      : [],
    names: pick(saved.names, (text) => text.length > 0),
    colors: pick(saved.colors, (text) => /^#[0-9a-f]{6}$/i.test(text)),
  };
}

export function activeLiaStages(catalogs: LiaCatalog[]): LiaStage[] {
  return orderedLiaStages(catalogs);
}

export function liaStageForStatus(
  status: string,
  stages: readonly LiaStage[] = LIA_STAGES,
): LiaStage {
  return stages.find((stage) => stage.statuses.includes(status)) ?? stages[0];
}

export function liaKanbanMove(
  currentStatus: string,
  target: LiaStage,
  finalFollowupDays: number,
): { status?: string; reason?: string } {
  if (target.statuses.includes(currentStatus)) return {};
  if (currentStatus === "Validacao" || target.key === "validation")
    return { reason: "Faça a validação pela ficha do cliente." };
  if (currentStatus === "ConferenciaFinal")
    return {
      reason: "A conferência é decidida pela coordenação na ficha do cliente.",
    };
  if (currentStatus === "Concluida")
    return { reason: "Este acompanhamento já foi concluído." };
  if (
    currentStatus.toLowerCase().includes("cancel") ||
    target.target.toLowerCase().includes("cancel")
  )
    return { reason: "Gerencie o cancelamento pela ficha do cliente." };
  if (target.key === "completed")
    return {
      reason: "Conclua o acompanhamento pela conferência na ficha do cliente.",
    };
  if (
    target.key === "conference" &&
    (currentStatus !== "AcompanhamentoFinal" ||
      finalFollowupDays < LIA_FINAL_FOLLOWUP_DAYS)
  )
    return {
      reason:
        "Mantenha o cliente em Acompanhamento Final por pelo menos " +
        LIA_FINAL_FOLLOWUP_DAYS +
        " dias antes de enviar para conferência.",
    };
  return { status: target.target };
}

export function liaContractedPlan(detail: {
  liaPlan?: string;
  products?: Array<{ product?: string; plan?: string }>;
}): string {
  const products = Array.isArray(detail.products) ? detail.products : [];
  return (
    (typeof detail.liaPlan === "string" ? detail.liaPlan.trim() : "") ||
    [
      ...new Set(
        products
          .filter((entry) => entry && /\blia\b/i.test(entry.product ?? ""))
          .map((entry) =>
            typeof entry.plan === "string" ? entry.plan.trim() : "",
          )
          .filter(Boolean),
      ),
    ].join(" + ")
  );
}

export function liaPlanOptions(catalogs: LiaCatalog[]): string[] {
  return [
    ...new Set(
      catalogs
        .filter((entry) => entry.active)
        .flatMap((entry) => {
          if (entry.catalog === "liaPlan") return [entry.name];
          if (!/product/i.test(entry.catalog) || !/\blia\b/i.test(entry.name))
            return [];
          try {
            const detail = JSON.parse(entry.description ?? "{}");
            return Array.isArray(detail?.plans)
              ? detail.plans
                  .filter(
                    (plan: { active?: boolean; name?: string }) =>
                      plan.active !== false && plan.name?.trim(),
                  )
                  .map((plan: { name: string }) => plan.name.trim())
              : [];
          } catch {
            return [];
          }
        }),
    ),
  ];
}

export type LiaClientRow = {
  key: string;
  name: string;
  clientId: string;
  liaPlan: string;
  value: string;
  whatsapp: string;
  requestType: string;
  origin: string;
  owner: string;
  startDate: string;
};
export function liaClientRowError(row: LiaClientRow, today: string): string {
  if (
    !row.name.trim() ||
    !row.liaPlan.trim() ||
    !row.owner.trim() ||
    !row.requestType.trim() ||
    !row.origin.trim()
  )
    return "Preencha nome, plano, responsável, tipo de solicitação e origem.";
  if (!/^\d{6}$/.test(row.clientId))
    return "Informe o ID do cliente com 6 números.";
  const date = new Date(`${row.startDate}T12:00:00Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(row.startDate) ||
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== row.startDate ||
    row.startDate > today
  )
    return "Informe uma data de início válida, até hoje.";
  if (
    !row.value.trim() ||
    !Number.isFinite(Number(row.value)) ||
    Number(row.value) < 0 ||
    Number(row.value) > 1_000_000_000
  )
    return "Informe um valor válido para o cliente.";
  return "";
}

export function liaClientPayload(
  row: LiaClientRow,
  currentUser: string,
  completed: boolean,
  at: string,
  historyId: string,
) {
  return {
    action: "createWorkItem",
    module: "lia",
    recordType: "Projeto LIA",
    title: row.name.trim(),
    customerName: row.name.trim(),
    owner: row.owner,
    team: "LIA",
    status: completed ? "Concluida" : "Validacao",
    priority: "P3",
    amountCents: Math.round(Number(row.value) * 100),
    description: JSON.stringify({
      kind: "liaJourney",
      clientId: row.clientId,
      liaPlan: row.liaPlan.trim(),
      whatsapp: row.whatsapp,
      requestType: row.requestType,
      sector: row.origin,
      startDate: row.startDate,
      ...(completed ? { importedCompleted: true } : {}),
      history: [
        {
          id: historyId,
          text: completed
            ? "Cliente concluído importado para o Acompanhamento LIA."
            : "Cliente inserido manualmente para validação no Acompanhamento LIA.",
          at,
          author: currentUser,
        },
      ],
    }),
  };
}
