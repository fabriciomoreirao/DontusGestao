"use client";

import { useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Activity, Gauge, UsersRound, X } from "lucide-react";
import { parseJourney } from "@/app/CustomerSuccessJourneyModule";
import { csUtilization } from "@/lib/cs-utilization";
import { csPhaseLabels } from "@/lib/followup-feature-analytics";
import { paginate } from "@/lib/pagination";
import useDialogFocus from "@/app/useDialogFocus";

type Item = {
  id: string;
  title: string;
  customer_name?: string;
  owner: string;
  status: string;
  description?: string;
};
type Catalog = {
  catalog: string;
  name: string;
  active: boolean;
  description: string;
};
const percentage = (value: number) =>
  `${value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
type Entry = ReturnType<
  typeof csUtilization<{
    item: Item;
    journey: NonNullable<ReturnType<typeof parseJourney>>;
  }>
>["entries"][number];

export default function CsUtilizationIndicators({
  items,
  catalogs,
}: {
  items: Item[];
  catalogs: Catalog[];
}) {
  const [group, setGroup] = useState<"all" | "high" | "low" | null>(null);
  const data = useMemo(() => {
    const defaults = catalogs
      .filter((entry) => {
        if (!entry.active) return false;
        if (entry.catalog === "csFeatureBase") return true;
        if (
          !["csFeature", "csFeatureActive", "csFeaturePlus"].includes(
            entry.catalog,
          )
        )
          return false;
        try {
          return JSON.parse(entry.description || "{}").featureBase === true;
        } catch {
          return false;
        }
      })
      .map((entry) => entry.name);
    return csUtilization(
      items.flatMap((item) => {
        const journey = parseJourney(item.description || "");
        return journey ? [{ item, journey }] : [];
      }),
      defaults,
    );
  }, [items, catalogs]);
  const title =
    group === "high"
      ? "Clientes com score acima de 50%"
      : group === "low"
        ? "Clientes com score de até 50%"
        : "Clientes analisados";
  return (
    <section className="cs-utilization" aria-label="Utilização dos clientes">
      <header>
        <h3>Utilização dos clientes</h3>
        <p>
          Dos {data.total} clientes, {data.high.length} estão com score acima de
          50%, o que representa uma taxa de utilização de{" "}
          {percentage(data.rate)}. Os outros {data.low.length} clientes estão
          com score de até 50%.
        </p>
      </header>
      <div className="cs-utilization-kpis">
        <button type="button" onClick={() => setGroup("all")}>
          <UsersRound />
          <span>
            Clientes analisados<strong>{data.total}</strong>
            <small>Ver todos os clientes</small>
          </span>
        </button>
        <button type="button" onClick={() => setGroup("high")}>
          <Activity />
          <span>
            Score acima de 50%<strong>{data.high.length}</strong>
            <small>Ver clientes em utilização</small>
          </span>
        </button>
        <button type="button" onClick={() => setGroup("high")}>
          <Gauge />
          <span>
            Taxa de utilização<strong>{percentage(data.rate)}</strong>
            <small>Clientes com score acima de 50%</small>
          </span>
        </button>
        <button type="button" onClick={() => setGroup("low")}>
          <UsersRound />
          <span>
            Baixa utilização<strong>{data.low.length}</strong>
            <small>Score de até 50%, inclusive</small>
          </span>
        </button>
      </div>
      <small>
        Cada card de acompanhamento conta uma vez, conforme os filtros
        aplicados.
      </small>
      {group && (
        <UtilizationClients
          title={title}
          entries={group === "all" ? data.entries : data[group]}
          onClose={() => setGroup(null)}
        />
      )}
    </section>
  );
}

function UtilizationClients({
  title,
  entries,
  onClose,
}: {
  title: string;
  entries: Entry[];
  onClose: () => void;
}) {
  const dialog = useRef<HTMLElement>(null);
  useDialogFocus(dialog, onClose);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const rows = entries.filter(({ item, journey }) =>
    `${item.customer_name || item.title} ${journey.clientId} ${item.owner}`
      .toLocaleLowerCase("pt-BR")
      .includes(query.trim().toLocaleLowerCase("pt-BR")),
  );
  const result = paginate(rows, page, 10);
  return createPortal(
    <div
      className="modal-backdrop cs-utilization-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="modal commercial-indicator-clients cs-utilization-clients"
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
      >
        <header className="modal-head">
          <div>
            <h2>{title}</h2>
            <p>{entries.length} cliente(s) nos filtros aplicados</p>
          </div>
          <button
            type="button"
            className="icon-button"
            aria-label="Fechar lista de clientes"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </header>
        <label className="cs-utilization-search">
          Pesquisar cliente ou responsável
          <input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
          />
        </label>
        <div className="indicator-clients-scroll analytical-table-scroll">
          <table>
            <thead>
              <tr>
                <th>Cliente / ID</th>
                <th>Responsável</th>
                <th>Score</th>
                <th>Etapa</th>
                <th>Acompanhamento</th>
                <th>Ação</th>
              </tr>
            </thead>
            <tbody>
              {result.items.map(({ item, journey, score }) => (
                <tr key={item.id}>
                  <td>
                    {item.customer_name || item.title}
                    <small>{journey.clientId || "ID não informado"}</small>
                  </td>
                  <td>{item.owner || "Não atribuído"}</td>
                  <td>{score}%</td>
                  <td>{csPhaseLabels[journey.phase] || item.status}</td>
                  <td>
                    {journey.track === "retention" ? "Retenção" : "Ativação"}
                  </td>
                  <td>
                    <a
                      href={`/?mod=cs&csFlow=${journey.track === "retention" ? "evolution" : "onboarding"}&card=${encodeURIComponent(item.id)}`}
                    >
                      Abrir card
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && <p>Nenhum cliente encontrado.</p>}
        </div>
        <nav
          className="cs-utilization-pagination"
          aria-label="Paginação de clientes"
        >
          <button
            type="button"
            disabled={result.page <= 1}
            onClick={() => {
              setPage(result.page - 1);
              dialog.current?.focus();
            }}
          >
            Anterior
          </button>
          <span>
            {result.start}–{result.end} de {result.total} · Página {result.page}{" "}
            de {result.pages}
          </span>
          <button
            type="button"
            disabled={result.page >= result.pages}
            onClick={() => {
              setPage(result.page + 1);
              dialog.current?.focus();
            }}
          >
            Próxima
          </button>
        </nav>
      </section>
    </div>,
    document.querySelector(".app-shell") || document.body,
  );
}
