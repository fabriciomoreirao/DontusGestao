export const TASK_QUICK_NOTICE_EVENT = "dontus:task-quick-notice";
export const TASK_QUICK_NOTICE_DURATION_MS = 3_000;

export type TaskQuickNotice = {
  kind: "completed" | "resumed" | "priority";
  heading: string;
  detail: string;
};

type TaskModuleSummary = {
  tasks: Array<{
    id: string;
    title: string;
    completedAt?: string | null;
    cancelled?: boolean;
  }>;
  statuses: Array<{ id: string; name: string; isFinal: boolean }>;
};

type PriorityNotification = {
  id: string;
  eventType: string;
  message: string;
  read: boolean;
};

export function announceTask(notice: TaskQuickNotice) {
  window.dispatchEvent(
    new CustomEvent(TASK_QUICK_NOTICE_EVENT, { detail: notice }),
  );
}

// `before` é o estado anterior à operação: só há aviso quando a tarefa é concluída ou retomada.
export function taskStatusNotice(
  payload: Record<string, unknown>,
  before?: TaskModuleSummary | null,
): TaskQuickNotice | undefined {
  if (payload.action !== "changeTaskStatus") return;
  const status = before?.statuses.find(
    (entry) => entry.id === payload.statusId,
  );
  if (!status || /cancel/i.test(status.name)) return;
  const task = before?.tasks.find((entry) => entry.id === payload.taskId);
  if (!task) return;
  if (!status.isFinal)
    return task.completedAt
      ? { kind: "resumed", heading: "Tarefa retomada", detail: task.title }
      : undefined;
  if (task.completedAt && !task.cancelled) return;
  return { kind: "completed", heading: "Tarefa concluída", detail: task.title };
}

// Mensagem única dos kanbans: a primeira linha vira o título do aviso e a segunda, o nome do card.
export function cardMovedMessage(title: string, stage: string) {
  return `Movido para ${stage}\n${title}`;
}

export function splitNoticeMessage(message: string) {
  const [heading, ...rest] = message.split("\n");
  return { heading, detail: rest.join(" ").trim() };
}

export function versionCompletionNotice(count: number): TaskQuickNotice {
  return {
    kind: "completed",
    heading: "Versão concluída",
    detail: count === 1 ? "1 tarefa concluída" : `${count} tarefas concluídas`,
  };
}

export function unseenPriorityNotifications<T extends PriorityNotification>(
  notifications: readonly T[],
  shown: ReadonlySet<string>,
): T[] {
  return notifications.filter(
    (entry) =>
      entry.eventType === "priority_requested" &&
      !entry.read &&
      !shown.has(entry.id),
  );
}

// Vários pedidos de uma vez viram um aviso só, para não aparecer um atrás do outro.
export function priorityNotice(
  notifications: readonly PriorityNotification[],
): TaskQuickNotice | undefined {
  if (!notifications.length) return;
  return {
    kind: "priority",
    heading: "Tarefa com prioridade",
    detail:
      notifications.length === 1
        ? notifications[0].message.replace(/^Tarefa com prioridade:\s*/, "")
        : `${notifications.length} tarefas aguardando você`,
  };
}

// Avisos "Avisar o cliente" criados antes desta mudança: seguem na lista de avisos, sem popup.
export function isTaskClientNotice(notice: { title: string; body: string }) {
  return (
    notice.title.startsWith("Avisar o cliente · ") &&
    notice.body.includes("[TASK_LINK:")
  );
}
