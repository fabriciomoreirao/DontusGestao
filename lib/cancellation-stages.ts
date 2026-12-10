// Keep the stored stage ID so existing cards and transitions remain compatible.
export const cancellationStageLabel = (status: string) =>
  status === "Follow up" ? "Envio de backup" : status;

export const CANCELLATION_STAGE_CATALOG = "cancellationStage";
export const CANCELLATION_STAGE_ORDER_CATALOG = "cancellationStageOrder";
export const CANCELLATION_CUSTOM_STAGE_COLOR = "#06b6d4";

export type CancellationStageDef = {
  id: string;
  label: string;
  color: string;
  builtin: boolean;
  active: boolean;
  catalogId?: string;
};

type CatalogEntry = {
  id: string;
  catalog: string;
  name: string;
  description?: string;
  active: boolean;
};

// Built-in stages are used by the backend, indicators and linked journeys.
// They can be reordered but never removed or renamed.
export const BUILTIN_CANCELLATION_STAGES: CancellationStageDef[] = [
  { id: "Fila de espera", label: "Fila de espera", color: "#3b82f6", builtin: true, active: true },
  { id: "Em processo", label: "Em processo", color: "#f59e0b", builtin: true, active: true },
  { id: "Follow up", label: cancellationStageLabel("Follow up"), color: "#8b5cf6", builtin: true, active: true },
  { id: "Convertido", label: "Convertido", color: "#22c55e", builtin: true, active: true },
  { id: "Não convertido", label: "Não convertido", color: "#ef4444", builtin: true, active: true },
];

const TERMINAL = new Set(["Convertido", "Não convertido"]);

const parseJson = (value?: string): Record<string, unknown> => {
  try {
    const parsed = JSON.parse(value || "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
};

export const cancellationStageOrderEntry = (catalogs: CatalogEntry[]) =>
  catalogs.find((entry) => entry.catalog === CANCELLATION_STAGE_ORDER_CATALOG);

export function cancellationStageColor(value?: string) {
  const color = parseJson(value).color;
  return typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color)
    ? color
    : CANCELLATION_CUSTOM_STAGE_COLOR;
}

/**
 * Ordered list of kanban stages: built-ins plus the custom ones created in
 * settings. Use `visibleCancellationStages` to hide inactive ones.
 */
export function buildCancellationStages(
  catalogs: CatalogEntry[],
): CancellationStageDef[] {
  const builtinIds = new Set(BUILTIN_CANCELLATION_STAGES.map((s) => s.id));
  const custom: CancellationStageDef[] = [];
  for (const entry of catalogs) {
    if (entry.catalog !== CANCELLATION_STAGE_CATALOG) continue;
    const name = entry.name.trim();
    if (!name || builtinIds.has(name) || custom.some((s) => s.id === name))
      continue;
    custom.push({
      id: name,
      label: name,
      color: cancellationStageColor(entry.description),
      builtin: false,
      active: entry.active,
      catalogId: entry.id,
    });
  }
  const all = [...BUILTIN_CANCELLATION_STAGES, ...custom];
  const byId = new Map(all.map((stage) => [stage.id, stage]));
  const saved = parseJson(
    cancellationStageOrderEntry(catalogs)?.description,
  ).order;
  const ordered: CancellationStageDef[] = [];
  if (Array.isArray(saved))
    for (const id of saved) {
      const stage = typeof id === "string" ? byId.get(id) : undefined;
      if (stage && !ordered.includes(stage)) ordered.push(stage);
    }
  // Stages not yet ordered go at the end.
  for (const stage of all) if (!ordered.includes(stage)) ordered.push(stage);
  return ordered;
}

export const visibleCancellationStages = (
  stages: CancellationStageDef[],
  statusesInUse: Iterable<string> = [],
) => {
  const used = new Set(statusesInUse);
  return stages.filter((stage) => stage.active || used.has(stage.id));
};

export function nextCancellationStage(
  stages: CancellationStageDef[],
  current: string,
): string | undefined {
  if (TERMINAL.has(current)) return undefined;
  const index = stages.findIndex((stage) => stage.id === current);
  if (index < 0) return undefined;
  return stages.slice(index + 1).find((stage) => stage.active && stage.id !== "Não convertido")?.id;
}

export const moveCancellationStage = (
  ids: string[],
  from: string,
  to: string,
) => {
  const next = ids.filter((id) => id !== from);
  const at = next.indexOf(to);
  if (at < 0 || !ids.includes(from)) return ids;
  const fromIndex = ids.indexOf(from);
  const toIndex = ids.indexOf(to);
  next.splice(fromIndex < toIndex ? at + 1 : at, 0, from);
  return next;
};
