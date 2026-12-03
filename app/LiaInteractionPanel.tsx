"use client";
import { useId, useState } from "react";
import { Clock3, MessageSquareText } from "lucide-react";
import CommentHistory from "@/app/CommentHistory";
import CommentInput, { CommentContent } from "@/app/CommentInput";
import {
  splitLiaInteractions,
  type LiaInteraction,
} from "@/lib/lia-interactions";

export default function LiaInteractionPanel({
  entries,
  comment,
  onCommentChange,
  onPublish,
  disabled,
}: {
  entries: LiaInteraction[];
  comment: string;
  onCommentChange: (value: string) => void;
  onPublish: () => void;
  disabled: boolean;
}) {
  const [tab, setTab] = useState<"comments" | "history">("comments");
  const id = useId();
  const groups = splitLiaInteractions(entries);
  const rows = groups[tab];
  return (
    <section
      className="journey-comments lia-interactions"
      data-comment-composer={tab === "comments" ? "true" : undefined}
    >
      <div
        className="lia-interaction-tabs"
        role="tablist"
        aria-label="Interações do acompanhamento LIA"
        onKeyDown={(event) => {
          if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key))
            return;
          event.preventDefault();
          const next =
            event.key === "Home"
              ? "comments"
              : event.key === "End"
                ? "history"
                : tab === "comments"
                  ? "history"
                  : "comments";
          setTab(next);
          event.currentTarget
            .querySelector<HTMLButtonElement>(`#${CSS.escape(`${id}-${next}`)}`)
            ?.focus();
        }}
      >
        <button
          type="button"
          role="tab"
          id={`${id}-comments`}
          aria-selected={tab === "comments"}
          aria-controls={`${id}-panel`}
          tabIndex={tab === "comments" ? 0 : -1}
          onClick={() => setTab("comments")}
        >
          <MessageSquareText size={18} />
          Comentários <span>{groups.comments.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          id={`${id}-history`}
          aria-selected={tab === "history"}
          aria-controls={`${id}-panel`}
          tabIndex={tab === "history" ? 0 : -1}
          onClick={() => setTab("history")}
        >
          <Clock3 size={18} />
          Histórico <span>{groups.history.length}</span>
        </button>
      </div>
      <div
        role="tabpanel"
        id={`${id}-panel`}
        aria-labelledby={`${id}-${tab}`}
        data-compact-comments={tab === "comments" ? "true" : undefined}
      >
        {tab === "comments" && (
          <div className="lia-comment-composer">
            <CommentInput
              data-comment-input="true"
              disabled={disabled}
              value={comment}
              onChange={(event) => onCommentChange(event.target.value)}
              placeholder="Registre a interação, decisão ou retorno do cliente."
            />
            <button
              type="button"
              className="primary-button compact"
              disabled={disabled || !comment.trim()}
              onClick={onPublish}
            >
              Publicar comentário
            </button>
          </div>
        )}
        {rows.length ? (
          <CommentHistory
            label={tab === "comments" ? "comentários" : "registros"}
          >
            {rows.map((entry) => (
              <article key={entry.id} data-reminder-entity-id={entry.id}>
                <header>
                  <strong>{entry.author}</strong>
                  <time>{new Date(entry.at).toLocaleString("pt-BR")}</time>
                </header>
                <p>
                  <CommentContent text={entry.text} />
                </p>
              </article>
            ))}
          </CommentHistory>
        ) : (
          <p className="muted">
            {tab === "comments"
              ? "Nenhum comentário registrado."
              : "Nenhum histórico registrado."}
          </p>
        )}
      </div>
    </section>
  );
}
