"use client";

import { useState, type FormEvent } from "react";
import {
  ChevronDown,
  History,
  MessageSquareText,
  Pencil,
  Thermometer,
} from "lucide-react";
import CommentInput, { CommentContent } from "@/app/CommentInput";
import { commentTime } from "@/lib/comment-time";
import { splitRetentionHistory } from "@/lib/lead-history";

type Entry = {
  type?: string;
  text: string;
  createdAt: string;
  author?: string;
  temperature?: string;
};

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

/** Tratativas do CRM Retenção: conversa da equipe e, em outra aba, os eventos do sistema. */
export default function RetentionInteractions({
  lead,
  fallbackAuthor,
  currentUserName,
  commentTypes,
  temperatures,
  busy,
  canEdit,
  onSubmit,
  onEdit,
}: {
  lead: {
    follows: Entry[];
    comments: Entry[];
    temperature?: string;
  };
  fallbackAuthor: string;
  currentUserName?: string;
  commentTypes: string[];
  temperatures: string[];
  busy: boolean;
  canEdit: boolean;
  onSubmit: (entry: {
    type: string;
    text: string;
    temperature: string;
  }) => Promise<boolean>;
  onEdit: (sourceIndex: number) => void;
}) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const [limit, setLimit] = useState(5);
  const [historyLimit, setHistoryLimit] = useState(5);
  const [type, setType] = useState("");
  const [text, setText] = useState("");
  const [temperature, setTemperature] = useState(lead.temperature || "");
  const { treatments, history } = splitRetentionHistory(lead);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!text.trim() || !type) return;
    if (await onSubmit({ type, text: text.trim(), temperature })) setText("");
  };
  return (
    <section className="rdm-card rdm-activity rtx">
      <div
        className="rtx-tabs"
        role="tablist"
        aria-label="Atividade do cliente"
      >
        <button
          type="button"
          role="tab"
          aria-selected={!historyOpen}
          onClick={() => setHistoryOpen(false)}
        >
          <MessageSquareText size={18} /> Tratativas{" "}
          <span>{treatments.length}</span>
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
        {treatments.length > limit && (
          <button
            type="button"
            className="rtx-more"
            onClick={() => setLimit((value) => value + 10)}
          >
            <History size={15} /> Ver mensagens anteriores (
            {treatments.length - limit})
          </button>
        )}
        {treatments.length ? (
          <ol className="rtx-list">
            {treatments.slice(-limit).map((entry) => {
              const author = entry.author || fallbackAuthor;
              return (
                <li
                  key={`${entry.source}-${entry.sourceIndex}`}
                  className={author === currentUserName ? "own" : undefined}
                >
                  <span className="rtx-avatar" aria-hidden="true">
                    {initials(author || "Equipe")}
                  </span>
                  <div>
                    <div className="rtx-head">
                      <b>{author || "Equipe"}</b>
                      <time>{commentTime(entry.createdAt)}</time>
                      <span className="rtx-type">
                        {entry.type || "Comentário"}
                      </span>
                      {entry.temperature && (
                        <span
                          className="rtx-temperature"
                          data-temperature={entry.temperature.toLocaleLowerCase(
                            "pt-BR",
                          )}
                        >
                          <Thermometer size={13} /> {entry.temperature}
                        </span>
                      )}
                      {canEdit && entry.source === "comment" && (
                        <button
                          type="button"
                          className="rtx-edit"
                          onClick={() => onEdit(entry.sourceIndex)}
                          title="Editar comentário"
                          aria-label="Editar comentário"
                        >
                          <Pencil size={13} />
                        </button>
                      )}
                    </div>
                    <div className="rtx-text">
                      <CommentContent text={entry.text} />
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        ) : (
          <div className="rtx-empty">
            <MessageSquareText size={40} />
            <strong>Nenhuma tratativa registrada.</strong>
            {canEdit && <span>Registre o primeiro contato com o cliente.</span>}
          </div>
        )}
        {canEdit && (
          <form
            data-comment-composer="true"
            className="rtx-composer"
            onSubmit={(event) => void submit(event)}
          >
            <div className="rtx-options">
              <select
                aria-label="Tipo da tratativa"
                value={type}
                disabled={busy}
                onChange={(event) => setType(event.target.value)}
              >
                <option value="">Tipo da tratativa</option>
                {commentTypes.map((entry) => (
                  <option key={entry}>{entry}</option>
                ))}
              </select>
              {temperatures.length > 0 && (
                <fieldset disabled={busy}>
                  <legend>Temperatura</legend>
                  {temperatures.map((entry) => (
                    <label key={entry}>
                      <input
                        type="radio"
                        name="retention-temperature"
                        value={entry}
                        checked={temperature === entry}
                        onChange={() => setTemperature(entry)}
                      />
                      <span>{entry}</span>
                    </label>
                  ))}
                </fieldset>
              )}
            </div>
            <CommentInput
              disabled={busy}
              data-comment-input="true"
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="O que foi conversado com o cliente?"
            />
            <button
              className="primary-button"
              data-comment-submit="true"
              disabled={busy || !type || !text.trim()}
            >
              Registrar comentário
            </button>
            {text.trim() && !type && (
              <small role="status">
                Escolha o tipo da tratativa para enviar.
              </small>
            )}
          </form>
        )}
      </div>
      <div className="rtx-panel" role="tabpanel" hidden={!historyOpen}>
        {history.length ? (
          <ol className="rtx-events">
            {history.slice(0, historyLimit).map((entry) => (
              <li key={entry.sourceIndex}>
                <b>{entry.type}</b>
                <small>
                  {entry.author || fallbackAuthor || "Sistema"} ·{" "}
                  {commentTime(entry.createdAt)}
                </small>
                <div>
                  <CommentContent text={entry.text} />
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <div className="rtx-empty">
            <strong>Nenhuma movimentação registrada.</strong>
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
