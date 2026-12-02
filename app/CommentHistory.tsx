"use client";

import { Children, useId, useRef, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

/** The thread keeps each module's original actions and authorization handlers. */
export default function CommentHistory({
  children,
  newestFirst = true,
  label = "comentários",
  progressive = false,
  pageSize = 5,
}: {
  children: ReactNode;
  newestFirst?: boolean;
  label?: string;
  progressive?: boolean;
  pageSize?: number;
}) {
  const [expanded, setExpanded] = useState(false);
  const [limit, setLimit] = useState(pageSize);
  const list = useRef<HTMLDivElement>(null);
  const historyId = useId();
  const rows = Children.toArray(children);
  const count = progressive ? limit : expanded ? rows.length : pageSize;
  const visible =
    !progressive && expanded
      ? rows
      : newestFirst
        ? rows.slice(0, count)
        : rows.slice(-count);
  const remaining = Math.max(0, rows.length - count);
  const showMore = () => {
    if (!progressive) {
      setExpanded((value) => !value);
      return;
    }
    const height = list.current?.scrollHeight || 0;
    setLimit(
      remaining ? (value) => Math.min(rows.length, value + pageSize) : pageSize,
    );
    requestAnimationFrame(() => {
      if (list.current)
        list.current.scrollTop = remaining && newestFirst ? height : 0;
    });
  };
  return (
    <div
      className={`shared-comment-history${progressive ? " progressive-comment-history" : ""}`}
    >
      <div
        className="shared-comment-rows"
        ref={list}
        id={historyId}
        role={progressive ? "region" : undefined}
        aria-label={progressive ? `Histórico de ${label}` : undefined}
        tabIndex={progressive && limit > pageSize ? 0 : undefined}
      >
        {visible}
      </div>
      {rows.length > pageSize && (
        <button
          type="button"
          className="shared-comment-more"
          onClick={showMore}
          aria-controls={historyId}
          aria-expanded={progressive ? limit > pageSize : expanded}
          aria-label={
            progressive
              ? remaining
                ? `Ver mais ${label} (${remaining} restantes)`
                : `Mostrar os últimos ${pageSize} ${label}`
              : undefined
          }
        >
          <ChevronDown size={16} />
          {progressive
            ? remaining
              ? `Ver mais (${remaining})`
              : `Mostrar os últimos ${pageSize}`
            : expanded
              ? `Mostrar os últimos ${pageSize} ${label}`
              : `Ver mais ${label} (${rows.length - pageSize})`}
        </button>
      )}
    </div>
  );
}
