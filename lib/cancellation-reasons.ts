export type CancellationReasonOption = {
  id: string;
  catalog: string;
  name: string;
  active: boolean;
  previousNames?: readonly string[] | null;
};

type SavedReason = { reason?: string; reasonId?: string };

function displayKey(label: string) {
  return label
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function reasonKey(label: string) {
  const key = displayKey(
    label.replace(/^(?:[0-9#*]\uFE0F?\u20E3|[^\p{L}\p{N}])+/u, ""),
  );
  return key === "financeiro" ? "problemas financeiros" : key;
}

export function cancellationReasonOptions(
  catalog: readonly CancellationReasonOption[],
) {
  const options = new Map<string, CancellationReasonOption>();
  for (const option of catalog) {
    if (option.catalog !== "cancellationReason" || !option.active) continue;
    const key = reasonKey(option.name);
    const existing = options.get(key);
    if (
      !existing ||
      (displayKey(existing.name) !== key && displayKey(option.name) === key)
    ) {
      options.set(key, option);
    }
  }
  return [...options.values()];
}

export function findCancellationReason(
  saved: SavedReason,
  catalog: readonly CancellationReasonOption[],
) {
  const reasons = catalog.filter(
    (option) => option.catalog === "cancellationReason",
  );
  const byId = reasons.find((option) => option.id === saved.reasonId);
  const key = reasonKey(byId?.name ?? saved.reason ?? "");
  if (!key) return byId;
  const activeMatch = cancellationReasonOptions(reasons).find(
    (option) => reasonKey(option.name) === key,
  );
  if (byId) return activeMatch ?? byId;
  const byName =
    activeMatch ?? reasons.find((option) => reasonKey(option.name) === key);
  if (byName) return byName;
  const byPreviousName = reasons.filter((option) =>
    option.previousNames?.some((name) => reasonKey(name) === key),
  );
  return byPreviousName.length === 1 ? byPreviousName[0] : undefined;
}

export function cancellationReasonLabel(
  saved: SavedReason,
  catalog: readonly CancellationReasonOption[],
) {
  return (
    findCancellationReason(saved, catalog)?.name || saved.reason?.trim() || ""
  );
}

export function cancellationReasonCounts(reasons: readonly string[]) {
  const counts = new Map<string, { name: string; value: number }>();
  for (const reason of reasons) {
    const name = reason || "Não informado";
    const key = reasonKey(name) || name;
    const count = counts.get(key);
    if (count) count.value++;
    else counts.set(key, { name, value: 1 });
  }
  return [...counts.values()].sort((a, b) => b.value - a.value);
}
