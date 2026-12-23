import { isEventNotice, type AppNotification } from "./notifications.ts";
import {
  countByCategory,
  EMPTY_NOTIFICATION_FILTERS,
  filterNotifications,
  NOTIFICATION_CATEGORY_LABELS,
  type NotificationFilters,
} from "./notification-filters.ts";

export const NOTIFICATION_PAGE_SIZE = 10;
export const MAX_DISMISSED_NOTIFICATIONS = 2000;

export type NotificationPageQuery = {
  page: number;
  filters: NotificationFilters;
  timeZone: string;
  dismissedIds: string[];
};

export type NotificationPage = {
  rows: AppNotification[];
  page: number;
  pageSize: number;
  total: number;
  totalAll: number;
  unreadCount: number;
  selectableCount: number;
  categoryCounts: Record<string, number>;
};

const validDate = (value: unknown) =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : "";

export function readNotificationPageQuery(
  input: Record<string, unknown>,
): NotificationPageQuery {
  const {
    page,
    query,
    category,
    status,
    from,
    to,
    sort,
    timeZone,
    dismissedIds,
  } = input;
  const filters: NotificationFilters = {
    ...EMPTY_NOTIFICATION_FILTERS,
    query: typeof query === "string" ? query.slice(0, 250) : "",
    categories:
      typeof category === "string" &&
      Object.hasOwn(NOTIFICATION_CATEGORY_LABELS, category)
        ? [category]
        : [],
    status: status === "read" || status === "unread" ? status : "all",
    from: validDate(from),
    to: validDate(to),
    sort: sort === "oldest" ? sort : "recent",
  };
  return {
    filters,
    page:
      typeof page === "number" && Number.isSafeInteger(page)
        ? Math.max(1, page)
        : 1,
    timeZone:
      typeof timeZone === "string" && timeZone.length <= 80 ? timeZone : "UTC",
    dismissedIds: Array.isArray(dismissedIds)
      ? dismissedIds
          .slice(-MAX_DISMISSED_NOTIFICATIONS)
          .filter(
            (id): id is string => typeof id === "string" && id.length <= 250,
          )
      : [],
  };
}

function localDayInZone(timeZone: string) {
  const options: Intl.DateTimeFormatOptions = {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone,
  };
  let formatter: Intl.DateTimeFormat;
  try {
    formatter = new Intl.DateTimeFormat("sv-SE", options);
  } catch {
    formatter = new Intl.DateTimeFormat("sv-SE", {
      ...options,
      timeZone: "UTC",
    });
  }
  return (value: string) => {
    const at = Date.parse(value);
    return Number.isNaN(at) ? "" : formatter.format(at);
  };
}

const persistentReadCategories = new Set(["task", "notice", "reminder"]);

export function notificationPage(
  feed: AppNotification[],
  query: NotificationPageQuery,
): NotificationPage {
  const dismissed = new Set(query.dismissedIds);
  const unreadIds = new Set(
    feed
      .filter(
        (entry) =>
          !entry.read &&
          ((persistentReadCategories.has(entry.category) &&
            !isEventNotice(entry)) ||
            !dismissed.has(entry.id)),
      )
      .map((entry) => entry.id),
  );
  const matching = filterNotifications(
    feed,
    { ...query.filters, categories: [] },
    unreadIds,
    localDayInZone(query.timeZone),
  );
  const [category] = query.filters.categories;
  const filtered = category
    ? matching.filter((entry) => entry.category === category)
    : matching;
  const total = filtered.length;
  const page = Math.min(
    query.page,
    Math.max(1, Math.ceil(total / NOTIFICATION_PAGE_SIZE)),
  );
  const offset = (page - 1) * NOTIFICATION_PAGE_SIZE;
  return {
    rows: filtered
      .slice(offset, offset + NOTIFICATION_PAGE_SIZE)
      .map((entry) => ({
        ...entry,
        read: !unreadIds.has(entry.id),
      })),
    page,
    pageSize: NOTIFICATION_PAGE_SIZE,
    total,
    totalAll: feed.length,
    unreadCount: unreadIds.size,
    selectableCount: filtered.filter(
      (entry) => entry.category !== "chat" && unreadIds.has(entry.id),
    ).length,
    categoryCounts: countByCategory(matching),
  };
}
