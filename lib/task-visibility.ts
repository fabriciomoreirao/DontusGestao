import { inDateRange } from "./date-range.ts";

type Task = {
  createdAt: string;
  updatedAt?: string;
  statusName: string;
  completedAt?: string | null;
  cancelled?: boolean;
  clientNotificationState: string;
};
type Status = { name: string; kanbanColumn?: string; isFinal?: boolean };
const normalize = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

/** Open work and unresolved client communication carry over to any period. */
export function taskVisibleInPeriod(
  task: Task,
  period: string,
  status?: Status,
): boolean {
  const names = normalize(
    `${status?.name || task.statusName} ${status?.kanbanColumn || ""}`,
  );
  if (task.cancelled || /cancelad/.test(names)) {
    return (
      inDateRange(task.createdAt, period) || inDateRange(task.updatedAt, period)
    );
  }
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
  if (!resolved) return true;
  const noticeFinished = [
    "cliente informado",
    "cliente avisado",
    "sem necessidade",
  ].includes(normalize(task.clientNotificationState));
  return !noticeFinished || inDateRange(task.createdAt, period);
}
