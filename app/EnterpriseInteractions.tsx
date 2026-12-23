"use client";

import { useState, type FormEvent } from "react";
import {
  CalendarDays,
  ChevronDown,
  ExternalLink,
  History,
  MessageSquareText,
} from "lucide-react";
import CommentInput, { CommentContent } from "@/app/CommentInput";
import { commentTime } from "@/lib/comment-time";
import {
  enterpriseInteractionTypes,
  splitEnterpriseHistory,
} from "@/lib/enterprise-tracking";

type Entry = {
  id: string;
  createdAt: string;
  user: string;
  type: string;
  text: string;
  title?: string;
  participants?: string;
  meetingLink?: string;
  scheduledFor?: string;
  unitId?: string;
};

export type EnterpriseInteractionDraft = {
  type: string;
  title: string;
  participants: string;
  meetingLink: string;
  text: string;
  createdAt: string;
  unitId?: string;
};

const COMMENT = enterpriseInteractionTypes[0];
const localDay = () => new Date().toLocaleDateString("en-CA");
const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

/** Interações da rede dentro do próprio detalhe: registro, conversa e, em outra aba, o histórico. */
export default function EnterpriseInteractions({
  entries,
  units,
  currentUserName,
  busy,
  canEdit,
  canSchedule,
  onSubmit,
  onSchedule,
}: {
  entries: Entry[];
  units: Array<{ id: string; name: string }>;
  currentUserName: string;
  busy: boolean;
  canEdit: boolean;
  canSchedule: boolean;
  onSubmit: (draft: EnterpriseInteractionDraft) => Promise<boolean>;
  onSchedule: (draft: EnterpriseInteractionDraft) => void;
}) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const [limit, setLimit] = useState(5);
  const [historyLimit, setHistoryLimit] = useState(5);
  const [type, setType] = useState<string>(COMMENT);
  const [unitId, setUnitId] = useState("");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(localDay);
  const [participants, setParticipants] = useState("");
  const [meetingLink, setMeetingLink] = useState("");
  const [text, setText] = useState("");
  const { comments, history } = splitEnterpriseHistory(entries);
  const detailed = type !== COMMENT;
  const ready = Boolean(text.trim() && (!detailed || (title.trim() && date)));
  const unitName = (id?: string) =>
    id ? (units.find((unit) => unit.id === id)?.name ?? "Unidade") : "";

  const draft = (): EnterpriseInteractionDraft => ({
    type,
    title: detailed ? title.trim() : "",
    participants: detailed ? participants.trim() : "",
    meetingLink: detailed ? meetingLink.trim() : "",
    text,
    // Data de hoje guarda a hora real; outra data fica ao meio-dia, sem mudar de dia pelo fuso.
    createdAt:
      detailed && date && date !== localDay()
        ? new Date(`${date}T12:00:00`).toISOString()
        : new Date().toISOString(),
    unitId: units.some((unit) => unit.id === unitId) ? unitId : undefined,
  });
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || !ready) return;
    if (!(await onSubmit(draft()))) return;
    setTitle("");
    setParticipants("");
    setMeetingLink("");
    setText("");
    setDate(localDay());
  };

  return (
    <section className="rdm-card rdm-activity rtx network-interactions">
      <div className="rtx-tabs" role="tablist" aria-label="Atividade da rede">
        <button
          type="button"
          role="tab"
          aria-selected={!historyOpen}
          onClick={() => setHistoryOpen(false)}
        >
          <MessageSquareText size={18} /> Comentários{" "}
          <span>{comments.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={historyOpen}
          onClick={() => setHistoryOpen(true)}
        >
          <History size={18} /> Histórico <span>{history.length}</span>
        </button>
      </div>
      <div className="rtx-panel" role="tabpanel" hidden={historyOpen}>
        {canEdit && (
          <form
            data-comment-composer="true"
            className="network-composer"
            onSubmit={(event) => void submit(event)}
          >
            <div className="rtx-options">
              <fieldset disabled={busy}>
                <legend className="sr-only">Tipo da interação</legend>
                {enterpriseInteractionTypes.map((entry) => (
                  <label key={entry}>
                    <input
                      type="radio"
                      name="network-interaction-type"
                      value={entry}
                      checked={type === entry}
                      onChange={() => setType(entry)}
                    />
                    <span>{entry}</span>
                  </label>
                ))}
              </fieldset>
              {units.length > 0 && (
                <label className="network-about">
                  Sobre
                  <select
                    value={unitId}
                    disabled={busy}
                    onChange={(event) => setUnitId(event.target.value)}
                  >
                    <option value="">Rede toda</option>
                    {units.map((unit) => (
                      <option key={unit.id} value={unit.id}>
                        {unit.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            {detailed && (
              <div className="network-composer-fields">
                <label>
                  Assunto *
                  <input
                    value={title}
                    disabled={busy}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="Ex: Reunião trimestral"
                  />
                </label>
                <label>
                  Data
                  <input
                    type="date"
                    value={date}
                    disabled={busy}
                    onChange={(event) => setDate(event.target.value)}
                  />
                </label>
                <label>
                  Participantes
                  <input
                    value={participants}
                    disabled={busy}
                    onChange={(event) => setParticipants(event.target.value)}
                    placeholder="Ex: Elaine, Lucas"
                  />
                </label>
                <label>
                  Link da reunião
                  <input
                    type="url"
                    value={meetingLink}
                    disabled={busy}
                    onChange={(event) => setMeetingLink(event.target.value)}
                    placeholder="https://..."
                  />
                </label>
              </div>
            )}
            <CommentInput
              disabled={busy}
              data-comment-input="true"
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder={
                detailed
                  ? "O que foi conversado e os próximos passos?"
                  : "Escreva um comentário sobre a rede"
              }
            />
            <button
              className="primary-button"
              data-comment-submit="true"
              disabled={busy || !ready}
            >
              Registrar interação
            </button>
            {text.trim() && !ready && (
              <small role="status">
                Informe o assunto e a data para enviar.
              </small>
            )}
            {canSchedule && (
              <button
                type="button"
                className="network-schedule"
                disabled={busy}
                onClick={() => onSchedule(draft())}
              >
                <CalendarDays size={16} /> Agendar compromisso
              </button>
            )}
          </form>
        )}
        {comments.length ? (
          <ol className="rtx-list">
            {comments.slice(0, limit).map((entry) => (
              <li
                key={entry.id}
                data-reminder-entity-id={entry.id}
                className={entry.user === currentUserName ? "own" : undefined}
              >
                <span className="rtx-avatar" aria-hidden="true">
                  {initials(entry.user || "Equipe")}
                </span>
                <div>
                  <div className="rtx-head">
                    <b>{entry.user || "Equipe"}</b>
                    <time>{commentTime(entry.createdAt)}</time>
                    <span className="rtx-type">{entry.type || COMMENT}</span>
                    {entry.unitId && (
                      <span className="network-entry-unit">
                        {unitName(entry.unitId)}
                      </span>
                    )}
                  </div>
                  <div className="rtx-text">
                    {entry.title && (
                      <strong className="network-entry-title">
                        {entry.title}
                      </strong>
                    )}
                    {entry.participants && (
                      <small className="network-entry-detail">
                        Participantes: {entry.participants}
                      </small>
                    )}
                    <CommentContent text={entry.text} />
                    {entry.scheduledFor && (
                      <span className="network-entry-extra">
                        <CalendarDays size={14} /> Agendado para{" "}
                        {commentTime(entry.scheduledFor)}
                      </span>
                    )}
                    {entry.meetingLink &&
                      (/^https?:\/\//i.test(entry.meetingLink) ? (
                        <a
                          className="network-entry-extra"
                          href={entry.meetingLink}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <ExternalLink size={14} /> Abrir link da reunião
                        </a>
                      ) : (
                        <span className="network-entry-extra">
                          <ExternalLink size={14} /> {entry.meetingLink}
                        </span>
                      ))}
                  </div>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <div className="rtx-empty">
            <MessageSquareText size={40} />
            <strong>Nenhum comentário registrado.</strong>
            {canEdit && <span>Registre o primeiro contato com a rede.</span>}
          </div>
        )}
        {comments.length > limit && (
          <button
            type="button"
            className="rtx-more"
            onClick={() => setLimit((value) => value + 10)}
          >
            <ChevronDown size={15} /> Ver comentários anteriores (
            {comments.length - limit})
          </button>
        )}
      </div>
      <div className="rtx-panel" role="tabpanel" hidden={!historyOpen}>
        {history.length ? (
          <ol className="rtx-events">
            {history.slice(0, historyLimit).map((entry) => (
              <li key={entry.id}>
                <b>{entry.title || entry.type}</b>
                <small>
                  {[
                    entry.user || "Sistema",
                    commentTime(entry.createdAt),
                    unitName(entry.unitId),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </small>
                <div>
                  <CommentContent text={entry.text} />
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <div className="rtx-empty">
            <strong>Nenhuma alteração registrada.</strong>
          </div>
        )}
        {history.length > historyLimit && (
          <button
            type="button"
            className="rtx-more"
            onClick={() => setHistoryLimit((value) => value + 5)}
          >
            <ChevronDown size={15} /> Ver mais histórico (
            {history.length - historyLimit})
          </button>
        )}
      </div>
    </section>
  );
}
