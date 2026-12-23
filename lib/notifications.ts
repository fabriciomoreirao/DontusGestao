import { waitingQueueNeedsContact } from "./waitingQueue.ts";
export type NotificationTone =
  "info" | "success" | "warning" | "danger" | "neutral";
// Texto já pronto para o painel de notificações: "<actor> <action>", o assunto,
// a referência (protocolo, cliente) e o selo de situação.
export type NotificationDisplay = {
  actor?: string;
  action: string;
  subject: string;
  reference?: string;
  status?: { label: string; tone: NotificationTone };
};
export type AppNotification = {
  id: string;
  title: string;
  meta: string;
  module: string;
  at: string;
  sourceId: string;
  category:
    "arrival" | "comment" | "task" | "chat" | "reminder" | "notice" | "agenda";
  targetUrl?: string;
  roomId?: string;
  count?: number;
  messageId?: string;
  display?: NotificationDisplay;
  actorPhotoUrl?: string;
  // Só preenchido com includeRead: a notificação já foi lida (marcada no servidor).
  read?: boolean;
};

const TASK_EVENT_DISPLAY: Record<
  string,
  { action: string; status: NonNullable<NotificationDisplay["status"]> }
> = {
  assigned: {
    action: "atribuiu uma tarefa a você",
    status: { label: "Atribuída a você", tone: "info" },
  },
  transferred: {
    action: "transferiu uma tarefa para você",
    status: { label: "Transferida", tone: "info" },
  },
  comment_added: {
    action: "comentou na tarefa",
    status: { label: "Novo comentário", tone: "neutral" },
  },
  client_contact_requested: {
    action: "pediu para avisar o cliente",
    status: { label: "Avisar cliente", tone: "warning" },
  },
  approval_requested: {
    action: "enviou para sua aprovação",
    status: { label: "Aguardando aprovação", tone: "warning" },
  },
  task_completed: {
    action: "concluiu a tarefa",
    status: { label: "Concluída", tone: "success" },
  },
  priority_requested: {
    action: "pediu prioridade na tarefa",
    status: { label: "Prioridade", tone: "danger" },
  },
};

// Monta o texto do painel para uma notificação de tarefa. Sem tarefa conhecida,
// mantém a mensagem gravada pelo servidor como assunto.
export function taskNotificationDisplay(
  notification: { eventType: string; message: string; actorName?: string },
  task?: {
    protocol?: string;
    title?: string;
    customerName?: string;
    customerCode?: string;
  },
): NotificationDisplay {
  const event = TASK_EVENT_DISPLAY[notification.eventType];
  const customer = task?.customerName?.trim() || task?.customerCode?.trim();
  return {
    actor: notification.actorName?.trim() || undefined,
    action: event?.action ?? "atualizou a tarefa",
    subject: task?.title?.trim() || notification.message,
    reference:
      [task?.protocol?.trim(), customer].filter(Boolean).join(" · ") ||
      undefined,
    status: event?.status,
  };
}
type Item = {
  id: string;
  module: string;
  title: string;
  owner: string;
  team: string;
  record_type: string;
  description: string;
  created_at: string;
  updated_at: string;
  customer_id?: string | null;
  created_by?: string;
  assigned_at?: string | null;
  assigned_by?: string;
};
export type NotificationData = {
  user: {
    email: string;
    displayName: string;
    department: string;
    permissions: Array<{ screen: string; canView: boolean }>;
  };
  items: Item[];
  customers?: Array<{
    id: string;
    owner: string;
    cs_owner?: string;
    support_owner?: string;
  }>;
  access?: {
    employees: Array<{
      id: string;
      email: string;
      displayName: string;
      departmentName: string;
      departmentNames: string[];
    }>;
    users?: Array<{ id: string; email: string; createdAt: string }>;
  } | null;
  waitingQueueDirectory?: {
    employees: Array<{
      id: string;
      email: string;
      departmentId?: string | null;
      departmentIds?: string[];
      departmentName: string;
      departmentNames: string[];
    }>;
  } | null;
  assignmentDirectory?: {
    employees: Array<{
      id: string;
      email: string;
      displayName: string;
      departmentId?: string | null;
      departmentIds?: string[];
      departmentName: string;
      departmentNames: string[];
    }>;
  } | null;
  internalChatModule?: {
    currentUserId: string;
    rooms: Array<{
      isMuted?: boolean;
      id: string;
      name: string;
      unreadCount: number;
      lastMessageAt: string;
      messages: Array<{
        id: string;
        senderUserId: string;
        senderName: string;
        senderPhotoDataUrl?: string;
        body: string;
        type: string;
        createdAt: string;
        isUnread?: boolean;
        deletedAt?: string | null;
        mentions?: Array<{ userId: string }>;
      }>;
    }>;
  } | null;
  taskModule?: {
    notifications: Array<{
      id: string;
      taskId: string;
      eventType: string;
      message: string;
      read: boolean;
      createdAt: string;
      actorName?: string;
      actorPhotoDataUrl?: string;
    }>;
    tasks: Array<{
      id: string;
      assigneeUserId: string | null;
      assigneeName: string;
      protocol?: string;
      title?: string;
      customerName?: string;
      customerCode?: string;
    }>;
    collaborators: Array<{ id: string; email: string }>;
  } | null;
  noticesModule?: {
    notices: Array<{
      id: string;
      title: string;
      kind: string;
      authorUserId: string;
      authorPhotoDataUrl?: string;
      active: boolean;
      visibleToCurrentUser: boolean;
      isRead: boolean;
      publishedAt: string;
    }>;
  } | null;
  agendaModule?: {
    collaborators: Array<{ id: string; email: string }>;
    commitments: Array<{
      id: string;
      title: string;
      startsAt: string;
      responsibleUserId: string;
      responsibleName: string;
      participantUserIds: string[];
      statusName: string;
    }>;
  } | null;
  suggestionModule?: {
    suggestions: Array<{
      id: string;
      name: string;
      responsibleName: string;
      comments: Array<{
        id: string;
        authorName: string;
        authorPhotoDataUrl?: string;
        createdAt: string;
        body: string;
      }>;
    }>;
  } | null;
};
const normalize = (value: unknown) =>
  String(value ?? "")
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");
const object = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
const string = (value: unknown) => (typeof value === "string" ? value : "");
const array = (value: unknown): unknown[] =>
  Array.isArray(value) ? value : [];
const parse = (value: string) => {
  try {
    return object(JSON.parse(value));
  } catch {
    return {};
  }
};
const validDate = (value: string) => Number.isFinite(Date.parse(value));
const isComment = (entry: Record<string, unknown>, collection: string) => {
  if (collection === "comments" || collection === "bugReports") return true;
  const type = normalize(entry.kind || entry.type);
  if (type) return /coment|follow.?up|feedback|observa|interacao/.test(type);
  return collection === "interactions";
};
function targetUrl(item: Item, detail: Record<string, unknown>) {
  const params = new URLSearchParams({ mod: item.module, card: item.id });
  if (item.module === "cs")
    params.set(
      "csFlow",
      detail.kind === "enterpriseNetwork"
        ? "enterprise"
        : detail.track === "retention"
          ? "evolution"
          : "onboarding",
    );
  if (item.module === "commercial") {
    params.set(
      "commercialFlow",
      /retencao/.test(normalize(item.record_type)) ? "retention" : "crm",
    );
    params.set("lead", item.id);
  }
  if (item.module === "cancellations") params.set("cancellation", item.id);
  return `/?${params}`;
}
// Marcar um aviso de evento como lido no servidor confirma a presença da pessoa. Isso só pode
// acontecer pelo botão "Confirmar presença"; no sino, a leitura dele vale apenas neste navegador.
export const isEventNotice = (
  entry: Pick<AppNotification, "category" | "meta">,
) => entry.category === "notice" && entry.meta === "Evento";

// includeRead: também devolve as notificações do servidor que já foram lidas (tarefas,
// avisos e lembretes), marcadas com read: true, para o histórico do painel.
export function buildNotifications(
  data: NotificationData,
  now: number,
  options: { includeRead?: boolean } = {},
): AppNotification[] {
  const includeRead = options.includeRead === true;
  const entries: AppNotification[] = [];
  const self = new Set([
    normalize(data.user.email),
    normalize(data.user.displayName),
  ]);
  const directory =
    data.assignmentDirectory?.employees ?? data.access?.employees ?? [];
  const employee = directory.find(
    (entry) => normalize(entry.email) === normalize(data.user.email),
  );
  const userId =
    data.internalChatModule?.currentUserId ||
    employee?.id ||
    data.agendaModule?.collaborators.find(
      (entry) => normalize(entry.email) === normalize(data.user.email),
    )?.id ||
    data.taskModule?.collaborators.find(
      (entry) => normalize(entry.email) === normalize(data.user.email),
    )?.id;
  if (userId) self.add(normalize(userId));
  const isSelf = (value: unknown) =>
    Boolean(value) && self.has(normalize(value));
  const canView = (screen: string) =>
    data.user.permissions.some(
      (permission) => permission.screen === screen && permission.canView,
    );
  const employees = directory;
  const userNames = new Set(
    employees.flatMap((entry) => [
      normalize(entry.email),
      normalize(entry.displayName),
    ]),
  );
  const departments = new Set(
    [data.user.department, ...(employee?.departmentNames ?? [])]
      .map(normalize)
      .filter(Boolean),
  );
  const owns = (owner: unknown) => isSelf(owner);
  const receives = (item: Item) =>
    item.module === "waitingQueue"
      ? waitingQueueNeedsContact(
          item,
          data.user,
          data.waitingQueueDirectory?.employees ?? employees,
        )
      : owns(item.owner) ||
        (!userNames.has(normalize(item.owner)) &&
          (!item.owner ||
            /^(fila|triagem|coordenacao|nao atribuido|sem responsavel)/.test(
              normalize(item.owner),
            )) &&
          (departments.has(normalize(item.team)) ||
            /^(fila|triagem|coordenacao)/.test(normalize(item.owner))));
  const labels: Record<string, string> = {
    cs: "Acompanhamento",
    lia: "Acompanhamento LIA",
    waitingQueue: "Fila de espera",
    cancellations: "Cancelamentos",
    marketing: "Gestão de marketing",
    ti: "Desenvolvimento",
    serviceRequests: "Chamados",
    serviceFollowup: "Acompanhamento de chamados",
    commercial: "CRM",
    customers: "Clientes",
    admin: "Processo seletivo",
    hr: "Gestão RH",
    support: "Atendimentos",
    goals: "Metas",
    referrals: "Indicações",
  };
  const registeredAt = data.access?.users?.find((user) =>
    isSelf(user.email),
  )?.createdAt;
  const add = (entry: AppNotification) => {
    if (
      canView(entry.module) &&
      validDate(entry.at) &&
      (!registeredAt || Date.parse(entry.at) >= Date.parse(registeredAt))
    )
      entries.push(entry);
  };
  for (const item of data.items) {
    if (
      !canView(item.module) ||
      item.module === "internalChat" ||
      item.module === "reminders"
    )
      continue;
    const detail = parse(item.description);
    const url = targetUrl(item, detail);
    const assignmentAt = item.assigned_at || item.created_at;
    const incomingFrom = item.assigned_at ? item.assigned_by : item.created_by;
    const arrivalAllowed =
      (item.module === "cs" &&
        detail.kind !== "enterpriseNetwork" &&
        detail.kind !== "csSettings") ||
      [
        "waitingQueue",
        "cancellations",
        "lia",
        "serviceRequests",
        "serviceFollowup",
      ].includes(item.module) ||
      (item.module === "marketing" && detail.kind === "marketingRequest") ||
      (item.module === "ti" && detail.kind === "developmentTask");
    if (
      arrivalAllowed &&
      receives(item) &&
      (!isSelf(incomingFrom) || item.module === "waitingQueue")
    )
      add({
        id: `arrival-${item.id}-${item.assigned_at || "created"}`,
        sourceId: item.id,
        category: "arrival",
        title: `${item.title} chegou para você`,
        meta:
          item.module === "cs"
            ? detail.track === "retention"
              ? "Acompanhamento Retenção"
              : "Acompanhamento Ativação"
            : labels[item.module] || item.module,
        module: item.module,
        at: assignmentAt,
        targetUrl: url,
      });
    if (detail.kind === "enterpriseNetwork" && receives(item))
      for (const value of array(detail.units)) {
        const unit = object(value),
          unitId = string(unit.id);
        if (!unitId) continue;
        const history = array(detail.history)
          .map(object)
          .find(
            (entry) =>
              entry.unitId === unitId &&
              /cadastro|vincul|direcion/.test(
                normalize(entry.type || entry.kind || entry.text),
              ),
          );
        const actor =
          history?.user || history?.author || history?.actor || unit.createdBy;
        if (isSelf(actor)) continue;
        add({
          id: `network-${item.id}-${unitId}`,
          sourceId: item.id,
          category: "arrival",
          title: `${string(unit.name) || "Cliente"} direcionado para ${item.title}`,
          meta: "Contas estratégicas",
          module: "cs",
          at:
            string(
              history?.createdAt ||
                history?.at ||
                unit.createdAt ||
                unit.implementationAt,
            ) || item.created_at,
          targetUrl: url,
        });
      }
    let responsible = item.owner;
    if (item.record_type === "Comentário do cliente")
      responsible =
        data.customers?.find((customer) => customer.id === item.customer_id)
          ?.owner || responsible;
    if (item.module === "admin" && detail.processId)
      responsible =
        data.items.find((parent) => parent.id === detail.processId)?.owner ||
        responsible;
    if (!owns(responsible)) continue;
    const visit = (
      node: Record<string, unknown>,
      path: string,
      depth: number,
    ) => {
      if (depth > 4) return;
      for (const [key, value] of Object.entries(node)) {
        if (key === "history" && array(node.comments).length) continue;
        if (
          [
            "comments",
            "follows",
            "history",
            "interactions",
            "bugReports",
          ].includes(key) &&
          Array.isArray(value)
        )
          value.forEach((raw, index) => {
            const entry: Record<string, unknown> =
              typeof raw === "string" ? { text: raw } : object(raw);
            if (!isComment(entry, key)) return;
            const author =
              entry.authorUserId ||
              entry.authorName ||
              entry.author ||
              entry.by ||
              entry.user ||
              entry.actor ||
              entry.createdBy;
            if (isSelf(author)) return;
            const text = string(entry.text || entry.body || entry.comment);
            if (!text) return;
            const at =
              string(entry.createdAt || entry.at || entry.date) ||
              item.created_at;
            if (Date.parse(at) < Date.parse(item.created_at)) return;
            const identity =
              string(entry.id) ||
              string(entry.createdAt || entry.at) ||
              String(index);
            add({
              id: `comment-${item.id}-${path}${key}-${identity}`,
              sourceId: item.id,
              category: "comment",
              title: `Novo comentário em ${item.title}`,
              meta: `${labels[item.module] || item.module} · ${string(author) || "Comentário"}: ${text.slice(0, 160)}`,
              module: item.module,
              at,
              targetUrl: url,
            });
          });
        else if (["units", "details", "onboarding"].includes(key)) {
          if (Array.isArray(value))
            value.forEach((entry, index) =>
              visit(
                object(entry),
                `${path}${key}.${string(object(entry).id) || index}.`,
                depth + 1,
              ),
            );
          else visit(object(value), `${path}${key}.`, depth + 1);
        }
      }
    };
    visit(detail, "", 0);
  }
  for (const notification of data.taskModule?.notifications ?? []) {
    const task = data.taskModule?.tasks.find(
      (task) => task.id === notification.taskId,
    );
    const workflowNotice = [
      "client_contact_requested",
      "approval_requested",
      "task_completed",
      "priority_requested",
    ].includes(notification.eventType);
    if (
      (notification.read && !includeRead) ||
      ![
        "assigned",
        "transferred",
        "comment_added",
        "client_contact_requested",
        "approval_requested",
        "task_completed",
        "priority_requested",
      ].includes(notification.eventType) ||
      !task ||
      (!workflowNotice &&
        !(
          !task.assigneeUserId ||
          owns(task.assigneeUserId) ||
          owns(task.assigneeName)
        ))
    )
      continue;
    add({
      id: `task-${notification.id}`,
      sourceId: notification.taskId,
      category: "task",
      title: notification.message,
      meta: "Tarefa",
      module: "tasks",
      at: notification.createdAt,
      targetUrl: `/?mod=tasks&task=${encodeURIComponent(notification.taskId)}`,
      display: taskNotificationDisplay(notification, task),
      actorPhotoUrl: notification.actorPhotoDataUrl || undefined,
      ...(includeRead ? { read: notification.read } : {}),
    });
  }
  for (const room of data.internalChatModule?.rooms ?? []) {
    const incoming = room.messages.filter(
      (message) => !isSelf(message.senderUserId),
    );
    const latest = incoming.at(-1);
    const mentioned = incoming
      .filter(
        (message) =>
          message.isUnread &&
          !message.deletedAt &&
          message.mentions?.some(
            (mention) =>
              mention.userId === data.internalChatModule?.currentUserId,
          ),
      )
      .at(-1);
    if (room.unreadCount <= 0 || (room.isMuted && !mentioned)) continue;
    const alertMessage = room.isMuted ? mentioned : latest;
    const mentionNotice =
      alertMessage?.isUnread &&
      alertMessage.mentions?.some(
        (mention) => mention.userId === data.internalChatModule?.currentUserId,
      );
    add({
      id: `chat-${room.id}-${alertMessage?.id || `unread-${room.unreadCount}`}`,
      sourceId: room.id,
      category: "chat",
      title: mentionNotice
        ? `${alertMessage?.senderName} marcou você em ${room.name}`
        : `${room.unreadCount} nova(s) mensagem(ns) em ${room.name}`,
      meta: mentionNotice ? "Menção no chat interno" : "Chat interno",
      module: "internalChat",
      at: alertMessage?.createdAt || room.lastMessageAt,
      roomId: room.id,
      messageId: alertMessage?.id,
      count: room.unreadCount,
      actorPhotoUrl: alertMessage?.senderPhotoDataUrl || undefined,
    });
  }
  for (const notice of data.noticesModule?.notices ?? [])
    if (
      notice.active &&
      notice.visibleToCurrentUser &&
      (!notice.isRead || includeRead) &&
      !isSelf(notice.authorUserId)
    )
      add({
        id: `notice-${notice.id}`,
        sourceId: notice.id,
        category: "notice",
        title: notice.title,
        meta: notice.kind,
        module: "notices",
        at: notice.publishedAt,
        actorPhotoUrl: notice.authorPhotoDataUrl || undefined,
        ...(includeRead ? { read: notice.isRead } : {}),
      });
  for (const item of data.items.filter((item) => item.module === "reminders")) {
    const detail = parse(item.description),
      at = string(detail.nextAlertAt || detail.remindAt);
    if (
      detail.kind !== "systemReminder" ||
      !isSelf(detail.recipientEmail) ||
      (detail.seenAt && !includeRead) ||
      !validDate(at) ||
      Date.parse(at) > now
    )
      continue;
    add({
      id: `reminder-${item.id}-${at}`,
      sourceId: item.id,
      category: "reminder",
      title: string(detail.title) || item.title,
      meta: `Lembrete · ${string(detail.urgency) || "Aviso"}`,
      module: "reminders",
      at,
      ...(includeRead ? { read: Boolean(detail.seenAt) } : {}),
    });
  }
  for (const commitment of data.agendaModule?.commitments ?? []) {
    const minutes = (Date.parse(commitment.startsAt) - now) / 60_000;
    if (
      minutes < 0 ||
      minutes > 30 ||
      /cancel|conclu|finaliz/.test(normalize(commitment.statusName)) ||
      normalize(commitment.title).startsWith("[bloqueio comercial]")
    )
      continue;
    if (
      !owns(commitment.responsibleUserId) &&
      !owns(commitment.responsibleName) &&
      !commitment.participantUserIds.some(owns)
    )
      continue;
    add({
      id: `agenda-${commitment.id}-${commitment.startsAt}`,
      sourceId: commitment.id,
      category: "agenda",
      title: `${commitment.title} começa em até 30 minutos`,
      meta: "Agenda",
      module: "work",
      at: commitment.startsAt,
    });
  }
  for (const suggestion of data.suggestionModule?.suggestions ?? [])
    if (owns(suggestion.responsibleName))
      for (const comment of suggestion.comments) {
        if (isSelf(comment.authorName)) continue;
        add({
          id: `comment-suggestion-${comment.id}`,
          sourceId: suggestion.id,
          category: "comment",
          title: `Novo comentário em ${suggestion.name}`,
          meta: `Sugestões · ${comment.authorName}: ${comment.body.slice(0, 160)}`,
          module: "suggestions",
          at: comment.createdAt,
          actorPhotoUrl: comment.authorPhotoDataUrl || undefined,
          targetUrl: `/?mod=suggestions&card=${encodeURIComponent(suggestion.id)}`,
        });
      }
  return [...new Map(entries.map((entry) => [entry.id, entry])).values()].sort(
    (a, b) => Date.parse(b.at) - Date.parse(a.at),
  );
}

export function newlyReceived(
  previous: Iterable<string>,
  notifications: AppNotification[],
  dismissed: ReadonlySet<string>,
) {
  const known = new Set(previous);
  return notifications.filter(
    (entry) => !known.has(entry.id) && !dismissed.has(entry.id),
  );
}

export function ownMutationNotificationIds(
  before: AppNotification[],
  after: AppNotification[],
  payload: Record<string, unknown>,
  createdId?: string,
) {
  const previous = new Set(before.map((entry) => entry.id));
  const sources = new Set(
    [payload.id, payload.strategicNetworkId, createdId].filter(Boolean),
  );
  return after
    .filter(
      (entry) =>
        !previous.has(entry.id) &&
        sources.has(entry.sourceId) &&
        ["arrival", "comment"].includes(entry.category) &&
        !(entry.module === "waitingQueue" && entry.category === "arrival"),
    )
    .map((entry) => entry.id);
}
