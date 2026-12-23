"use client";
import { useId, useState } from "react";
import { ChevronDown, History, MessageSquareText } from "lucide-react";
import CommentInput, { CommentContent } from "@/app/CommentInput";
import { commentTime } from "@/lib/comment-time";
import {
  splitLiaInteractions,
  type LiaInteraction,
} from "@/lib/lia-interactions";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

/** Comentários e histórico da LIA com a mesma estrutura da conversa de Tarefas. */
export default function LiaInteractionPanel({
  entries,
  currentUserName,
  comment,
  onCommentChange,
  onPublish,
  canComment,
  disabled,
}: {
  entries: LiaInteraction[];
  currentUserName?: string;
  comment: string;
  onCommentChange: (value: string) => void;
  onPublish: () => void;
  canComment: boolean;
  disabled: boolean;
}) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const [commentLimit, setCommentLimit] = useState(5);
  const [historyLimit, setHistoryLimit] = useState(5);
  const id = useId();
  const { comments, history } = splitLiaInteractions(entries);
  // Os grupos chegam do mais recente para o mais antigo; a conversa é lida em ordem cronológica.
  const visibleComments = comments.slice(0, commentLimit).reverse();
  return (
    <section className="task-conversation-card">
      <div
        className="task-activity-tabs"
        role="tablist"
        aria-label="Interações do acompanhamento LIA"
        onKeyDown={(event) => {
          if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key))
            return;
          event.preventDefault();
          const next =
            event.key === "Home"
              ? false
              : event.key === "End"
                ? true
                : !historyOpen;
          setHistoryOpen(next);
          event.currentTarget
            .querySelectorAll<HTMLButtonElement>('[role="tab"]')
            [next ? 1 : 0]?.focus();
        }}
      >
        <button
          type="button"
          role="tab"
          id={`${id}-comments-tab`}
          aria-selected={!historyOpen}
          aria-controls={`${id}-comments`}
          tabIndex={historyOpen ? -1 : 0}
          onClick={() => setHistoryOpen(false)}
        >
          <MessageSquareText size={18} /> Comentários{" "}
          <span>{comments.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          id={`${id}-history-tab`}
          aria-selected={historyOpen}
          aria-controls={`${id}-history`}
          tabIndex={historyOpen ? 0 : -1}
          onClick={() => setHistoryOpen(true)}
        >
          <History size={18} /> Histórico <span>{history.length}</span>
        </button>
      </div>
      <div
        className="task-activity-panel"
        role="tabpanel"
        id={`${id}-comments`}
        aria-labelledby={`${id}-comments-tab`}
        hidden={historyOpen}
      >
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
            visibleComments.map((entry) => {
              const author = entry.author || "Equipe";
              return (
                <article
                  key={entry.id}
                  data-reminder-entity-id={entry.id}
                  className={`task-comment-entry${currentUserName && author === currentUserName ? " own" : ""}`}
                >
                  <span className="task-assignee-avatar">
                    {initials(author)}
                  </span>
                  <div>
                    <header className="task-comment-head">
                      <b>{author}</b>
                      <time>{commentTime(entry.at)}</time>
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
        {canComment && (
          <div data-comment-composer="true">
            <CommentInput
              data-comment-input="true"
              disabled={disabled}
              value={comment}
              onChange={(event) => onCommentChange(event.target.value)}
              placeholder="Escreva uma mensagem…"
            />
            <button
              type="button"
              className="primary-button"
              data-comment-submit="true"
              disabled={disabled || !comment.trim()}
              onClick={onPublish}
            >
              Enviar comentário
            </button>
          </div>
        )}
      </div>
      <section
        className="task-history-card task-activity-panel"
        role="tabpanel"
        id={`${id}-history`}
        aria-labelledby={`${id}-history-tab`}
        hidden={!historyOpen}
      >
        <div className="task-history-content">
          <div className="task-history">
            {history.slice(0, historyLimit).map((entry) => (
              <article key={entry.id} data-reminder-entity-id={entry.id}>
                <i />
                <div>
                  <b>
                    <CommentContent text={entry.text} />
                  </b>
                  <small>
                    {entry.author || "Sistema"} · {commentTime(entry.at)}
                  </small>
                </div>
              </article>
            ))}
            {!history.length && <p>Nenhuma movimentação registrada.</p>}
          </div>
          {history.length > historyLimit && (
            <button
              type="button"
              className="task-see-more"
              onClick={() => setHistoryLimit((value) => value + 5)}
            >
              <ChevronDown size={15} />
              Ver mais histórico ({history.length - historyLimit})
            </button>
          )}
        </div>
      </section>
    </section>
  );
}
