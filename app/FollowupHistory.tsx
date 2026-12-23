"use client";
import { commentTime } from "@/lib/comment-time";
import { useState } from "react";
import { ChevronDown, History, MessageSquareText } from "lucide-react";
import { CommentContent } from "@/app/CommentInput";
import {
  splitFollowupHistory,
  type FollowupHistoryEntry,
} from "@/lib/followup-insights";

const when = (value: string) => {
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? date.toLocaleString("pt-BR")
    : "Data não informada";
};
const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

/** Comentários e histórico no mesmo padrão da tela de tarefas: abas, balões e linha do tempo. */
export default function FollowupHistory({
  entries,
  composer,
  currentUserName,
}: {
  entries: FollowupHistoryEntry[];
  composer?: React.ReactNode;
  currentUserName?: string;
}) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const [movementLimit, setMovementLimit] = useState(5);
  const [commentLimit, setCommentLimit] = useState(5);
  const { comments, movements } = splitFollowupHistory(entries);
  // As entradas chegam da mais recente para a mais antiga; o chat mostra a conversa em ordem cronológica.
  const visibleComments = comments.slice(0, commentLimit).reverse();
  return (
    <section className="task-conversation-card followup-conversation">
      <div
        className="task-activity-tabs"
        role="tablist"
        aria-label="Atividade do acompanhamento"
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
          <History size={18} /> Histórico <span>{movements.length}</span>
        </button>
      </div>
      <div className="task-activity-panel" role="tabpanel" hidden={historyOpen}>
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
          {comments.length === 0 ? (
            <div className="task-empty-message">
              <MessageSquareText size={48} />
              <strong>Nenhum comentário registrado.</strong>
              <span>
                Registre o primeiro comentário para iniciar o acompanhamento.
              </span>
            </div>
          ) : (
            visibleComments.map((entry, index) => {
              const author = entry.actor || "Equipe";
              return (
                <article
                  key={`${entry.createdAt}-${index}`}
                  className={`task-comment-entry${currentUserName && author === currentUserName ? " own" : ""}`}
                >
                  <span className="task-assignee-avatar">
                    {initials(author)}
                  </span>
                  <div>
                    <header className="task-comment-head">
                      <b>{author}</b>
                      <time>{commentTime(entry.createdAt)}</time>
                    </header>
                    <p>
                      <CommentContent text={entry.text} />
                    </p>
                  </div>
                </article>
              );
            })
          )}
        </div>
        {composer}
      </div>
      <section
        className="task-history-card task-activity-panel"
        role="tabpanel"
        hidden={!historyOpen}
      >
        <div className="task-history-content">
          <div className="task-history">
            {movements.slice(0, movementLimit).map((entry, index) => (
              <article key={`${entry.createdAt}-${index}`}>
                <i />
                <div>
                  <b>{entry.kind || entry.type || "Atualização"}</b>
                  <small>
                    {entry.actor || "Sistema"} · {when(entry.createdAt)}
                  </small>
                  {entry.text && (
                    <p>
                      <CommentContent text={entry.text} />
                    </p>
                  )}
                </div>
              </article>
            ))}
            {!movements.length && <p>Nenhuma movimentação registrada.</p>}
          </div>
          {movements.length > movementLimit && (
            <button
              type="button"
              className="task-see-more"
              onClick={() => setMovementLimit((value) => value + 5)}
            >
              <ChevronDown size={15} />
              Ver mais histórico ({movements.length - movementLimit})
            </button>
          )}
        </div>
      </section>
    </section>
  );
}
