"use client";

import { useMemo, useState } from "react";
import { ExternalLink, Search } from "lucide-react";
import PaginatedItems from "@/app/PaginatedItems";
import { cardShareUrl } from "@/app/CardLinkEnhancer";
import { commercialWonClients } from "@/lib/commercial-won-clients";
import type {
  CommercialAnalyticsEntry,
  CommercialAnalyticsItem,
} from "@/lib/commercial-analytics";

const money = (value: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
    value / 100,
  );
const date = (value: string) =>
  value
    ? new Date(
        value.length === 10 ? `${value}T12:00:00-03:00` : value,
      ).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })
    : "—";
const normalized = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

export default function CommercialWonClients({
  sales,
  items,
  period,
}: {
  sales: CommercialAnalyticsEntry[];
  items: CommercialAnalyticsItem[];
  period: string;
}) {
  const [search, setSearch] = useState("");
  const rows = useMemo(
    () => commercialWonClients(sales, items),
    [sales, items],
  );
  const visible = rows.filter(({ entry, clientId, version }) =>
    normalized(
      [
        entry.item.title,
        entry.item.customer_name,
        clientId,
        version,
        entry.seller,
        entry.funnel,
      ].join(" "),
    ).includes(normalized(search.trim())),
  );
  return (
    <section
      className="commercial-won-clients"
      aria-label="Clientes ganhos no período"
    >
      <header>
        <div>
          <h2>Clientes ganhos</h2>
          <p>
            {period} · {visible.length} cliente(s) ·{" "}
            {money(visible.reduce((sum, row) => sum + row.entry.amount, 0))}
          </p>
          <small>
            Vendas pela data do ganho, incluindo leads cadastrados em períodos
            anteriores.
          </small>
        </div>
        <label className="commercial-won-search">
          <Search size={17} />
          <input
            aria-label="Pesquisar clientes ganhos"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Cliente, ID, vendedor ou CRM"
          />
        </label>
      </header>
      <div className="analytical-table-scroll">
        <table>
          <thead>
            <tr>
              <th>Cliente / ID</th>
              <th>Oportunidade / CRM</th>
              <th>Vendedor</th>
              <th>Ganho / Entrada</th>
              <th>Versão / Produtos</th>
              <th>Valor da venda</th>
              <th>Acompanhamento</th>
              <th>Agendamento</th>
            </tr>
          </thead>
          <tbody>
            <PaginatedItems
              label="clientes ganhos"
              table
              resetKey={visible.map((row) => row.entry.item.id).join(",")}
            >
              {visible.map(
                ({
                  entry,
                  clientId,
                  version,
                  phone,
                  sent,
                  followup,
                  responsible,
                  sentAt,
                  appointment,
                }) => (
                  <tr key={entry.item.id}>
                    <td>
                      <strong>
                        {entry.item.customer_name || entry.item.title}
                      </strong>
                      <small>ID: {clientId || "Não informado"}</small>
                      {phone && <small>{phone}</small>}
                    </td>
                    <td>
                      <a
                        href={cardShareUrl("commercial", entry.item.id)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {entry.item.title}
                        <ExternalLink size={13} />
                      </a>
                      <small>
                        {entry.funnel} · {entry.stage}
                      </small>
                      <small>{entry.origin}</small>
                    </td>
                    <td>{entry.seller}</td>
                    <td>
                      {date(entry.saleDate)}
                      <small>Entrada: {date(entry.createdDate)}</small>
                    </td>
                    <td>
                      {version || "Não informada"}
                      <small>
                        {entry.products.join(", ") || "Sem produtos informados"}
                      </small>
                    </td>
                    <td className="commercial-won-amount">
                      {money(entry.amount)}
                    </td>
                    <td>
                      <span
                        className={`commercial-won-routing ${sent ? "is-sent" : ""}`}
                      >
                        {sent ? "Enviado" : "Não enviado"}
                      </span>
                      {sent && (
                        <small>
                          {followup}
                          {responsible && ` · ${responsible}`}
                        </small>
                      )}
                      {sentAt && <small>Enviado em {date(sentAt)}</small>}
                    </td>
                    <td>
                      {appointment
                        ? `${date(appointment.slice(0, 10))} ${appointment.slice(11)}`
                        : "Sem agendamento"}
                    </td>
                  </tr>
                ),
              )}
            </PaginatedItems>
          </tbody>
        </table>
      </div>
      {!visible.length && (
        <p className="empty-copy">
          Nenhum cliente ganho para os filtros selecionados.
        </p>
      )}
    </section>
  );
}
