import type { AppNotification } from "./notifications.ts";

export type NotificationStatusFilter = "all" | "unread" | "read";
export type NotificationSort = "recent" | "oldest";

export type NotificationFilters = {
  query: string;
  status: NotificationStatusFilter;
  // Vazio = todas as categorias.
  categories: string[];
  // Datas no formato AAAA-MM-DD, no horário de quem usa a tela.
  from: string;
  to: string;
  sort: NotificationSort;
};

export const EMPTY_NOTIFICATION_FILTERS: NotificationFilters = {
  query: "",
  status: "all",
  categories: [],
  from: "",
  to: "",
  sort: "recent",
};

export const NOTIFICATION_CATEGORY_LABELS: Record<string, string> = {
  task: "Tarefas",
  arrival: "Chegadas",
  comment: "Comentários",
  chat: "Chat",
  reminder: "Lembretes",
  notice: "Avisos",
  agenda: "Agenda",
};

const fold = (value: string) =>
  value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase("pt-BR");

const pad = (value: number) => String(value).padStart(2, "0");

export function localDateKey(value: string | number | Date): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Une as não lidas com o histórico de lidas, sem repetir e sem perder a ordem. */
export function mergeNotifications(
  unread: AppNotification[],
  history: AppNotification[],
): AppNotification[] {
  const seen = new Set(unread.map((entry) => entry.id));
  return [...unread, ...history.filter((entry) => !seen.has(entry.id))];
}

function searchText(entry: AppNotification) {
  const display = entry.display;
  return fold(
    [
      entry.title,
      entry.meta,
      display?.actor,
      display?.action,
      display?.subject,
      display?.reference,
      display?.status?.label,
    ]
      .filter(Boolean)
      .join(" "),
  );
}

export function filterNotifications(
  list: AppNotification[],
  filters: NotificationFilters,
  unreadIds: ReadonlySet<string>,
  dayKey: (value: string) => string = localDateKey,
): AppNotification[] {
  const query = fold(filters.query.trim());
  const filtered = list.filter((entry) => {
    const isUnread = unreadIds.has(entry.id);
    if (filters.status === "unread" && !isUnread) return false;
    if (filters.status === "read" && isUnread) return false;
    if (
      filters.categories.length &&
      !filters.categories.includes(entry.category)
    )
      return false;
    if (filters.from || filters.to) {
      const day = dayKey(entry.at);
      if (
        !day ||
        (filters.from && day < filters.from) ||
        (filters.to && day > filters.to)
      )
        return false;
    }
    return !query || searchText(entry).includes(query);
  });
  const direction = filters.sort === "oldest" ? 1 : -1;
  return filtered.sort(
    (a, b) =>
      direction * (Date.parse(a.at) - Date.parse(b.at)) ||
      a.id.localeCompare(b.id),
  );
}

export function countByCategory(
  list: AppNotification[],
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const entry of list)
    counts[entry.category] = (counts[entry.category] ?? 0) + 1;
  return counts;
}

export function hasActiveFilters(filters: NotificationFilters) {
  return (
    Boolean(filters.query.trim()) ||
    filters.status !== "all" ||
    filters.categories.length > 0 ||
    Boolean(filters.from) ||
    Boolean(filters.to)
  );
}

const WEEKDAYS = [
  "domingo",
  "segunda-feira",
  "terça-feira",
  "quarta-feira",
  "quinta-feira",
  "sexta-feira",
  "sábado",
];

/** "Hoje", "Ontem" ou "terça-feira, 09/12/2026". */
export function notificationDayLabel(key: string, now = Date.now()) {
  if (!key) return "Sem data";
  if (key === localDateKey(now)) return "Hoje";
  if (key === localDateKey(now - 86400000)) return "Ontem";
  const [year, month, day] = key.split("-").map(Number);
  const weekday = WEEKDAYS[new Date(year, month - 1, day).getDay()];
  return `${weekday}, ${pad(day)}/${pad(month)}/${year}`;
}

export function groupNotificationsByDay(
  list: AppNotification[],
  now = Date.now(),
): Array<{ key: string; label: string; entries: AppNotification[] }> {
  const groups: Array<{
    key: string;
    label: string;
    entries: AppNotification[];
  }> = [];
  for (const entry of list) {
    const key = localDateKey(entry.at);
    const last = groups.at(-1);
    if (last && last.key === key) last.entries.push(entry);
    else
      groups.push({
        key,
        label: notificationDayLabel(key, now),
        entries: [entry],
      });
  }
  return groups;
}
