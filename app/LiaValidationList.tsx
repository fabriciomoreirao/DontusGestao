"use client";
import { useState } from "react";
import {
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  FileText,
  Link as LinkIcon,
  Send,
  UserRound,
  X,
} from "lucide-react";
import PhoneLink from "@/app/PhoneLink";
import {
  LiaFormStatus,
  effectiveLiaFormRequests,
  liaFormUrl,
  type LiaFormRequest,
} from "@/app/LiaForms";
import { formatMoney } from "@/lib/money";

export type LiaValidationRow = {
  id: string;
  name: string;
  clientId: string;
  plan: string;
  valueCents: number;
  whatsapp: string;
  enteredAt: string;
  owner: string;
  requests: LiaFormRequest[];
};

const shortDate = (value: string) =>
  value ? value.slice(0, 10).split("-").reverse().join("/") : "—";
const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

/** Validação como fila simples: conferir o forms e direcionar ao responsável. */
export default function LiaValidationList({
  rows,
  owners,
  ownerCounts,
  busy,
  canValidate,
  onOpen,
  onDirect,
}: {
  rows: LiaValidationRow[];
  owners: string[];
  ownerCounts: Record<string, number>;
  busy: boolean;
  canValidate: boolean;
  onOpen: (id: string) => void;
  onDirect: (id: string, owner: string) => Promise<boolean>;
}) {
  const [directing, setDirecting] = useState<LiaValidationRow | null>(null);
  if (!rows.length)
    return (
      <div className="lia-validation-list">
        <p className="empty-state">Nenhum cliente aguardando validação.</p>
      </div>
    );
  return (
    <div className="lia-validation-list lia-client-table">
      <table>
        <thead>
          <tr>
            <th>Cliente / ID</th>
            <th>Plano LIA</th>
            <th>Valor</th>
            <th>Entrada</th>
            <th>WhatsApp</th>
            <th>Formulário</th>
            <th>Responsável</th>
            <th>Detalhes</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const blocked = !row.requests.length
              ? "Gere o link do formulário na ficha do cliente."
              : !row.plan
                ? "Informe o plano LIA na ficha do cliente."
                : "";
            return (
              <tr key={row.id}>
                <td>
                  <div className="lia-client-name">
                    <button type="button" onClick={() => onOpen(row.id)}>
                      <strong>{row.name}</strong>
                      <small>ID {row.clientId || "—"}</small>
                    </button>
                  </div>
                </td>
                <td>{row.plan || "Não informado"}</td>
                <td>{formatMoney(row.valueCents)}</td>
                <td>{shortDate(row.enteredAt)}</td>
                <td>
                  <PhoneLink phone={row.whatsapp || "Não informado"} />
                </td>
                <td>
                  <LiaFormStatus requests={row.requests} />
                </td>
                <td>
                  <span className="lia-validation-blocked">
                    <button
                      type="button"
                      className="primary-button compact lia-validation-direct-button"
                      disabled={busy || !canValidate || Boolean(blocked)}
                      title={
                        !canValidate
                          ? "Somente aprovadores de acompanhamento podem direcionar."
                          : blocked || undefined
                      }
                      onClick={() => setDirecting(row)}
                    >
                      <Send size={14} /> Direcionar ao responsável
                    </button>
                    {!canValidate ? (
                      <small>Sem permissão de aprovador.</small>
                    ) : blocked ? (
                      <small>
                        {blocked}{" "}
                        <button
                          type="button"
                          className="link-button"
                          onClick={() => onOpen(row.id)}
                        >
                          Abrir ficha <ExternalLink size={12} />
                        </button>
                      </small>
                    ) : null}
                  </span>
                </td>
                <td>
                  <ValidationTools row={row} onOpen={onOpen} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {directing && (
        <DirectModal
          row={directing}
          owners={owners}
          ownerCounts={ownerCounts}
          busy={busy}
          onClose={() => setDirecting(null)}
          onConfirm={async (owner) => {
            if (await onDirect(directing.id, owner)) setDirecting(null);
          }}
        />
      )}
    </div>
  );
}

/** Atalhos de apoio: gerar/copiar o link do forms, ver respostas e abrir a ficha. */
function ValidationTools({
  row,
  onOpen,
}: {
  row: LiaValidationRow;
  onOpen: (id: string) => void;
}) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const link = effectiveLiaFormRequests(row.requests)[0];
  const answered = row.requests.some((entry) => entry.submittedAt);
  async function copy() {
    try {
      await navigator.clipboard.writeText(liaFormUrl(link.token));
      setCopied(true);
      setError("");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Não foi possível copiar. Abra a ficha.");
    }
  }
  return (
    <span className="lia-validation-tools">
      {link ? (
        <button
          type="button"
          className="secondary-button compact"
          onClick={() => void copy()}
        >
          <Copy size={13} /> {copied ? "Link copiado" : "Copiar link"}
        </button>
      ) : (
        <button
          type="button"
          className="secondary-button compact"
          onClick={() => onOpen(row.id)}
        >
          <LinkIcon size={13} /> Gerar link
        </button>
      )}
      {answered ? (
        <a
          className="secondary-button compact"
          href={`/lia-form-responses/${row.id}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          <FileText size={13} /> Respostas
        </a>
      ) : (
        <button
          type="button"
          className="secondary-button compact"
          disabled
          title="O cliente ainda não respondeu o formulário."
        >
          <FileText size={13} /> Respostas
        </button>
      )}
      <button
        type="button"
        className="secondary-button compact"
        onClick={() => onOpen(row.id)}
      >
        <ExternalLink size={13} /> Ficha
      </button>
      {error && <small className="form-error">{error}</small>}
    </span>
  );
}

function DirectModal({
  row,
  owners,
  ownerCounts,
  busy,
  onClose,
  onConfirm,
}: {
  row: LiaValidationRow;
  owners: string[];
  ownerCounts: Record<string, number>;
  busy: boolean;
  onClose: () => void;
  onConfirm: (owner: string) => Promise<void>;
}) {
  const [owner, setOwner] = useState(
    owners.includes(row.owner) ? row.owner : "",
  );
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
    >
      <section
        className="modal lia-direct-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Encaminhar cliente"
      >
        <header className="modal-head">
          <div>
            <span className="eyebrow">VALIDAÇÃO · LIA</span>
            <h2>Encaminhar cliente</h2>
            <p>Selecione quem ficará responsável pelo acompanhamento.</p>
          </div>
          <button
            type="button"
            className="icon-button"
            aria-label="Fechar"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </header>
        <section className="lia-direct-summary">
          <span className="lia-direct-avatar">{initials(row.name)}</span>
          <span>
            <strong>{row.name}</strong>
            <small>ID {row.clientId || "—"}</small>
          </span>
          <span>
            <small>Plano</small>
            <strong>{row.plan || "—"}</strong>
          </span>
          <span>
            <small>Valor da venda</small>
            <strong>{formatMoney(row.valueCents)}</strong>
          </span>
          <span>
            <small>Data da contratação</small>
            <strong>{shortDate(row.enteredAt)}</strong>
          </span>
        </section>
        <div
          className="lia-direct-options"
          role="radiogroup"
          aria-label="Responsável pelo acompanhamento"
        >
          {owners.map((name) => (
            <label key={name} className={owner === name ? "selected" : ""}>
              <input
                type="radio"
                name="lia-owner"
                checked={owner === name}
                onChange={() => setOwner(name)}
              />
              <UserRound size={18} aria-hidden="true" />
              <strong>{name.split(" ")[0]}</strong>
              <b title="Clientes em acompanhamento">{ownerCounts[name] ?? 0}</b>
            </label>
          ))}
        </div>
        <ol className="lia-direct-flow" aria-label="Fluxo do encaminhamento">
          <li>
            <Check size={14} /> Validação
          </li>
          <ArrowRight size={14} aria-hidden="true" />
          <li>
            <UserRound size={14} />{" "}
            {owner ? owner.split(" ")[0] : "Responsável"}
          </li>
          <ArrowRight size={14} aria-hidden="true" />
          <li>
            <Check size={14} /> Primeira etapa do Kanban
          </li>
        </ol>
        <footer className="modal-actions">
          <button type="button" onClick={onClose} disabled={busy}>
            Cancelar
          </button>
          <button
            type="button"
            className="primary-button"
            disabled={busy || !owner}
            onClick={() => void onConfirm(owner)}
          >
            <Send size={16} /> Confirmar encaminhamento
          </button>
        </footer>
      </section>
    </div>
  );
}
