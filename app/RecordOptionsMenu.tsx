"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  BellRing,
  CalendarDays,
  ClipboardList,
  Copy,
  Ellipsis,
  FileUser,
  ShieldAlert,
} from "lucide-react";
import { BaseAccessButton } from "@/app/BaseAccess";
import { cardShareUrl } from "@/app/CardLinkEnhancer";
import {
  openAgendaComposer,
  openClientAlert,
  openClientChecklist,
  openClientRecord,
  openReminderComposer,
  type ReminderContext,
} from "@/app/ReminderAction";

export default function RecordOptionsMenu({
  children,
  label = "Opções",
  name = "Opções do registro",
  upward = false,
  icon,
}: {
  children: ReactNode;
  label?: string;
  name?: string;
  upward?: boolean;
  icon?: ReactNode;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (event.target instanceof Node && !ref.current?.contains(event.target))
        ref.current?.removeAttribute("open");
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);
  return (
    <details
      ref={ref}
      className={`record-options-menu${upward ? " opens-upward" : ""}`}
      onKeyDown={(event) => {
        const root = ref.current;
        if (!root?.open) return;
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          root.open = false;
          root.querySelector("summary")?.focus();
        }
        if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
          event.preventDefault();
          const buttons = Array.from(
            root.querySelectorAll<HTMLButtonElement>(
              ".record-options-panel button:not(:disabled)",
            ),
          );
          const index = buttons.indexOf(
            document.activeElement as HTMLButtonElement,
          );
          const next =
            event.key === "Home"
              ? 0
              : event.key === "End"
                ? buttons.length - 1
                : index < 0
                  ? event.key === "ArrowUp"
                    ? buttons.length - 1
                    : 0
                  : (index +
                      (event.key === "ArrowUp" ? -1 : 1) +
                      buttons.length) %
                    buttons.length;
          buttons[next]?.focus();
        }
      }}
    >
      <summary aria-label={name}>
        <span>{label}</span>
        {icon || <Ellipsis size={22} />}
      </summary>
      <div
        className="record-options-panel"
        role="group"
        aria-label={name}
        onClick={(event) => {
          if ((event.target as Element).closest("button:not(:disabled)"))
            ref.current?.removeAttribute("open");
        }}
      >
        {children}
      </div>
    </details>
  );
}

export function RecordCopyLink({
  module,
  id,
  className = "secondary-button card-copy-link",
}: {
  module: string;
  id: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        await navigator.clipboard.writeText(cardShareUrl(module, id));
        setCopied(true);
      }}
    >
      <Copy size={18} />
      {copied ? "Link copiado" : "Copiar link"}
    </button>
  );
}

export function RecordContextActions({
  context,
  retention = false,
  customerId,
  recordLabel = retention ? "Ficha do cliente" : "Ficha do paciente",
}: {
  context: ReminderContext;
  retention?: boolean;
  recordLabel?: string;
  customerId?: string | null;
}) {
  const schedule = (
    <button type="button" onClick={() => openAgendaComposer(context)}>
      <CalendarDays size={18} />
      Agendar
    </button>
  );
  return (
    <>
      {retention && schedule}
      {retention && (
        <BaseAccessButton
          clientId={context.clientId}
          customerId={customerId}
          customerName={context.customerName}
          title={context.title}
        />
      )}
      <button type="button" onClick={() => openReminderComposer(context)}>
        <BellRing size={18} />
        Adicionar lembrete
      </button>
      <button type="button" onClick={() => openClientAlert(context)}>
        <ShieldAlert size={18} />
        Alerta
      </button>
      <button type="button" onClick={() => openClientChecklist(context)}>
        <ClipboardList size={18} />
        Checklist
      </button>
      <button type="button" onClick={() => openClientRecord(context)}>
        <FileUser size={18} />
        {recordLabel}
      </button>
      {!retention && schedule}
    </>
  );
}
