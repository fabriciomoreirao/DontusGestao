import { inDateRange } from "./date-range.ts";

export function developmentVisibleInPeriod(
  stage: string,
  item: { created_at: string; updated_at: string },
  period: string,
): boolean {
  if (stage.trim().toLocaleLowerCase("pt-BR") !== "em produção") return true;
  return (
    inDateRange(item.created_at, period) || inDateRange(item.updated_at, period)
  );
}

type Release = { id: string; title: string };
type Entry<T> = {
  item: T;
  processStage: string;
  versionId?: string;
  versionName?: string;
};

export function groupDevelopmentBoard<T>(
  entries: readonly Entry<T>[],
  releases: readonly Release[],
  stages: readonly string[],
) {
  const byId = new Map(releases.map((release) => [release.id, release]));
  const byName = new Map(
    [...releases].reverse().map((release) => [release.title, release]),
  );
  const stageIndexes = new Map(stages.map((stage, index) => [stage, index]));
  const stageTotals = stages.map(() => 0);
  function createRow(key: string, title: string) {
    return { key, title, total: 0, cells: stages.map((): T[] => []) };
  }

  const releaseRows = new Map(
    releases.map((release) => [
      release.id,
      createRow("release:" + release.id, release.title),
    ]),
  );
  const legacyRows = new Map<string, ReturnType<typeof createRow>>();
  const unversioned = createRow("unversioned", "Sem versão");

  for (const entry of entries) {
    const column = stageIndexes.get(entry.processStage);
    if (column === undefined) continue;
    const name = entry.versionName?.trim();
    const release = entry.versionId
      ? byId.get(entry.versionId)
      : name
        ? byName.get(name)
        : undefined;
    let row = release?.id ? releaseRows.get(release.id) : undefined;
    if (!row) {
      if (!entry.versionId && !name) row = unversioned;
      else {
        const key = entry.versionId
          ? "missing:" + entry.versionId
          : "legacy:" + name;
        row =
          legacyRows.get(key) ?? createRow(key, name || "Versão indisponível");
        legacyRows.set(key, row);
      }
    }
    row.cells[column].push(entry.item);
    row.total++;
    stageTotals[column]++;
  }

  return {
    rows: [
      ...releaseRows.values(),
      ...legacyRows.values(),
      ...(unversioned.total > 0 ? [unversioned] : []),
    ],
    stageTotals,
  };
}
