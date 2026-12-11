import { inDateRange } from "./date-range.ts";

type Task = {
  createdAt: string;
  statusName: string;
  completedAt?: string | null;
  cancelled?: boolean;
};
type Status = { name: string; kanbanColumn?: string; isFinal?: boolean };
const normalize = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

/** Only resolved tasks are restricted to their creation period. */
export function taskVisibleInPeriod(
  task: Task,
  period: string,
  status?: Status,
): boolean {
  const names = normalize(
    `${status?.name || task.statusName} ${status?.kanbanColumn || ""}`,
  );
  if (task.cancelled || /cancelad/.test(names)) return true;
  if (
    /\b(pendente|aberta?|aberto|em andamento|em progresso|aguardando aprovacao)\b/.test(
      names,
    )
  )
    return true;
  const resolved = Boolean(
    status?.isFinal ||
    /concluid|resolvid/.test(names) ||
    (!status && task.completedAt),
  );
  return !resolved || inDateRange(task.createdAt, period);
}
