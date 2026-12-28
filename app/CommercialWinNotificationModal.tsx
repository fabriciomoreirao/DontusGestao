"use client";
import { useRef, useState } from "react";
import { Trophy, Tv, EyeOff, X } from "lucide-react";
import useDialogFocus from "@/app/useDialogFocus";

export default function CommercialWinNotificationModal({
  customer,
  onCancel,
  onConfirm,
}: {
  customer: string;
  onCancel: () => void;
  onConfirm: (notify: boolean) => void;
}) {
  const [choice, setChoice] = useState<boolean | null>(null);
  const dialog = useRef<HTMLElement>(null);
  useDialogFocus(dialog, onCancel);
  return (
    <div
      className="modal-backdrop commercial-win-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <section
        ref={dialog}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="commercial-win-title"
        className="modal win-modal"
        data-detail-enhancement="disabled"
      >
        <header className="modal-head">
          <div>
            <span className="eyebrow">RESULTADO COMERCIAL</span>
            <h2 id="commercial-win-title">Confirmar ganho</h2>
            <p>{customer}</p>
          </div>
          <button
            type="button"
            className="icon-button"
            aria-label="Fechar confirmação de ganho"
            onClick={onCancel}
          >
            <X size={20} />
          </button>
        </header>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (choice !== null) onConfirm(choice);
          }}
        >
          <fieldset>
            <legend>Mostrar esta venda na televisão?</legend>
            <label>
              <input
                type="radio"
                name="notify-sale"
                required
                checked={choice === true}
                onChange={() => setChoice(true)}
              />
              <span>
                <Tv size={20} aria-hidden="true" />
                <strong>Sim, mostrar</strong>
                <small>Aparece no painel externo da equipe</small>
              </span>
            </label>
            <label>
              <input
                type="radio"
                name="notify-sale"
                required
                checked={choice === false}
                onChange={() => setChoice(false)}
              />
              <span>
                <EyeOff size={20} aria-hidden="true" />
                <strong>Não mostrar</strong>
                <small>Só registra a venda, sem avisar</small>
              </span>
            </label>
          </fieldset>
          <p>Nos dois casos a venda fica registrada como ganha.</p>
          <footer>
            <button
              type="button"
              className="secondary-button"
              onClick={onCancel}
            >
              Cancelar
            </button>
            <button type="submit" className="primary-button">
              <Trophy size={16} /> Confirmar ganho
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
