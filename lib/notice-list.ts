import { chatDayKey } from "./chat-days.ts";

type ListedNotice = {
  id: string;
  isRead: boolean;
  publishedAt: string;
};

export type NoticeFilter = "unread" | "all";

/**
 * Lista de avisos separada em "Hoje" e "Anteriores", do mais novo para o mais antigo.
 * Avisos lidos nesta visita (`kept`) continuam em "Não lidos" para não sumirem durante a leitura.
 */
export function groupNotices<T extends ListedNotice>(
  notices: T[],
  filter: NoticeFilter,
  kept: ReadonlySet<string>,
  limit: number,
  now: number = Date.now(),
) {
  const listed = notices
    .filter(
      (notice) => filter === "all" || !notice.isRead || kept.has(notice.id),
    )
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
  const visible = listed.slice(0, limit);
  const today = chatDayKey(now);
  const isToday = (notice: T) => chatDayKey(notice.publishedAt) === today;
  return {
    groups: [
      { label: "Hoje", items: visible.filter(isToday) },
      {
        label: "Anteriores",
        items: visible.filter((notice) => !isToday(notice)),
      },
    ].filter((group) => group.items.length > 0),
    remaining: listed.length - visible.length,
  };
}
