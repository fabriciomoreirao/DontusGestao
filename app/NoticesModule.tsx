"use client";
import { workspaceFileUrl } from "@/lib/workspace-upload";

import PaginatedItems from "@/app/PaginatedItems";
import CommentInput, { CommentContent } from "@/app/CommentInput";
import { commentFormatting } from "@/lib/comment-formatting";
import { splitComment } from "@/lib/comment-files";
import { chatDayKey } from "@/lib/chat-days";
import { groupNotices, type NoticeFilter } from "@/lib/notice-list";

import SearchablePeopleSelect from "@/app/SearchablePeopleSelect";

import {
  Bell,
  CalendarDays,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  Eye,
  ImagePlus,
  Info,
  Megaphone,
  Pencil,
  PhoneCall,
  Plus,
  Power,
  Trash2,
  TriangleAlert,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { FormEvent, useMemo, useRef, useState } from "react";
import MediaUploadField from "@/app/MediaUploadField";

export type NoticeRecipientStatus = {
  userId: string;
  userName: string;
  photoDataUrl: string;
  viewedAt: string | null;
  confirmedAt: string | null;
};

export type CompanyNotice = {
  id: string;
  title: string;
  body: string;
  type: "Informativo" | "Importante" | "Urgente";
  kind: "Aviso" | "Evento";
  audience: "Todos" | "Colaborador";
  targetUserId: string | null;
  targetUserName: string;
  authorUserId: string;
  authorName: string;
  imageDataUrl: string;
  publishedAt: string;
  eventAt: string | null;
  expiresAt: string | null;
  active: boolean;
  visibleToCurrentUser: boolean;
  isRead: boolean;
  viewedAt: string | null;
  readAt: string | null;
  viewedCount: number;
  readCount: number;
  recipients: NoticeRecipientStatus[];
  updatedAt: string;
};

export type NoticesModuleData = { notices: CompanyNotice[] };
export type NoticeEmployee = {
  id: string;
  displayName: string;
  photoDataUrl: string;
  active: boolean;
};

type Operate = (
  payload: Record<string, unknown>,
  success: string,
) => Promise<{ id?: string } | false>;

const dateTime = (value?: string | null) =>
  value
    ? new Intl.DateTimeFormat("pt-BR", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(value))
    : "—";

const inputDateTime = (value?: string | null) => {
  if (!value) return "";
  const date = new Date(value);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
};

const audienceLabel = (notice: CompanyNotice) =>
  notice.audience === "Colaborador" ? notice.targetUserName : "Toda a empresa";
const confirmationLabel = (notice: CompanyNotice) =>
  notice.kind === "Evento" ? "Confirmar presença" : "Confirmar leitura";
const taskLink = (notice: CompanyNotice) =>
  notice.body.match(/\[TASK_LINK:([^\]]+)\]/)?.[1] ?? "";
const visibleBody = (notice: CompanyNotice) =>
  notice.body.replace(/\s*\[TASK_LINK:[^\]]+\]/g, "").trim();
const openTask = async (notice: CompanyNotice) => {
  const link = taskLink(notice);
  if (!link) return;
  if (!notice.isRead) {
    // Abrir a tarefa confirma a leitura. O envio continua mesmo com a troca de
    // página (keepalive) e uma falha ou demora aqui não impede de abrir a tarefa.
    const request = fetch("/api/operations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "markNoticeRead", id: notice.id }),
      keepalive: true,
    }).catch(() => undefined);
    await Promise.race([
      request,
      new Promise((resolve) => window.setTimeout(resolve, 800)),
    ]);
  }
  window.location.href = link;
};
const NOTICE_PAGE = 30;
const shortDate = (value?: string | null) =>
  value
    ? new Intl.DateTimeFormat("pt-BR", {
        day: "2-digit",
        month: "short",
      }).format(new Date(value))
    : "—";
const publishedLabel = (value: string) =>
  chatDayKey(value) === chatDayKey(Date.now())
    ? new Intl.DateTimeFormat("pt-BR", {
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(value))
    : shortDate(value);

function NoticeIcon({
  type,
  kind,
}: {
  type: CompanyNotice["type"];
  kind?: CompanyNotice["kind"];
}) {
  if (kind === "Evento") return <CalendarDays size={18} />;
  if (type === "Urgente") return <TriangleAlert size={18} />;
  if (type === "Importante") return <Megaphone size={18} />;
  return <Info size={18} />;
}

export default function NoticesModule({
  module,
  busy,
  operate,
}: {
  module: NoticesModuleData;
  busy: boolean;
  operate: Operate;
}) {
  const visible = useMemo(
    () =>
      module.notices.filter(
        (notice) => notice.active && notice.visibleToCurrentUser,
      ),
    [module.notices],
  );
  const unreadCount = visible.filter((notice) => !notice.isRead).length;
  const [filter, setFilter] = useState<NoticeFilter>(() =>
    unreadCount > 0 ? "unread" : "all",
  );
  const [limit, setLimit] = useState(NOTICE_PAGE);
  const [openId, setOpenId] = useState("");
  // Lidos nesta visita: continuam em "Não lidos" para não sumirem durante a leitura.
  const [kept, setKept] = useState<ReadonlySet<string>>(new Set());
  const reading = useRef(new Set<string>());
  const { groups, remaining } = groupNotices(visible, filter, kept, limit);

  const chooseFilter = (next: NoticeFilter) => {
    setFilter(next);
    setKept(new Set());
    setLimit(NOTICE_PAGE);
    setOpenId("");
  };
  const markRead = async (notice: CompanyNotice, success = "") => {
    if (notice.isRead || reading.current.has(notice.id)) return;
    reading.current.add(notice.id);
    setKept((current) => new Set(current).add(notice.id));
    try {
      await operate({ action: "markNoticeRead", id: notice.id }, success);
    } finally {
      reading.current.delete(notice.id);
    }
  };
  const toggle = (notice: CompanyNotice) => {
    const opening = openId !== notice.id;
    setOpenId(opening ? notice.id : "");
    // Presença em evento é uma resposta e "avisar o cliente" é uma pendência:
    // só abrir o texto não confirma nenhum dos dois.
    if (opening && notice.kind !== "Evento" && !taskLink(notice))
      void markRead(notice);
  };

  return (
    <div className="notices-module">
      <header className="notices-page-header module-page-header">
        <div className="notices-title-icon module-page-title-icon">
          <Megaphone size={21} />
        </div>
        <div className="module-page-copy">
          <span className="eyebrow">COMUNICAÇÃO INTERNA</span>
          <h1>Avisos</h1>
          <p>Comunicados, eventos e informações importantes para você.</p>
        </div>
        <div
          className="notice-feed-filters module-page-actions"
          role="group"
          aria-label="Filtrar avisos"
        >
          <button
            type="button"
            aria-pressed={filter === "unread"}
            onClick={() => chooseFilter("unread")}
          >
            Não lidos <b>{unreadCount}</b>
          </button>
          <button
            type="button"
            aria-pressed={filter === "all"}
            onClick={() => chooseFilter("all")}
          >
            Todos <b>{visible.length}</b>
          </button>
        </div>
      </header>
      {groups.length > 0 ? (
        <div className="notice-feed">
          {groups.map((group) => (
            <section key={group.label} aria-label={group.label}>
              <h2>{group.label}</h2>
              {group.items.map((notice) => (
                <NoticeRow
                  key={notice.id}
                  notice={notice}
                  busy={busy}
                  open={openId === notice.id}
                  onToggle={() => toggle(notice)}
                  onRead={(success) => void markRead(notice, success)}
                />
              ))}
            </section>
          ))}
          {remaining > 0 && (
            <button
              type="button"
              className="notice-feed-more"
              onClick={() => setLimit((current) => current + NOTICE_PAGE)}
            >
              Ver mais ({remaining})
            </button>
          )}
        </div>
      ) : (
        <div className="notice-empty">
          <Megaphone size={30} />
          <strong>
            {visible.length ? "Tudo em dia" : "Nenhum aviso publicado"}
          </strong>
          <p>
            {visible.length
              ? "Você não tem avisos não lidos."
              : "Os comunicados destinados a você aparecerão aqui."}
          </p>
        </div>
      )}
    </div>
  );
}

function NoticeRow({
  notice,
  busy,
  open,
  onToggle,
  onRead,
}: {
  notice: CompanyNotice;
  busy: boolean;
  open: boolean;
  onToggle: () => void;
  onRead: (success?: string) => void;
}) {
  const link = taskLink(notice);
  const event = notice.kind === "Evento";
  const urgent = notice.type === "Urgente";
  const detailId = `notice-detail-${notice.id}`;
  const summary = [
    urgent ? "Urgente" : "",
    event ? `Evento · ${dateTime(notice.eventAt)}` : "",
    // Aberto, o texto completo já aparece logo abaixo.
    commentFormatting(open ? "" : splitComment(visibleBody(notice)).text)
      .map((part) => part.text)
      .join("")
      .replace(/\s+/g, " ")
      .trim(),
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <article
      className={`notice-feed-item${notice.isRead ? " read" : ""}${open ? " open" : ""}${urgent ? " urgent" : ""}`}
    >
      <div className="notice-feed-row">
        <button
          type="button"
          className="notice-feed-main"
          aria-expanded={open}
          aria-controls={open ? detailId : undefined}
          onClick={onToggle}
        >
          <i className="notice-feed-dot" aria-hidden="true" />
          <span className="notice-feed-icon">
            {link ? (
              <PhoneCall size={17} />
            ) : (
              <NoticeIcon type={notice.type} kind={notice.kind} />
            )}
          </span>
          <span className="notice-feed-copy">
            <strong>
              {!notice.isRead && <span className="sr-only">Não lido: </span>}
              {notice.title}
            </strong>
            {summary && <span>{summary}</span>}
          </span>
        </button>
        <div className="notice-feed-actions">
          {!notice.isRead && !event && (
            <button
              type="button"
              className="notice-feed-check"
              disabled={busy}
              onClick={() => onRead()}
              aria-label={`Marcar como lido: ${notice.title}`}
              title="Marcar como lido"
            >
              <Check size={16} />
            </button>
          )}
          {notice.isRead ? (
            <span
              className="notice-feed-when"
              title={`${event ? "Presença confirmada" : "Lido"} em ${dateTime(notice.readAt)}`}
            >
              <CheckCheck size={14} aria-hidden="true" />
              {event ? "Presença confirmada" : "Lido"} ·{" "}
              {shortDate(notice.readAt)}
            </span>
          ) : (
            <time
              className="notice-feed-when"
              dateTime={notice.publishedAt}
              title={dateTime(notice.publishedAt)}
            >
              {publishedLabel(notice.publishedAt)}
            </time>
          )}
          {link ? (
            <button
              type="button"
              className={
                notice.isRead ? "notice-feed-arrow" : "notice-feed-button"
              }
              onClick={() => void openTask(notice)}
              aria-label={`Ver tarefa: ${notice.title}`}
              title="Ver tarefa"
            >
              {notice.isRead ? <ChevronRight size={17} /> : "Ver tarefa"}
            </button>
          ) : event && !notice.isRead ? (
            <button
              type="button"
              className="notice-feed-button"
              disabled={busy}
              onClick={() => onRead("Presença confirmada.")}
            >
              Confirmar presença
            </button>
          ) : (
            <button
              type="button"
              className="notice-feed-arrow toggle"
              aria-expanded={open}
              onClick={onToggle}
              aria-label={`${open ? "Fechar" : "Abrir"} aviso: ${notice.title}`}
              title={open ? "Fechar" : "Abrir"}
            >
              <ChevronDown size={17} />
            </button>
          )}
        </div>
      </div>
      {open && (
        <div className="notice-feed-detail" id={detailId}>
          {notice.imageDataUrl && (
            <img
              src={notice.imageDataUrl}
              alt={`Imagem do aviso ${notice.title}`}
            />
          )}
          <CommentContent text={visibleBody(notice)} />
          <small>
            Publicado por {notice.authorName} em {dateTime(notice.publishedAt)}{" "}
            · Para: {audienceLabel(notice)}
            {notice.expiresAt
              ? ` · válido até ${dateTime(notice.expiresAt)}`
              : ""}
          </small>
        </div>
      )}
    </article>
  );
}

export function NoticeAttentionModal({
  notice,
  busy,
  onLater,
  onConfirm,
}: {
  notice: CompanyNotice;
  busy: boolean;
  onLater: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="modal-backdrop notice-attention-backdrop">
      <section
        className={`notice-attention-modal ${notice.type.toLowerCase()}`}
        role="alertdialog"
        aria-modal="true"
        aria-label={notice.title}
      >
        {notice.imageDataUrl && (
          <img
            src={notice.imageDataUrl}
            alt={`Imagem do aviso ${notice.title}`}
          />
        )}
        <div className="notice-attention-content">
          <span className="notice-attention-icon">
            <NoticeIcon type={notice.type} kind={notice.kind} />
          </span>
          <span className="eyebrow">
            {notice.kind === "Evento" ? "NOVO EVENTO" : "NOVO AVISO"}
          </span>
          <h2>{notice.title}</h2>
          <p>
            <CommentContent text={visibleBody(notice)} />
          </p>
          {notice.kind === "Evento" && (
            <strong className="notice-event-date">
              <CalendarDays size={15} /> {dateTime(notice.eventAt)}
            </strong>
          )}
          <small>
            Enviado por {notice.authorName} · {audienceLabel(notice)}
          </small>
          <div className="notice-attention-actions">
            <button
              className="secondary-button"
              disabled={busy}
              onClick={onLater}
            >
              <Bell size={16} /> Ver depois
            </button>
            <button
              className="primary-button"
              disabled={busy}
              onClick={onConfirm}
            >
              <CheckCheck size={17} />{" "}
              {busy ? "Confirmando..." : confirmationLabel(notice)}
            </button>
          </div>
          <small>“Ver depois” reapresenta este aviso em 60 minutos.</small>
        </div>
      </section>
    </div>
  );
}

export function NoticesAdmin({
  module,
  employees,
  busy,
  operate,
}: {
  module: NoticesModuleData;
  employees: NoticeEmployee[];
  busy: boolean;
  operate: Operate;
}) {
  const [editing, setEditing] = useState<CompanyNotice | null | undefined>(
    undefined,
  );
  const [inspecting, setInspecting] = useState<CompanyNotice | null>(null);
  const savePayload = (notice: CompanyNotice, active: boolean) => ({
    action: "saveNotice",
    id: notice.id,
    title: notice.title,
    body: notice.body,
    noticeType: notice.type,
    noticeKind: notice.kind,
    audience: notice.audience,
    targetUserId: notice.targetUserId,
    imageDataUrl: notice.imageDataUrl,
    eventAt: notice.eventAt,
    expiresAt: notice.expiresAt,
    active,
  });
  return (
    <div className="notice-admin-module">
      <header className="notices-page-header module-page-header">
        <div className="notices-title-icon module-page-title-icon">
          <Megaphone size={21} />
        </div>
        <div className="module-page-copy">
          <span className="eyebrow">ADMINISTRAÇÃO</span>
          <h1>Gerenciar avisos</h1>
          <p>
            Publique comunicados ou eventos para a empresa ou para um
            colaborador.
          </p>
        </div>
        <div className="module-page-actions">
          <button className="primary-button" onClick={() => setEditing(null)}>
            <Plus size={17} /> Novo aviso
          </button>
        </div>
      </header>
      <section className="notice-admin-summary">
        <div>
          <span>Publicados</span>
          <strong>{module.notices.length}</strong>
        </div>
        <div>
          <span>Ativos</span>
          <strong>
            {module.notices.filter((notice) => notice.active).length}
          </strong>
        </div>
        <div>
          <span>Visualizações</span>
          <strong>
            {module.notices.reduce(
              (sum, notice) => sum + notice.viewedCount,
              0,
            )}
          </strong>
        </div>
        <div>
          <span>Confirmações</span>
          <strong>
            {module.notices.reduce((sum, notice) => sum + notice.readCount, 0)}
          </strong>
        </div>
      </section>
      <section className="notice-admin-list">
        {module.notices.length === 0 ? (
          <div className="notice-empty">
            <Megaphone size={30} />
            <strong>Nenhum aviso cadastrado</strong>
            <p>Crie o primeiro comunicado ou evento.</p>
          </div>
        ) : (
          <PaginatedItems label="avisos">
            {module.notices.map((notice) => (
              <article key={notice.id}>
                <span
                  className={`notice-card-icon ${notice.type.toLowerCase()}`}
                >
                  <NoticeIcon type={notice.type} kind={notice.kind} />
                </span>
                <div>
                  <span>
                    {notice.kind} · {audienceLabel(notice)}
                  </span>
                  <strong>{notice.title}</strong>
                  <p>
                    <CommentContent text={notice.body} />
                  </p>
                  <small>
                    Publicado em {dateTime(notice.publishedAt)} ·{" "}
                    {notice.viewedCount} visualização(ões) · {notice.readCount}{" "}
                    confirmação(ões)
                  </small>
                </div>
                <b
                  className={`notice-active-state ${notice.active ? "active" : "inactive"}`}
                >
                  {notice.active ? "Ativo" : "Inativo"}
                </b>
                <button
                  onClick={() => setInspecting(notice)}
                  aria-label={`Informações de ${notice.title}`}
                  title="Visualizações e confirmações"
                >
                  <Eye size={15} />
                </button>
                <button
                  className={notice.active ? "deactivate" : "activate"}
                  onClick={() =>
                    void operate(
                      savePayload(notice, !notice.active),
                      notice.active
                        ? "Aviso inativado com sucesso."
                        : "Aviso reativado com sucesso.",
                    )
                  }
                  aria-label={
                    notice.active
                      ? `Inativar ${notice.title}`
                      : `Ativar ${notice.title}`
                  }
                  title={notice.active ? "Inativar" : "Ativar"}
                >
                  <Power size={15} />
                </button>
                <button
                  onClick={() => setEditing(notice)}
                  aria-label={`Editar ${notice.title}`}
                >
                  <Pencil size={15} />
                </button>
                <button
                  className="delete"
                  onClick={() =>
                    void operate(
                      { action: "deleteNotice", id: notice.id },
                      "Aviso excluído com sucesso.",
                    )
                  }
                  aria-label={`Excluir ${notice.title}`}
                >
                  <Trash2 size={15} />
                </button>
              </article>
            ))}
          </PaginatedItems>
        )}
      </section>
      {editing !== undefined && (
        <NoticeModal
          notice={editing}
          employees={employees}
          busy={busy}
          onClose={() => setEditing(undefined)}
          onSave={async (payload) => {
            const result = await operate(
              {
                action: "saveNotice",
                ...(editing ? { requireConfirmation: true } : {}),
                id: editing?.id,
                ...payload,
              },
              editing
                ? "Aviso atualizado com sucesso."
                : "Aviso publicado com sucesso.",
            );
            if (result) setEditing(undefined);
          }}
        />
      )}
      {inspecting && (
        <NoticeInfoModal
          notice={
            module.notices.find((notice) => notice.id === inspecting.id) ??
            inspecting
          }
          onClose={() => setInspecting(null)}
        />
      )}
    </div>
  );
}

function NoticeModal({
  notice,
  employees,
  busy,
  onClose,
  onSave,
}: {
  notice: CompanyNotice | null;
  employees: NoticeEmployee[];
  busy: boolean;
  onClose: () => void;
  onSave: (payload: Record<string, unknown>) => void;
}) {
  const [kind, setKind] = useState<CompanyNotice["kind"]>(
    notice?.kind ?? "Aviso",
  );
  const [audience, setAudience] = useState<CompanyNotice["audience"]>(
    notice?.audience ?? "Todos",
  );
  const [imageDataUrl, setImageDataUrl] = useState(notice?.imageDataUrl ?? "");
  const [imageFileName, setImageFileName] = useState("");
  const [imageError, setImageError] = useState("");
  const selectImage = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setImageError("Selecione uma imagem em formato de imagem.");
      return;
    }
    try {
      setImageDataUrl(await workspaceFileUrl(file, { module: "profile" }));
      setImageFileName(file.name);
      setImageError("");
    } catch (error) {
      setImageError(
        error instanceof Error
          ? error.message
          : "Não foi possível enviar a imagem.",
      );
    }
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    onSave({
      title: form.get("title"),
      body: form.get("body"),
      noticeType: form.get("noticeType"),
      noticeKind: kind,
      audience,
      targetUserId:
        audience === "Colaborador" ? form.get("targetUserId") : null,
      imageDataUrl,
      eventAt:
        kind === "Evento" && form.get("eventAt")
          ? new Date(String(form.get("eventAt"))).toISOString()
          : null,
      expiresAt: form.get("expiresAt")
        ? new Date(String(form.get("expiresAt"))).toISOString()
        : null,
      active: form.has("active"),
    });
  };
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
    >
      <section
        className="modal notice-modal"
        role="dialog"
        aria-modal="true"
        aria-label={notice ? "Editar aviso" : "Novo aviso"}
      >
        <header className="modal-header">
          <div>
            <span className="eyebrow">AVISOS</span>
            <h2>{notice ? "Editar publicação" : "Nova publicação"}</h2>
            <p>Defina o conteúdo, o público e a confirmação esperada.</p>
          </div>
          <button onClick={onClose} aria-label="Fechar">
            <X size={19} />
          </button>
        </header>
        <form data-comment-composer="true" onSubmit={submit}>
          <div className="notice-form-grid">
            <label>
              Formato
              <select
                value={kind}
                onChange={(event) =>
                  setKind(event.target.value as CompanyNotice["kind"])
                }
              >
                <option>Aviso</option>
                <option>Evento</option>
              </select>
            </label>
            <label>
              Importância
              <select
                name="noticeType"
                defaultValue={notice?.type ?? "Informativo"}
              >
                <option>Informativo</option>
                <option>Importante</option>
                <option>Urgente</option>
              </select>
            </label>
            <label className="wide">
              Título *
              <input
                name="title"
                required
                maxLength={240}
                defaultValue={notice?.title}
                placeholder="Título claro e objetivo"
              />
            </label>
            <label className="wide">
              Informações do aviso *
              <CommentInput
                disabled={busy}
                name="body"
                required
                rows={6}
                defaultValue={notice?.body}
                placeholder="Escreva todas as informações que o colaborador precisa confirmar..."
              />
            </label>
            <label>
              Destinatário
              <SearchablePeopleSelect
                searchLabel="Destinatário"
                value={audience}
                onChange={(event) =>
                  setAudience(event.target.value as CompanyNotice["audience"])
                }
              >
                <option value="Todos">Toda a empresa</option>
                <option value="Colaborador">Colaborador específico</option>
              </SearchablePeopleSelect>
            </label>
            {audience === "Colaborador" ? (
              <label>
                Colaborador
                <SearchablePeopleSelect
                  searchLabel="Colaborador"
                  name="targetUserId"
                  required
                  defaultValue={notice?.targetUserId ?? ""}
                >
                  <option value="">Selecione...</option>
                  {employees
                    .filter((employee) => employee.active)
                    .map((employee) => (
                      <option value={employee.id} key={employee.id}>
                        {employee.displayName}
                      </option>
                    ))}
                </SearchablePeopleSelect>
              </label>
            ) : (
              <div className="notice-audience-hint">
                <Users size={17} />
                <span>
                  <b>Toda a empresa</b>
                  <small>Todos os colaboradores ativos receberão.</small>
                </span>
              </div>
            )}
            {kind === "Evento" && (
              <label>
                Data e horário do evento *
                <input
                  name="eventAt"
                  type="datetime-local"
                  required
                  defaultValue={inputDateTime(notice?.eventAt)}
                />
              </label>
            )}
            <label>
              Validade opcional
              <input
                name="expiresAt"
                type="datetime-local"
                defaultValue={inputDateTime(notice?.expiresAt)}
              />
            </label>
            <div className="wide notice-image-field">
              <MediaUploadField
                label="Imagem opcional"
                accept="image/png,image/jpeg,image/webp,image/gif"
                selectedText={imageDataUrl ? "Imagem selecionada" : undefined}
                previewUrl={imageDataUrl}
                previewLabel={imageFileName || "Visualizar imagem cadastrada"}
                hint="PNG, JPG, WEBP ou GIF, sem limite de tamanho no sistema."
                onChange={(event) => selectImage(event.target.files?.[0])}
              />
              {imageError && <em>{imageError}</em>}
              {imageDataUrl && (
                <button
                  className="notice-image-remove"
                  type="button"
                  onClick={() => {
                    setImageDataUrl("");
                    setImageFileName("");
                  }}
                >
                  <Trash2 size={14} /> Remover imagem
                </button>
              )}
            </div>
            <label className="notice-active-field">
              <input
                name="active"
                type="checkbox"
                defaultChecked={notice?.active ?? true}
              />{" "}
              Publicação ativa
            </label>
          </div>
          <footer className="modal-actions">
            <button type="button" onClick={onClose}>
              Cancelar
            </button>
            <button
              className="primary-button"
              disabled={busy || Boolean(imageError)}
            >
              {busy
                ? "Publicando..."
                : notice
                  ? "Salvar alterações"
                  : "Publicar"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}

function NoticeInfoModal({
  notice,
  onClose,
}: {
  notice: CompanyNotice;
  onClose: () => void;
}) {
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
    >
      <section
        className="modal notice-info-modal"
        role="dialog"
        aria-modal="true"
        aria-label={`Confirmações de ${notice.title}`}
      >
        <header className="modal-header">
          <div>
            <span className="eyebrow">ACOMPANHAMENTO</span>
            <h2>{notice.title}</h2>
            <p>
              {notice.kind === "Evento"
                ? "Presenças confirmadas"
                : "Visualizações e leituras confirmadas"}
            </p>
          </div>
          <button onClick={onClose} aria-label="Fechar">
            <X size={19} />
          </button>
        </header>
        <div className="notice-info-summary">
          <div>
            <Eye size={17} />
            <span>
              <b>{notice.viewedCount}</b>
              <small>Visualizaram</small>
            </span>
          </div>
          <div>
            <CheckCheck size={17} />
            <span>
              <b>{notice.readCount}</b>
              <small>
                {notice.kind === "Evento"
                  ? "Confirmaram presença"
                  : "Confirmaram leitura"}
              </small>
            </span>
          </div>
          <div>
            <Users size={17} />
            <span>
              <b>{notice.recipients.length}</b>
              <small>Destinatários</small>
            </span>
          </div>
        </div>
        <div className="notice-recipients-list">
          {notice.recipients.length === 0 ? (
            <p>Nenhum destinatário disponível.</p>
          ) : (
            <PaginatedItems label="avisos">
              {notice.recipients.map((recipient) => (
                <article key={recipient.userId}>
                  <NoticeAvatar recipient={recipient} />
                  <div>
                    <strong>{recipient.userName}</strong>
                    <small>
                      {recipient.viewedAt
                        ? `Visualizou em ${dateTime(recipient.viewedAt)}`
                        : "Ainda não visualizou"}
                    </small>
                  </div>
                  <span
                    className={recipient.confirmedAt ? "confirmed" : "pending"}
                  >
                    {recipient.confirmedAt ? (
                      <>
                        <CheckCheck size={14} />{" "}
                        {notice.kind === "Evento"
                          ? "Presença confirmada"
                          : "Leitura confirmada"}
                      </>
                    ) : (
                      "Aguardando confirmação"
                    )}
                  </span>
                </article>
              ))}
            </PaginatedItems>
          )}
        </div>
      </section>
    </div>
  );
}

function NoticeAvatar({ recipient }: { recipient: NoticeRecipientStatus }) {
  const initials = recipient.userName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  return (
    <span
      className={`notice-recipient-avatar ${recipient.photoDataUrl ? "has-photo" : ""}`}
      style={
        recipient.photoDataUrl
          ? { backgroundImage: `url("${recipient.photoDataUrl}")` }
          : undefined
      }
    >
      {recipient.photoDataUrl ? null : initials || <UserRound size={14} />}
    </span>
  );
}
