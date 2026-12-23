"use client";
import { Ellipsis } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

export type ChatRoomMenuItem = {
  key: string;
  label: string;
  icon: ReactNode;
  onSelect: () => void;
};

/** Menu de 3 pontos do cabeçalho da conversa: fecha ao clicar fora ou com Esc. */
export default function ChatRoomMenu({ items }: { items: ChatRoomMenuItem[] }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  return (
    <div className="internal-chat-menu internal-chat-room-menu" ref={root}>
      <button
        ref={trigger}
        type="button"
        className="internal-chat-head-tool"
        aria-label="Mais opções da conversa"
        aria-haspopup="menu"
        aria-expanded={open}
        title="Mais opções"
        onClick={() => setOpen((value) => !value)}
      >
        <Ellipsis size={18} />
      </button>
      {open && (
        <div
          className="internal-chat-menu-list"
          role="menu"
          aria-label="Opções da conversa"
        >
          {items.map((item) => (
            <button
              type="button"
              role="menuitem"
              key={item.key}
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
