"use client";

import { commentTime } from "@/lib/comment-time";
import FilePreview from "@/app/FilePreview";
import { desktopWhatsappUrl } from "@/lib/whatsapp";
import CommentInput, { CommentContent } from "@/app/CommentInput";

import { beginKanbanDrag, readKanbanDrop } from "@/lib/kanban-drag";

import {
  BellRing,
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Copy,
  FileText,
  History,
  Mail,
  MessageSquareText,
  Phone,
  Settings,
  UserRound,
  X,
} from "lucide-react";
import { useState } from "react";
import { cardShareUrl } from "@/app/CardLinkEnhancer";
import { openAgendaComposer, openReminderComposer } from "@/app/ReminderAction";
import RecordOptionsMenu from "@/app/RecordOptionsMenu";

type Candidate = {
  id: string;
  title: string;
  description: string;
  status: string;
  customer_name: string;
  owner: string;
  team: string;
  record_type: string;
  priority: string;
  amount_cents: number;
  version: number;
  created_at: string;
};
type CandidateDetails = {
  vacancy?: string;
  sector?: string;
  notes?: string;
  comments?: unknown[];
  curriculumName?: string;
  curriculumData?: string;
};
type Operate = (
  payload: Record<string, unknown>,
  success: string,
) => Promise<{ id?: string } | false>;

function details(candidate: Candidate): CandidateDetails {
  try {
    return JSON.parse(candidate.description) ?? {};
  } catch {
    return {};
  }
}
function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .filter((_, index, all) => index === 0 || index === all.length - 1)
    .join("")
    .toUpperCase();
}
function receivedAt(value: string, withTime = false) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Data não informada"
    : new Intl.DateTimeFormat("pt-BR", {
        timeZone: "America/Sao_Paulo",
        day: "2-digit",
        month: "short",
        year: "numeric",
        ...(withTime ? ({ hour: "2-digit", minute: "2-digit" } as const) : {}),
      }).format(date);
}

export function RecruitmentCandidateCard({
  candidate,
  busy,
  onSelect,
}: {
  candidate: Candidate;
  busy: boolean;
  onSelect: () => void;
}) {
  const payload = details(candidate);
  return (
    <article
      className="recruitment-candidate candidate-application-card"
      data-reminder-entity-id={candidate.id}
      role="button"
      tabIndex={0}
      aria-label={`Ver candidatura de ${candidate.title}`}
      draggable={!busy}
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = "move";
        beginKanbanDrag(event, "application/x-dontus-candidate", candidate.id);
      }}
      onClick={onSelect}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect();
        }
      }}
    >
      <div className="candidate-card-heading">
        <span className="candidate-avatar" aria-hidden="true">
          {initials(candidate.title)}
        </span>
        <span className="candidate-card-identity">
          <strong>{candidate.title}</strong>
          <small>{payload.vacancy || "Candidatura recebida"}</small>
        </span>
        <span className="candidate-card-grip" aria-hidden="true">
          ⠿
        </span>
      </div>
      <div className="candidate-card-contact">
        <span>
          <Mail size={14} />
          <span>{candidate.customer_name || "E-mail não informado"}</span>
        </span>
        <span>
          <Phone size={14} />
          <span>{candidate.owner || "Telefone não informado"}</span>
        </span>
      </div>
      <div
        className={`candidate-card-document ${payload.curriculumData ? "received" : ""}`}
      >
        <FileText size={14} />
        <span>
          {payload.curriculumData
            ? "Currículo recebido"
            : "Currículo não anexado"}
        </span>
        {payload.curriculumData && <CheckCircle2 size={13} />}
      </div>
      <footer>
        <span>
          <Clock3 size={13} />
          <time dateTime={candidate.created_at}>
            {receivedAt(candidate.created_at)}
          </time>
        </span>
        <span className="candidate-card-open">
          Ver inscrição
          <ChevronRight size={14} />
        </span>
      </footer>
    </article>
  );
}

type CandidateComment =
  string | { id?: string; text: string; by?: string; at?: string };

function commentText(entry: CandidateComment) {
  return typeof entry === "string" ? entry : entry.text;
}

export function CandidateDrawer({
  candidate,
  stages,
  busy,
  currentUserName,
  onClose,
  onOperate,
}: {
  candidate: Candidate;
  stages: string[];
  busy: boolean;
  currentUserName?: string;
  onClose: () => void;
  onOperate: Operate;
}) {
  const [comment, setComment] = useState("");
  const [copied, setCopied] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [commentLimit, setCommentLimit] = useState(5);
  const payload = details(candidate);
  const comments: CandidateComment[] = Array.isArray(payload.comments)
    ? (payload.comments as CandidateComment[])
    : [];
  const phone = candidate.owner.replace(/\D/g, "");
  const whatsapp = phone ? desktopWhatsappUrl(phone) : "";
  const vacancy = payload.vacancy || candidate.team || "Candidatura";
  const context = {
    module: "admin",
    entityId: candidate.id,
    title: `Entrevista · ${candidate.title}`,
    summary: [vacancy, candidate.customer_name, candidate.owner]
      .filter(Boolean)
      .join(" · "),
  };
  const stageOptions = [...new Set([candidate.status, ...stages])].filter(
    Boolean,
  );
  const changeStage = async (stage: string) => {
    if (stage === candidate.status) return;
    const result = await onOperate(
      {
        action: "transitionWorkItem",
        id: candidate.id,
        nextStatus: stage,
        version: candidate.version,
        confirmed: true,
      },
      "Etapa do candidato atualizada.",
    );
    if (result) onClose();
  };
  const addComment = async () => {
    const text = comment.trim();
    if (!text) return;
    // Comentários novos guardam autor e data; os antigos (só texto) continuam válidos.
    const entry = {
      id: crypto.randomUUID(),
      text,
      by: currentUserName || "Equipe",
      at: new Date().toISOString(),
    };
    const result = await onOperate(
      {
        action: "updateWorkItem",
        id: candidate.id,
        module: "admin",
        recordType: candidate.record_type,
        title: candidate.title,
        customerName: candidate.customer_name,
        owner: candidate.owner,
        team: candidate.team,
        priority: candidate.priority,
        amountCents: candidate.amount_cents,
        description: JSON.stringify({
          ...payload,
          comments: [...comments, entry],
        }),
        version: candidate.version,
      },
      "",
    );
    if (result) setComment("");
  };
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(cardShareUrl("admin", candidate.id));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  const visibleComments = comments
    .map((entry, index) => ({ entry, index }))
    .slice(-commentLimit);
  const history = [
    ...comments.flatMap((entry, index) =>
      typeof entry !== "string" && entry.at
        ? [
            {
              id: entry.id || `c-${index}`,
              summary: "Comentário registrado",
              actor: entry.by || "Equipe",
              at: entry.at,
            },
          ]
        : [],
    ),
    {
      id: "received",
      summary: "Inscrição recebida",
      actor: "Candidatura pública",
      at: candidate.created_at,
    },
  ].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  return (
    <div
      className="task-overlay task-side-overlay task-detail-overlay task-reference-overlay task-detail-workspace task-modern-reference"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
    >
      <div
        className="task-modal wide task-side-panel recruitment-task-panel"
        role="dialog"
        aria-modal="true"
        aria-label={candidate.title}
        data-detail-enhancement="disabled"
        data-reminder-enhanced="true"
      >
        <header className="task-ideal-header" data-layout-owned="task">
          <div className="task-ideal-title">
            <span className="task-reference-title-icon">
              <UserRound size={24} />
            </span>
            <div>
              <span className="eyebrow">PROCESSO SELETIVO · INSCRIÇÃO</span>
              <h2 title={candidate.title}>{candidate.title}</h2>
              <div className="task-header-meta-line">
                <span className="task-title-accessories">
                  <span className="task-current-status">
                    <i />
                    {candidate.status}
                  </span>
                </span>
                <p className="task-detail-subtitle">
                  {vacancy} · recebida em{" "}
                  {receivedAt(candidate.created_at, true)}
                </p>
              </div>
            </div>
          </div>
          <button
            type="button"
            className="copy-task-link card-copy-link"
            title="Copiar link do candidato"
            aria-label="Copiar link do candidato"
            onClick={() => void copyLink()}
          >
            <Copy size={16} /> {copied ? "Link copiado" : "Copiar link"}
          </button>
          <button
            type="button"
            className="task-ideal-close"
            onClick={onClose}
            aria-label="Fechar"
          >
            <X size={21} />
          </button>
        </header>
        <div className="task-modal-body">
          <div className="task-detail-layout">
            <main className="task-detail-main-column">
              <div className="task-content-card">
                <dl
                  className="task-overview-strip"
                  aria-label="Dados do candidato"
                >
                  <div>
                    <dt>
                      <Mail size={18} /> E-mail
                    </dt>
                    <dd>
                      {candidate.customer_name ? (
                        <a href={`mailto:${candidate.customer_name}`}>
                          {candidate.customer_name}
                        </a>
                      ) : (
                        "Não informado"
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt>
                      <Phone size={18} /> Celular
                    </dt>
                    <dd>{candidate.owner || "Não informado"}</dd>
                  </div>
                  <div>
                    <dt>
                      <BriefcaseBusiness size={18} /> Vaga
                    </dt>
                    <dd>{payload.vacancy || "Não informada"}</dd>
                  </div>
                </dl>
                <section className="candidate-resume">
                  <h3 className="referral-editor-title">
                    <FileText size={16} /> Currículo e apresentação
                  </h3>
                  {payload.curriculumData ? (
                    <div className="candidate-document">
                      <FilePreview
                        url={payload.curriculumData}
                        name={
                          payload.curriculumName || "Currículo do candidato"
                        }
                      />
                    </div>
                  ) : (
                    <p className="candidate-empty-note">
                      Nenhum currículo anexado a esta inscrição.
                    </p>
                  )}
                  {payload.notes && (
                    <div className="candidate-application-notes">
                      <h4>Observações do candidato</h4>
                      <p>{payload.notes}</p>
                    </div>
                  )}
                </section>
              </div>
              <section className="task-conversation-card">
                <div
                  className="task-activity-tabs"
                  role="tablist"
                  aria-label="Atividade da candidatura"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={!historyOpen}
                    tabIndex={historyOpen ? -1 : 0}
                    onClick={() => setHistoryOpen(false)}
                  >
                    <MessageSquareText size={18} /> Comentários{" "}
                    <span>{comments.length}</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={historyOpen}
                    tabIndex={historyOpen ? 0 : -1}
                    onClick={() => setHistoryOpen(true)}
                  >
                    <History size={18} /> Histórico{" "}
                    <span>{history.length}</span>
                  </button>
                </div>
                <div
                  className="task-activity-panel"
                  role="tabpanel"
                  hidden={historyOpen}
                >
                  {comments.length === 0 ? (
                    <div className="task-empty-message">
                      <MessageSquareText size={44} />
                      <strong>Nenhum comentário registrado.</strong>
                      <span>
                        Registre a evolução e o feedback interno sobre este
                        candidato.
                      </span>
                    </div>
                  ) : (
                    <div className="task-comments">
                      {comments.length > commentLimit && (
                        <button
                          type="button"
                          className="task-older-messages"
                          onClick={() => setCommentLimit((value) => value + 10)}
                        >
                          <History size={15} /> Ver mensagens anteriores (
                          {comments.length - commentLimit})
                        </button>
                      )}
                      {visibleComments.map(({ entry, index }) => {
                        const author =
                          typeof entry === "string"
                            ? "Equipe"
                            : entry.by || "Equipe";
                        const at = typeof entry === "string" ? "" : entry.at;
                        return (
                          <article
                            className={`task-comment-entry${currentUserName && author === currentUserName ? " own" : ""}`}
                            key={`${candidate.id}-${index}`}
                          >
                            <span className="task-assignee-avatar">
                              {initials(author)}
                            </span>
                            <div>
                              <header className="task-comment-head">
                                <b>{author}</b>
                                {at && <time>{commentTime(at)}</time>}
                              </header>
                              <p>
                                <CommentContent text={commentText(entry)} />
                              </p>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                  <div data-comment-composer="true">
                    <CommentInput
                      data-comment-input="true"
                      value={comment}
                      disabled={busy}
                      onChange={(event) => setComment(event.target.value)}
                      placeholder="Registre a evolução ou um feedback sobre o candidato…"
                    />
                    <button
                      type="button"
                      className="primary-button"
                      disabled={busy || !comment.trim()}
                      onClick={() => void addComment()}
                    >
                      Adicionar
                    </button>
                  </div>
                </div>
                <section
                  className="task-history-card task-activity-panel"
                  role="tabpanel"
                  hidden={!historyOpen}
                >
                  <div className="task-history-content">
                    <div className="task-history">
                      {history.map((event) => (
                        <article key={event.id}>
                          <i />
                          <div>
                            <b>{event.summary}</b>
                            <small>
                              {event.actor} · {receivedAt(event.at, true)}
                            </small>
                          </div>
                        </article>
                      ))}
                    </div>
                  </div>
                </section>
              </section>
            </main>
            <aside className="task-detail-side-column">
              <section className="task-actions-panel">
                <header>
                  <h3>
                    <Settings size={19} /> Gestão da candidatura
                  </h3>
                  <RecordOptionsMenu label="" name="Ações da candidatura">
                    <button
                      type="button"
                      onClick={() => openAgendaComposer(context)}
                    >
                      <CalendarDays size={15} /> Agendar entrevista
                    </button>
                    <button
                      type="button"
                      onClick={() => openReminderComposer(context)}
                    >
                      <BellRing size={15} /> Adicionar lembrete
                    </button>
                  </RecordOptionsMenu>
                </header>
                <div className="task-action-fields">
                  <label>
                    <span>Etapa atual</span>
                    <select
                      value={candidate.status}
                      disabled={busy}
                      onChange={(event) => void changeStage(event.target.value)}
                    >
                      {stageOptions.map((stage) => (
                        <option key={stage}>{stage}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span>Setor</span>
                    <input
                      value={
                        payload.sector || candidate.team || "Não informado"
                      }
                      readOnly
                    />
                  </label>
                </div>
                {whatsapp && (
                  <a
                    className="candidate-whatsapp-action"
                    href={whatsapp}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MessageSquareText size={16} /> Abrir WhatsApp
                  </a>
                )}
              </section>
            </aside>
          </div>
        </div>
      </div>
    </div>
  );
}
