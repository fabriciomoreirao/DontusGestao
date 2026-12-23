"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Check, Flag, RotateCcw, X } from "lucide-react";
import {
  priorityNotice,
  splitNoticeMessage,
  TASK_QUICK_NOTICE_DURATION_MS,
  TASK_QUICK_NOTICE_EVENT,
  unseenPriorityNotifications,
  type TaskQuickNotice as Notice,
} from "@/lib/task-quick-notice";
import "./task-quick-notice.css";

type PriorityNotification = {
  id: string;
  eventType: string;
  message: string;
  read: boolean;
};

type Toast = { kind: "success" | "error"; message: string } | null;

const ICONS = {
  completed: <Check size={26} strokeWidth={3} />,
  success: <Check size={26} strokeWidth={3} />,
  resumed: <RotateCcw size={23} />,
  priority: <Flag size={23} />,
  error: <AlertTriangle size={23} />,
};

function readShown(key: string): string[] {
  try {
    const stored = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(stored) ? stored : [];
  } catch {
    return [];
  }
}

// Todos os avisos do sistema usam este cartão: os de tarefa, com o nome dela, e os comuns.
export default function TaskQuickNotice({
  notifications,
  email,
  toast,
  onCloseToast,
}: {
  notifications: PriorityNotification[];
  email: string;
  toast: Toast;
  onCloseToast: () => void;
}) {
  // Cada aviso comum ganha uma chave nova para a animação recomeçar, mesmo com texto igual.
  const [current, setCurrent] = useState({ toast, key: 0 });
  if (current.toast !== toast) setCurrent({ toast, key: current.key + 1 });
  const [queue, setQueue] = useState<Array<Notice & { id: number }>>([]);
  const nextId = useRef(0);
  const shown = useRef(new Set<string>());
  const active = queue[0];
  const activeId = active?.id;

  useEffect(() => {
    const receive = (event: Event) => {
      const notice = (event as CustomEvent<Notice>).detail;
      if (notice?.heading)
        setQueue((current) => [
          ...current,
          { ...notice, id: nextId.current++ },
        ]);
    };
    window.addEventListener(TASK_QUICK_NOTICE_EVENT, receive);
    return () => window.removeEventListener(TASK_QUICK_NOTICE_EVENT, receive);
  }, []);

  // Cada pedido de prioridade aparece uma vez; depois disso fica só no sino até ser lido.
  useEffect(() => {
    const key = `dontus:shown-task-priorities:${email}`;
    const present = () => {
      // Com a aba oculta os 3 segundos passariam sem ninguém ver: espera a pessoa voltar.
      if (document.visibilityState === "hidden") return;
      readShown(key).forEach((id) => shown.current.add(id));
      const incoming = unseenPriorityNotifications(
        notifications,
        shown.current,
      );
      const notice = priorityNotice(incoming);
      if (!notice) return;
      incoming.forEach((entry) => shown.current.add(entry.id));
      try {
        localStorage.setItem(
          key,
          JSON.stringify([...shown.current].slice(-500)),
        );
      } catch {
        /* Sem armazenamento local, vale apenas para esta sessão. */
      }
      setQueue((current) => [...current, { ...notice, id: nextId.current++ }]);
    };
    present();
    document.addEventListener("visibilitychange", present);
    return () => document.removeEventListener("visibilitychange", present);
  }, [notifications, email]);

  useEffect(() => {
    if (activeId === undefined) return;
    const timer = window.setTimeout(
      () => setQueue((current) => current.slice(1)),
      TASK_QUICK_NOTICE_DURATION_MS,
    );
    return () => window.clearTimeout(timer);
  }, [activeId]);

  if (!active && !toast) return null;
  const message =
    toast?.kind === "success"
      ? splitNoticeMessage(toast.message)
      : { heading: toast?.message ?? "", detail: "" };
  return createPortal(
    <div className="task-quick-notice-layer">
      {active && (
        <section
          className={`task-quick-notice ${active.kind}`}
          key={`task-${active.id}`}
          role="status"
        >
          <span className="task-quick-notice-icon" aria-hidden="true">
            {ICONS[active.kind]}
          </span>
          <span className="task-quick-notice-copy">
            <strong>{active.heading}</strong>
            <span>{active.detail}</span>
          </span>
        </section>
      )}
      {toast && (
        <section
          className={`task-quick-notice ${toast.kind}`}
          key={`toast-${current.key}`}
          role={toast.kind === "error" ? "alert" : "status"}
        >
          <span className="task-quick-notice-icon" aria-hidden="true">
            {ICONS[toast.kind]}
          </span>
          <span className="task-quick-notice-copy">
            <strong>{message.heading}</strong>
            {message.detail && <span>{message.detail}</span>}
          </span>
          {toast.kind === "error" && (
            <button
              type="button"
              aria-label="Fechar aviso"
              onClick={onCloseToast}
            >
              <X size={17} />
            </button>
          )}
        </section>
      )}
    </div>,
    document.body,
  );
}
