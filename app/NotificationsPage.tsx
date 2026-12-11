"use client";

import { useEffect, useId, useState } from "react";
import {
  Bell,
  BellOff,
  CalendarDays,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Search,
  ListChecks,
  X,
} from "lucide-react";
import type { AppNotification } from "@/lib/notifications";
import {
  EMPTY_NOTIFICATION_FILTERS,
  NOTIFICATION_CATEGORY_LABELS,
  groupNotificationsByDay,
  hasActiveFilters,
  type NotificationFilters,
  type NotificationStatusFilter,
} from "@/lib/notification-filters";
import {
  NotificationAvatar,
  displayOf,
  notificationDate,
} from "@/app/NotificationCenter";
import DateRangeFilter from "@/app/DateRangeFilter";
import { accessDeniedMessage } from "@/lib/access-session";
import {
  MAX_DISMISSED_NOTIFICATIONS,
  NOTIFICATION_PAGE_SIZE,
  type NotificationPage,
} from "@/lib/notification-pages";
import { dateRangeBounds } from "@/lib/date-range";
import "./notifications-page.css";

const STATUS_OPTIONS: Array<[NotificationStatusFilter, string]> = [
  ["all", "Todas"],
  ["unread", "Não lidas"],
  ["read", "Lidas"],
];

/** Tela com todas as notificações: busca, filtros por situação, tipo e período. */
export default function NotificationsPage({
  dismissedIds,
  revision,
  busy,
  onClose,
  onOpen,
  onRead,
  onMarkAll,
  onUnauthorized,
}: {
  dismissedIds: ReadonlySet<string>;
  revision: AppNotification[];
  busy: boolean;
  onClose: () => void;
  onOpen: (entry: AppNotification) => void;
  onRead: (entries: AppNotification[]) => Promise<void>;
  onMarkAll: () => Promise<void>;
  onUnauthorized: (message?: string) => void;
}) {
  const [filters, setFilters] = useState<NotificationFilters>(
    EMPTY_NOTIFICATION_FILTERS,
  );
  const [selected, setSelected] = useState<Map<string, AppNotification>>(
    () => new Map(),
  );
  const [periodOpen, setPeriodOpen] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const periodId = useId();
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [pendingRead, setPendingRead] = useState(false);
  const updateRead = async (action: () => Promise<void>) => {
    setPendingRead(true);
    try {
      await action();
    } finally {
      setPendingRead(false);
      setReload((value) => value + 1);
    }
  };
  const [result, setResult] = useState<{
    key: string;
    data: NotificationPage;
  }>();
  const [failure, setFailure] = useState<{ key: string; message: string }>();
  const requestKey = JSON.stringify({
    page,
    query: filters.query,
    status: filters.status,
    category: filters.categories[0],
    from: filters.from,
    to: filters.to,
    sort: filters.sort,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
  const patch = (next: Partial<NotificationFilters>) => {
    setFilters((current) => ({ ...current, ...next }));
    setSelected(new Map());
    setPage(1);
  };

  useEffect(() => {
    const controller = new AbortController();
    setFailure(undefined);
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch("/api/notifications", {
          method: "POST",
          headers: { "content-type": "application/json" },
          cache: "no-store",
          signal: controller.signal,
          body: JSON.stringify({
            ...JSON.parse(requestKey),
            dismissedIds: [...dismissedIds].slice(-MAX_DISMISSED_NOTIFICATIONS),
          }),
        });
        if (response.status === 401) {
          const message = await accessDeniedMessage(response);
          if (!controller.signal.aborted) onUnauthorized(message);
          return;
        }
        const payload = await response.json();
        if (
          !response.ok ||
          !Array.isArray(payload.rows) ||
          payload.pageSize !== NOTIFICATION_PAGE_SIZE
        )
          throw new Error(
            payload.detail || "Não foi possível carregar as notificações.",
          );
        if (!controller.signal.aborted)
          setResult({ key: requestKey, data: payload as NotificationPage });
      } catch (error) {
        if (!controller.signal.aborted)
          setFailure({
            key: requestKey,
            message:
              error instanceof Error
                ? error.message
                : "Não foi possível carregar as notificações.",
          });
      }
    }, 180);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [requestKey, dismissedIds, revision, reload, onUnauthorized]);

  const current = result?.key === requestKey ? result.data : undefined;
  const error = failure?.key === requestKey ? failure.message : "";
  const unreadCount = result?.data.unreadCount;
  const totalAll = result?.data.totalAll;
  const categoryCounts = result?.data.categoryCounts ?? {};
  const total = current?.total ?? 0;
  const currentPage = current?.page ?? 1;
  const pages = Math.max(1, Math.ceil(total / NOTIFICATION_PAGE_SIZE));
  const groups = groupNotificationsByDay(current?.rows ?? []);
  const toggle = (entry: AppNotification) =>
    setSelected((current) => {
      const next = new Map(current);
      if (!next.delete(entry.id)) next.set(entry.id, entry);
      return next;
    });
  const categories = Object.keys(NOTIFICATION_CATEGORY_LABELS).filter(
    (key) => categoryCounts[key] || filters.categories.includes(key),
  );
  return (
    <section className="notifications-page" aria-label="Todas as notificações">
      <header className="notifications-page-head">
        <div className="notifications-page-title">
          <span className="notifications-page-icon">
            <Bell size={22} aria-hidden="true" />
          </span>
          <div>
            <h1>Notificações</h1>
            <p>
              {unreadCount === undefined
                ? "Carregando notificações…"
                : unreadCount > 0
                  ? unreadCount +
                    (unreadCount === 1 ? " não lida" : " não lidas") +
                    " de " +
                    totalAll
                  : "Tudo em dia · " + totalAll + " no total"}
            </p>
          </div>
        </div>
        <div className="notifications-page-actions">
          <button
            type="button"
            className="secondary-button"
            disabled={busy || !unreadCount || pendingRead}
            onClick={() => void updateRead(onMarkAll)}
          >
            <CheckCheck size={16} /> Marcar todas como lidas
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label="Fechar"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>
      </header>

      <div className="notifications-page-content">
        <div className="notifications-page-filter-panel">
          <div
            className="notifications-page-filters"
            role="group"
            aria-label="Filtrar notificações"
          >
            <label className="notifications-page-search">
              <Search size={16} aria-hidden="true" />
              <input
                type="search"
                value={filters.query}
                placeholder="Buscar pessoa, tarefa, cliente ou protocolo"
                aria-label="Buscar notificações"
                onChange={(event) => patch({ query: event.target.value })}
              />
            </label>
            <div
              className="notifications-page-status"
              role="group"
              aria-label="Situação"
            >
              {STATUS_OPTIONS.map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={filters.status === key}
                  onClick={() => patch({ status: key })}
                >
                  {label}
                </button>
              ))}
            </div>
            <select
              value={filters.categories[0] ?? ""}
              aria-label="Tipo de notificação"
              onChange={(event) =>
                patch({
                  categories: event.target.value ? [event.target.value] : [],
                })
              }
            >
              <option value="">Todos os tipos</option>
              {categories.map((key) => (
                <option key={key} value={key}>
                  {NOTIFICATION_CATEGORY_LABELS[key]} (
                  {categoryCounts[key] ?? 0})
                </option>
              ))}
            </select>
            <button
              type="button"
              className="secondary-button notifications-page-period-toggle"
              aria-expanded={periodOpen}
              aria-controls={periodId}
              data-filter-active={Boolean(filters.from || filters.to)}
              onClick={() => setPeriodOpen((open) => !open)}
            >
              <CalendarDays size={16} aria-hidden="true" /> Período
              {(filters.from || filters.to) && (
                <span
                  className="notification-unread-dot"
                  aria-label="Filtro ativo"
                />
              )}
            </button>
            <select
              value={filters.sort}
              aria-label="Ordem"
              onChange={(event) =>
                patch({
                  sort: event.target.value as NotificationFilters["sort"],
                })
              }
            >
              <option value="recent">Mais recentes</option>
              <option value="oldest">Mais antigas</option>
            </select>
            {(hasActiveFilters(filters) || filters.sort !== "recent") && (
              <button
                type="button"
                className="secondary-button"
                aria-label="Limpar todos os filtros"
                onClick={() => patch(EMPTY_NOTIFICATION_FILTERS)}
              >
                Limpar
              </button>
            )}
          </div>
          <div
            className="notifications-page-period"
            id={periodId}
            hidden={!periodOpen}
          >
            {periodOpen && (
              <DateRangeFilter
                value={
                  filters.from || filters.to
                    ? filters.from + ".." + filters.to
                    : ""
                }
                onChange={(value) => patch(dateRangeBounds(value))}
                label="Período das notificações"
              />
            )}
          </div>
        </div>
        <div className="notifications-page-results">
          {(selecting || Boolean(current?.selectableCount)) && (
            <div className="notifications-page-selection">
              <button
                type="button"
                className="secondary-button"
                disabled={busy || pendingRead}
                onClick={() => {
                  setSelecting(!selecting);
                  setSelected(new Map());
                }}
              >
                <ListChecks size={15} aria-hidden="true" />{" "}
                {selecting ? "Cancelar seleção" : "Selecionar"}
              </button>
              {selecting && selected.size > 0 && (
                <button
                  type="button"
                  className="secondary-button"
                  disabled={busy || pendingRead}
                  onClick={() => {
                    void updateRead(() => onRead([...selected.values()]));
                    setSelected(new Map());
                    setSelecting(false);
                  }}
                >
                  <CheckCheck size={15} aria-hidden="true" /> Marcar{" "}
                  {selected.size}{" "}
                  {selected.size === 1
                    ? "selecionada como lida"
                    : "selecionadas como lidas"}
                </button>
              )}
            </div>
          )}

          {error ? (
            <div className="notifications-page-empty" role="alert">
              <strong>{error}</strong>
              <button
                type="button"
                className="secondary-button"
                onClick={() => setReload((value) => value + 1)}
              >
                Tentar novamente
              </button>
            </div>
          ) : !current ? (
            <div className="notifications-page-empty" role="status">
              Carregando notificações…
            </div>
          ) : total === 0 ? (
            <div className="notifications-page-empty">
              <BellOff size={30} aria-hidden="true" />
              <strong>
                {hasActiveFilters(filters)
                  ? "Nenhuma notificação com esses filtros."
                  : "Nenhuma notificação por aqui."}
              </strong>
              {hasActiveFilters(filters) && (
                <button
                  type="button"
                  className="link-button"
                  onClick={() => patch(EMPTY_NOTIFICATION_FILTERS)}
                >
                  Limpar filtros
                </button>
              )}
            </div>
          ) : (
            <div className="notifications-page-list">
              <div className="notifications-page-scroll">
                {groups.map((group) => (
                  <section key={group.key || "sem-data"}>
                    <h2>{group.label}</h2>
                    {group.entries.map((entry) => {
                      const display = displayOf(entry);
                      const isUnread = !entry.read;
                      const canSelect = isUnread && entry.category !== "chat";
                      return (
                        <div
                          key={entry.id}
                          className={`notifications-page-row${isUnread ? " is-unread" : ""}`}
                        >
                          {selecting && (
                            <div className="notifications-page-checkbox">
                              {canSelect && (
                                <input
                                  type="checkbox"
                                  aria-label={"Selecionar: " + display.subject}
                                  checked={selected.has(entry.id)}
                                  onChange={() => toggle(entry)}
                                />
                              )}
                            </div>
                          )}
                          <button
                            type="button"
                            className="notifications-page-open"
                            onClick={() => onOpen(entry)}
                          >
                            <span className="notifications-page-unread">
                              {isUnread && (
                                <i
                                  className="notification-unread-dot"
                                  aria-label="Não lida"
                                />
                              )}
                            </span>
                            <NotificationAvatar entry={entry} />
                            <span className="notification-panel-body">
                              {(display.actor || display.action) && (
                                <span className="notification-panel-line">
                                  {display.actor && <b>{display.actor}</b>}{" "}
                                  {display.action}
                                </span>
                              )}
                              <strong>{display.subject}</strong>
                              {display.reference && (
                                <small>{display.reference}</small>
                              )}
                            </span>
                            <span className="notifications-page-side">
                              {display.status ? (
                                <span
                                  className={`notification-status tone-${display.status.tone}`}
                                >
                                  {display.status.label}
                                </span>
                              ) : (
                                <span className="notifications-page-type">
                                  {NOTIFICATION_CATEGORY_LABELS[
                                    entry.category
                                  ] ?? entry.category}
                                </span>
                              )}
                              <time
                                dateTime={entry.at}
                                title={notificationDate(entry.at)}
                              >
                                {notificationDate(entry.at).split(", ").at(-1)}
                              </time>
                            </span>
                            <ChevronRight size={15} aria-hidden="true" />
                          </button>
                        </div>
                      );
                    })}
                  </section>
                ))}
              </div>
              <nav
                className="record-pagination"
                aria-label="Páginas de notificações"
              >
                <span className="notifications-page-size">
                  <span>10 por página</span>
                  <span role="status" aria-live="polite">
                    {(currentPage - 1) * NOTIFICATION_PAGE_SIZE + 1}–
                    {Math.min(currentPage * NOTIFICATION_PAGE_SIZE, total)} de{" "}
                    {total}
                  </span>
                </span>
                <div>
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => setPage(currentPage - 1)}
                  >
                    <ChevronLeft size={15} aria-hidden="true" />
                    Anterior
                  </button>
                  <span aria-label={`Página ${currentPage} de ${pages}`}>
                    {currentPage}/{pages}
                  </span>
                  <button
                    type="button"
                    disabled={currentPage >= pages}
                    onClick={() => setPage(currentPage + 1)}
                  >
                    Seguinte
                    <ChevronRight size={15} aria-hidden="true" />
                  </button>
                </div>
              </nav>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
