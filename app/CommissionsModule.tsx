"use client";
import {
  buildCommissionData,
  parseRecord,
  safe,
  type WorkItem,
  type Customer,
  type Catalog,
  type Employee,
  type User,
  type OperationResult,
  type Scope,
  type CommissionRecord,
  type Row,
} from "@/lib/commission-data";

import DateRangeFilter from "@/app/DateRangeFilter";
import { dateRangeLabel, dateRangeBounds } from "@/lib/date-range";

import PaginatedItems from "@/app/PaginatedItems";
import PhoneLink from "@/app/PhoneLink";

import { liaCommissionStages } from "@/lib/commission-sources";
import CommissionSettings from "@/app/CommissionSettings";
import CommissionValueModal from "@/app/CommissionValueModal";
import ManualCommissionModal from "@/app/ManualCommissionModal";
import {
  CommissionConfirmationControl,
  confirmationDate,
} from "@/app/CommissionConfirmations";
import { useReminderFilter } from "@/app/ReminderFilters";
import {
  calculateCommission,
  normalizeCommissionName,
} from "@/lib/commission-rules";

import {
  BadgeCheck,
  Building2,
  CalendarCheck2,
  ChartNoAxesCombined,
  CircleDollarSign,
  Mail,
  MapPin,
  FileDown,
  Pencil,
  Plus,
  Settings,
  ShieldCheck,
  X,
  XCircle,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

const stageValue = (value: string) =>
  /^\d{4}-\d{2}-\d{2}/.test(value) ? confirmationDate(value) : value;
const currencyFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});
const money = (cents: number) => currencyFormatter.format(cents / 100);
const date = (value?: string) =>
  value
    ? new Intl.DateTimeFormat("pt-BR", {
        dateStyle: "short",
        timeStyle: "short",
      }).format(new Date(value))
    : "—";
const monthLabel = (value: string) =>
  new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" }).format(
    new Date(`${value}-02T12:00:00`),
  );
const currentMonth = () =>
  new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    timeZone: "America/Sao_Paulo",
  }).format(new Date());
const normalize = normalizeCommissionName;
const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      })[char]!,
  );
const avatar = (name: string, photo?: string) => (
  <span
    className={`commission-avatar ${photo ? "has-photo" : ""}`}
    style={photo ? { backgroundImage: `url("${photo}")` } : undefined}
  >
    {!photo &&
      name
        .split(" ")
        .map((part) => part[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()}
  </span>
);
const scopeLabel = (scope: Scope) =>
  scope === "commercial"
    ? "Comercial"
    : scope === "lia"
      ? "LIA"
      : "Sucesso do Cliente";

export default function CommissionsModule({
  items: allItems,
  customers,
  catalogs,
  employees,
  currentUser,
  busy,
  canApprove,
  canManage,
  operate,
}: {
  items: WorkItem[];
  customers: Customer[];
  catalogs: Catalog[];
  employees: Employee[];
  currentUser: User;
  busy: boolean;
  canApprove: boolean;
  canManage: boolean;
  operate: (
    payload: Record<string, unknown>,
    success: string,
  ) => Promise<OperationResult>;
}) {
  const [scope, setScope] = useState<Scope>("commercial");
  const [competence, setCompetence] = useState(currentMonth());
  const [employeeFilter, setEmployeeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [settings, setSettings] = useState(false);
  const [decision, setDecision] = useState<{
    row: Row;
    decision: "approved" | "rejected";
  } | null>(null);
  const [requestedCommission] = useState(() =>
    typeof window === "undefined"
      ? null
      : new URLSearchParams(window.location.search).get("commission"),
  );
  const { rows, activeEmployees } = useMemo(
    () =>
      buildCommissionData({
        allItems,
        customers,
        catalogs,
        employees,
        scope,
        competence,
      }),
    [allItems, customers, catalogs, employees, scope, competence],
  );
  useEffect(() => {
    if (!requestedCommission) return;
    const timer = window.setTimeout(() => {
      const linked = allItems
        .filter((item) => item.module === "commissions")
        .map((item) => ({ item, detail: parseRecord(item.description) }))
        .find(
          (entry) =>
            entry.item.id === requestedCommission ||
            entry.detail?.sourceKey === requestedCommission,
        );
      if (!linked?.detail) return;
      setScope(linked.detail.scope);
      setCompetence(linked.detail.competence);
      setEmployeeFilter(linked.detail.employeeName);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [requestedCommission, allItems]);
  const reminderFilter = useReminderFilter("commissions");
  const [selectedCustomer, setSelectedCustomer] = useState<Row | null>(null);
  const [manualOpen, setManualOpen] = useState(false);
  const [editingValue, setEditingValue] = useState<Row | null>(null);
  const ownEmployee = employees.find(
    (employee) =>
      employee.email.toLowerCase() === currentUser.email.toLowerCase(),
  );
  const scopedRows = rows.filter(
    (row) =>
      canApprove ||
      canManage ||
      (row.employeeId
        ? row.employeeId === ownEmployee?.id
        : normalize(row.employeeName) === normalize(currentUser.displayName)),
  );
  const visible = scopedRows.filter(
    (row) =>
      reminderFilter.matches({
        entityId: row.sourceKey,
        title: row.customerName,
      }) &&
      (employeeFilter === "all" || row.employeeName === employeeFilter) &&
      (statusFilter === "all" ||
        (row.recordDetail?.decision || "pending") === statusFilter),
  );
  const approved = visible.filter(
    (row) => row.recordDetail?.decision === "approved",
  );
  const approvedTotal = approved.reduce(
    (sum, row) => sum + (row.recordDetail?.commissionCents || 0),
    0,
  );
  const proposedTotal = visible.reduce(
    (sum, row) => sum + row.proposedCents,
    0,
  );
  async function decide(
    row: Row,
    next: "approved" | "rejected",
    reason: string,
    baseCents = row.saleValueCents,
  ) {
    const calculation = row.appliedRule
      ? calculateCommission(
          row.appliedRule,
          baseCents,
          row.score,
          row.monthlySalesCents,
          row.commissionOffsetCents,
        )
      : null;
    const detail: CommissionRecord = {
      ...(row.recordDetail || {}),
      kind: "commissionRecord",
      sourceKey: row.sourceKey,
      sourceId: row.sourceId,
      scope,
      competence: row.competence,
      employeeId: row.employeeId,
      employeeName: row.employeeName,
      employeePhoto: row.employeePhoto,
      customerName: row.customerName,
      product: row.product,
      saleValueCents: baseCents,
      monthlySalesCents: row.monthlySalesCents,
      liaStages: row.liaStages,
      score: row.score,
      customerStatus: row.customerStatus,
      sourceStatus: row.sourceStatus,
      usageStatus: row.usageStatus,
      responsible: row.responsible,
      sector: row.sector,
      routedAt: row.routedAt,
      commissionCents:
        next === "approved"
          ? row.manual
            ? row.proposedCents
            : (calculation?.cents ?? row.proposedCents)
          : 0,
      ruleLabel: row.manual
        ? row.ruleLabel
        : calculation?.label || row.ruleLabel,
      decision: next,
      reason,
      decidedBy: currentUser.displayName,
      decidedAt: new Date().toISOString(),
      viewedAt: row.recordDetail?.viewedAt || "",
      agreedAt: row.recordDetail?.agreedAt || "",
    };
    const payload = row.record
      ? {
          action: "updateWorkItem",
          id: row.record.id,
          title: `${row.employeeName} · ${row.customerName}`,
          owner: row.employeeName,
          amountCents: detail.commissionCents,
          version: row.record.version,
          description: JSON.stringify(detail),
        }
      : {
          action: "createWorkItem",
          module: "commissions",
          recordType: `Comissão ${scopeLabel(scope)}`,
          title: `${row.employeeName} · ${row.customerName}`,
          customerName: row.customerName,
          owner: row.employeeName,
          team: scopeLabel(scope),
          status: next === "approved" ? "Aprovada" : "Reprovada",
          priority: "P3",
          amountCents: detail.commissionCents,
          description: JSON.stringify(detail),
        };
    const result = await operate(
      payload,
      `Comissão ${next === "approved" ? "aprovada" : "reprovada"} e registrada.`,
    );
    if (result) setDecision(null);
  }
  async function saveClientValue(row: Row, baseCents: number) {
    const calculation = row.appliedRule
      ? calculateCommission(
          row.appliedRule,
          baseCents,
          row.score,
          row.monthlySalesCents,
          row.commissionOffsetCents,
        )
      : null;
    const {
      record,
      recordDetail,
      proposedCents,
      ruleFound,
      appliedRule,
      ...metadata
    } = row;
    const detail: CommissionRecord = {
      ...recordDetail,
      ...metadata,
      kind: "commissionRecord",
      saleValueCents: baseCents,
      commissionCents: 0,
      ruleLabel: row.manual
        ? row.ruleLabel
        : calculation?.label || "Regra não configurada",
      decision: "pending",
      reason: "",
      decidedBy: "",
      decidedAt: "",
      viewedAt: "",
      agreedAt: "",
    };
    const payload = record
      ? {
          action: "updateWorkItem",
          id: record.id,
          title: record.title,
          owner: row.employeeName,
          amountCents: 0,
          version: record.version,
          description: JSON.stringify(detail),
        }
      : {
          action: "createWorkItem",
          module: "commissions",
          recordType: `Comissão ${scopeLabel(row.scope)}`,
          title: `${row.employeeName} · ${row.customerName}`,
          customerName: row.customerName,
          owner: row.employeeName,
          team: scopeLabel(row.scope),
          status: "Pendente",
          priority: "P3",
          amountCents: 0,
          description: JSON.stringify(detail),
        };
    const saved = await operate(
      payload,
      "Valor do cliente salvo. Comissão recalculada para aprovação.",
    );
    if (saved) setEditingValue(null);
    return Boolean(saved);
  }
  const report = () => {
    const finalRows = visible.filter((row) =>
      ["approved", "rejected"].includes(row.recordDetail?.decision || ""),
    );
    const popup = window.open("", "_blank", "noopener,noreferrer");
    if (!popup) return;
    const groups = [...new Set(finalRows.map((row) => row.employeeName))];
    popup.document.write(
      `<!doctype html><html><head><title>Comissões Dontus · ${competence}</title><style>body{font:12px Arial;color:#122033;padding:32px}header{border-bottom:3px solid #087fea;padding-bottom:16px}h1{margin:0;font-size:26px}.employee{page-break-inside:avoid;margin:26px 0}.person{display:flex;align-items:center;gap:12px}.person img,.initial{width:52px;height:52px;border-radius:14px;object-fit:cover;background:#e5f2ff;display:grid;place-items:center;font-weight:bold}table{width:100%;border-collapse:collapse;margin-top:14px}th,td{border:1px solid #dce5ef;padding:8px;text-align:left}th{background:#edf6ff}.ok{color:#087a4d}.no{color:#b4233b}.total{text-align:right;font-size:15px;font-weight:bold;margin-top:10px}</style></head><body><header><h1>Dontus · Relatório de Comissões</h1><p>${escapeHtml(scopeLabel(scope))} · ${escapeHtml(dateRangeLabel(competence))} · emitido em ${escapeHtml(date(new Date().toISOString()))}</p></header>${groups
        .map((name) => {
          const group = finalRows.filter((row) => row.employeeName === name);
          const photo = group[0]?.employeePhoto;
          return `<section class="employee"><div class="person">${photo ? `<img src="${escapeHtml(photo)}">` : `<div class="initial">${escapeHtml(name.slice(0, 2).toUpperCase())}</div>`}<div><h2>${escapeHtml(name)}</h2><p>${group.length} lançamento(s)</p></div></div><table><thead><tr><th>Cliente</th><th>Produto</th><th>Venda</th><th>Score</th><th>Decisão</th><th>Comissão</th><th>Motivo</th></tr></thead><tbody>${group.map((row) => `<tr><td>${escapeHtml(row.customerName)}</td><td>${escapeHtml(row.product)}</td><td>${money(row.saleValueCents)}</td><td>${row.score === null ? "—" : `${row.score}%`}</td><td class="${row.recordDetail?.decision === "approved" ? "ok" : "no"}">${row.recordDetail?.decision === "approved" ? "Aprovada" : "Reprovada"}</td><td>${money(row.recordDetail?.commissionCents || 0)}</td><td>${escapeHtml(row.recordDetail?.reason || "")}</td></tr>`).join("")}</tbody></table><p class="total">Total aprovado: ${money(group.reduce((sum, row) => sum + (row.recordDetail?.commissionCents || 0), 0))}</p></section>`;
        })
        .join("")}<script>window.print()<\/script></body></html>`,
    );
    popup.document.close();
  };
  if (settings && canManage)
    return (
      <CommissionSettings
        initialScope={scope}
        catalogs={catalogs}
        employees={activeEmployees}
        busy={busy}
        operate={operate}
        onBack={() => setSettings(false)}
      />
    );
  return (
    <section className="commissions-module task-visual-standard">
      <header className="module-page-header">
        <div className="module-page-title">
          <span className="module-page-title-icon">
            <CircleDollarSign size={21} />
          </span>
          <span className="module-page-copy">
            <span className="eyebrow">GESTÃO · REMUNERAÇÃO VARIÁVEL</span>
            <h1>Comissões</h1>
            <p>Aprovação com motivo e confirmação mensal por responsável.</p>
          </span>
        </div>
        <div className="module-page-actions">
          {(canApprove || canManage) && (
            <button
              className="primary-button"
              onClick={() => setManualOpen(true)}
            >
              <Plus size={16} />
              Adicionar valor manual
            </button>
          )}
          {canManage && (
            <button
              className="icon-button"
              onClick={() => setSettings(true)}
              title="Configurar comissões"
            >
              <Settings size={18} />
            </button>
          )}
          <button
            className="secondary-button"
            onClick={report}
            disabled={
              !visible.some((row) =>
                ["approved", "rejected"].includes(
                  row.recordDetail?.decision || "",
                ),
              )
            }
          >
            <FileDown size={16} />
            Gerar PDF
          </button>
        </div>
      </header>
      <nav className="commission-tabs">
        <button
          className={scope === "commercial" ? "active" : ""}
          onClick={() => setScope("commercial")}
        >
          <CircleDollarSign />
          Comercial
        </button>
        <button
          className={scope === "cs" ? "active" : ""}
          onClick={() => setScope("cs")}
        >
          <ShieldCheck />
          Sucesso do Cliente
        </button>
        <button
          className={scope === "lia" ? "active" : ""}
          onClick={() => setScope("lia")}
        >
          <ShieldCheck />
          LIA
        </button>
      </nav>
      <section className="commission-summary">
        <article>
          <span>Competência</span>
          <strong>{dateRangeLabel(competence)}</strong>
          <small>{visible.length} lançamento(s)</small>
        </article>
        <article>
          <span>Valor analisado</span>
          <strong>
            {money(visible.reduce((sum, row) => sum + row.saleValueCents, 0))}
          </strong>
          <small>base de cálculo</small>
        </article>
        <article>
          <span>Comissão prevista</span>
          <strong>{money(proposedTotal)}</strong>
          <small>conforme regras</small>
        </article>
        <article className="positive">
          <span>Total aprovado</span>
          <strong>{money(approvedTotal)}</strong>
          <small>{approved.length} aprovação(ões)</small>
        </article>
      </section>
      <section
        className="review-workspace-panel review-filter-panel"
        aria-label="Filtros de comissões"
      >
        <div className="review-filter-grid">
          <label>
            <span>Colaborador</span>
            <select
              value={employeeFilter}
              onChange={(event) => setEmployeeFilter(event.target.value)}
            >
              <option value="all">Todos os colaboradores</option>
              {[...new Set(scopedRows.map((row) => row.employeeName))].map(
                (name) => (
                  <option key={name}>{name}</option>
                ),
              )}
            </select>
          </label>
          <label>
            <span>Decisão</span>
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="all">Todas as decisões</option>
              <option value="pending">Pendentes</option>
              <option value="approved">Aprovadas</option>
              <option value="rejected">Reprovadas</option>
            </select>
          </label>
          {reminderFilter.control}
        </div>
        <div className="review-filter-period">
          <DateRangeFilter
            value={competence}
            onChange={setCompetence}
            label="Datas das comissões"
            showClear={false}
          />
          <button
            type="button"
            className="secondary-button operation-filter-clear"
            onClick={() => {
              setCompetence(currentMonth());
              setEmployeeFilter("all");
              setStatusFilter("all");
              reminderFilter.setMode("all");
            }}
            aria-label="Limpar todos os filtros"
          >
            Limpar
          </button>
        </div>
        <div className="commission-filter-confirmations">
          {[...new Set(visible.map((row) => row.competence))]
            .sort()
            .map((confirmationMonth) => (
              <CommissionConfirmationControl
                key={confirmationMonth}
                periodLabel={dateRangeLabel(competence)}
                module="commissions"
                scope={scope}
                competence={confirmationMonth}
                entries={visible
                  .filter((row) => row.competence === confirmationMonth)
                  .flatMap((row) =>
                    row.record
                      ? [{ id: row.record.id, version: row.record.version }]
                      : [],
                  )}
                complete={
                  visible.length > 0 &&
                  visible
                    .filter((row) => row.competence === confirmationMonth)
                    .every(
                      (row) =>
                        !row.needsReview &&
                        Boolean(row.record) &&
                        ["approved", "rejected"].includes(
                          row.recordDetail?.decision || "",
                        ),
                    )
                }
                canGenerate={canApprove || canManage}
                employee={employeeFilter}
                filters={{
                  Setor: scopeLabel(scope),
                  Período: dateRangeLabel(competence),
                  Competência: confirmationMonth,
                  Responsável:
                    employeeFilter === "all" ? "Todos" : employeeFilter,
                  Decisão:
                    statusFilter === "all"
                      ? "Todas"
                      : statusFilter === "approved"
                        ? "Aprovadas"
                        : statusFilter === "rejected"
                          ? "Reprovadas"
                          : "Pendentes",
                  Lembretes: {
                    all: "Todos",
                    today: "Para hoje",
                    scheduled: "Com agendamento",
                    none: "Sem agendamento",
                  }[reminderFilter.mode],
                }}
              />
            ))}
        </div>
      </section>
      <section className="commission-table">
        <div className="commission-table-summary" role="status">
          <strong>{visible.length}</strong>{" "}
          {visible.length === 1 ? "resultado" : "resultados"}
        </div>
        <div className="commission-row head">
          <span>Cliente / produto</span>
          <span>Colaborador</span>
          <span>{scope === "cs" ? "Score do cliente" : "Venda"}</span>
          <span>Regra e cálculo</span>
          <span>Decisão</span>
          <span>Ações</span>
        </div>
        {visible.length === 0 ? (
          <div className="commission-empty">
            <CircleDollarSign />
            <h2>Nenhum lançamento nesta competência</h2>
            <p>
              As vendas e os clientes encaminhados aparecerão automaticamente
              aqui.
            </p>
          </div>
        ) : (
          <PaginatedItems label="comissões">
            {visible.map((row) => {
              const detail = row.recordDetail;
              const cancelled = /cancel/i.test(
                `${row.customerStatus || ""} ${row.sourceStatus || ""}`,
              );
              return (
                <article
                  data-reminder-entity-id={row.sourceKey}
                  className={`commission-row ${cancelled ? "cancelled" : ""}`}
                  key={row.sourceKey}
                >
                  <span>
                    <button
                      className="commission-customer-link"
                      onClick={() => setSelectedCustomer(row)}
                    >
                      {row.customerName}
                    </button>
                    <small>
                      {row.product} · {money(row.saleValueCents)}
                    </small>
                    <small className="commission-source-meta">
                      {row.customerStatus || "Cliente"} ·{" "}
                      {row.sourceStatus || "Em acompanhamento"} ·{" "}
                      {row.sector || scopeLabel(scope)}
                    </small>
                    {row.scope === "lia" && row.liaStages && (
                      <small>
                        Configuração Inicial:{" "}
                        {stageValue(row.liaStages.configuration)} · Testes do
                        Cliente: {stageValue(row.liaStages.tests)} · Liberação:{" "}
                        {stageValue(row.liaStages.release)} · Status:{" "}
                        {row.liaStages.current}
                      </small>
                    )}
                    {cancelled && (
                      <small className="commission-cancelled-note">
                        Cancelado · disponível para reprovação
                      </small>
                    )}
                  </span>
                  <span
                    className="commission-person"
                    data-collaborator-name={row.employeeName}
                  >
                    {avatar(row.employeeName, row.employeePhoto)}
                    <span>
                      <strong>{row.employeeName}</strong>
                      <small>{row.responsible || scopeLabel(scope)}</small>
                    </span>
                  </span>
                  <span>
                    <strong>
                      {scope !== "cs"
                        ? money(row.saleValueCents)
                        : row.score === null
                          ? "—"
                          : `${row.score}%`}
                    </strong>
                    <small>
                      {scope !== "cs"
                        ? row.competence
                        : row.usageStatus || "score de utilização"}
                    </small>
                  </span>
                  <span>
                    <strong>
                      {detail && detail.decision !== "pending"
                        ? money(detail.commissionCents)
                        : row.ruleFound
                          ? money(row.proposedCents)
                          : "Pendente"}
                    </strong>
                    <small className={!row.ruleFound ? "warning" : ""}>
                      {row.ruleLabel}
                    </small>
                    {row.needsReview && (
                      <small className="warning">
                        Total mensal alterado. Revise a aprovação.
                      </small>
                    )}
                    {!row.saleValueCents && row.ruleFound && !row.manual && (
                      <small className="warning">
                        Valor base não informado · revise ao aprovar
                      </small>
                    )}
                  </span>
                  <span>
                    <b
                      className={`commission-status ${detail?.decision || "pending"}`}
                    >
                      {detail?.decision === "approved"
                        ? "Aprovada"
                        : detail?.decision === "rejected"
                          ? "Reprovada"
                          : "Pendente"}
                    </b>
                    {detail?.reason && (
                      <small title={detail.reason}>{detail.reason}</small>
                    )}
                  </span>
                  <span className="commission-actions">
                    {(canApprove || canManage) && (
                      <>
                        <button
                          type="button"
                          disabled={
                            busy || (row.scope === "commercial" && !row.manual)
                          }
                          title={
                            row.scope === "commercial" && !row.manual
                              ? "O valor é obtido da venda no CRM Comercial"
                              : "Editar valor do cliente"
                          }
                          aria-label={`Editar valor de ${row.customerName}`}
                          onClick={() => setEditingValue(row)}
                        >
                          <Pencil />
                        </button>
                        <button
                          disabled={!row.ruleFound || busy || cancelled}
                          title={
                            cancelled
                              ? "Lançamento cancelado: utilize Reprovar"
                              : "Aprovar"
                          }
                          onClick={() =>
                            setDecision({ row, decision: "approved" })
                          }
                        >
                          <BadgeCheck />
                        </button>
                        <button
                          disabled={busy}
                          className="danger"
                          title="Reprovar"
                          onClick={() =>
                            setDecision({ row, decision: "rejected" })
                          }
                        >
                          <XCircle />
                        </button>
                      </>
                    )}
                  </span>
                </article>
              );
            })}
          </PaginatedItems>
        )}
      </section>
      {editingValue && (
        <CommissionValueModal
          row={editingValue}
          busy={busy}
          onClose={() => setEditingValue(null)}
          onSave={(cents) => saveClientValue(editingValue, cents)}
        />
      )}
      {manualOpen && (
        <ManualCommissionModal
          scope={scope}
          competence={(
            dateRangeBounds(competence).from ||
            dateRangeBounds(competence).to ||
            currentMonth()
          ).slice(0, 7)}
          employees={employees}
          customers={customers}
          busy={busy}
          operate={operate}
          onClose={() => setManualOpen(false)}
        />
      )}
      {selectedCustomer && (
        <CommissionCustomerSummary
          row={selectedCustomer}
          items={allItems}
          customers={customers}
          onClose={() => setSelectedCustomer(null)}
        />
      )}
      {decision && (
        <DecisionModal
          row={decision.row}
          decision={decision.decision}
          busy={busy}
          onClose={() => setDecision(null)}
          onSubmit={(reason, base) =>
            decide(decision.row, decision.decision, reason, base)
          }
        />
      )}
    </section>
  );
}

function CommissionCustomerSummary({
  row,
  items,
  customers,
  onClose,
}: {
  row: Row;
  items: WorkItem[];
  customers: Customer[];
  onClose: () => void;
}) {
  const source = items.find((item) => item.id === row.sourceId);
  const customer = customers.find(
    (item) =>
      item.id === source?.customer_id ||
      normalize(item.trade_name) === normalize(row.customerName) ||
      normalize(item.legal_name) === normalize(row.customerName),
  );
  const journeys = items
    .filter(
      (item) =>
        (item.module === "cs" || item.module === "lia") &&
        (item.id === row.sourceId ||
          Boolean(
            source?.customer_id && item.customer_id === source.customer_id,
          ) ||
          normalize(item.customer_name) === normalize(row.customerName)),
    )
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  const journey =
    safe<Record<string, unknown>>(
      journeys[0]?.description || source?.description || "{}",
    ) || {};
  const status = row.recordDetail?.decision || "pending";
  const general = [
    ["Razão social", customer?.legal_name || row.customerName],
    ["Produto / serviço", row.product],
    ["Setor", row.sector || scopeLabel(row.scope)],
    ["Competência", monthLabel(row.competence)],
  ];
  const milestones =
    row.scope === "lia"
      ? Object.entries(
          row.liaStages ||
            liaCommissionStages(
              journey,
              source?.status || row.sourceStatus || "",
            ),
        ).map(([key, value]) => [
          (
            {
              configuration: "Configuração Inicial",
              tests: "Testes do Cliente",
              release: "Liberação",
              current: "Status atual",
            } as Record<string, string>
          )[key],
          value,
        ])
      : [
          [
            "Kick off",
            journey.firstMeetingCompletedAt || journey.firstMeetingAt,
          ],
          ["Treinamento", journey.trainingCompletedAt || journey.trainingAt],
          [
            "Alinhamento único",
            journey.singleAlignmentCompletedAt || journey.singleAlignmentAt,
          ],
        ];
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
    >
      <section
        className="modal commission-customer-summary customer-summary-v2"
        role="dialog"
        aria-modal="true"
        aria-labelledby="commission-customer-title"
      >
        <header className="customer-summary-hero">
          <span className="customer-summary-mark">
            <Building2 size={27} />
          </span>
          <div>
            <span className="eyebrow">RESUMO DO CLIENTE</span>
            <h2 id="commission-customer-title">
              {customer?.trade_name || row.customerName}
            </h2>
            <p>
              {customer?.status || row.customerStatus || "Cliente"}
              <span>·</span>
              {row.sourceStatus || "Em acompanhamento"}
            </p>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Fechar">
            <X />
          </button>
        </header>
        <div className="customer-summary-body">
          <div className="customer-summary-metrics">
            <article>
              <small>
                <ChartNoAxesCombined size={15} />
                Score de utilização
              </small>
              <strong>{row.score === null ? "—" : row.score + "%"}</strong>
              <span>{row.usageStatus || "Utilização do cliente"}</span>
            </article>
            <article>
              <small>Valor base do cliente</small>
              <strong>{money(row.saleValueCents)}</strong>
              <span>
                {row.saleValueCents
                  ? "Base do lançamento"
                  : "Informe a base ao aprovar"}
              </span>
            </article>
            <article className="accent">
              <small>
                Comissão {status === "approved" ? "aprovada" : "prevista"}
              </small>
              <strong>
                {money(
                  status === "rejected"
                    ? 0
                    : status === "approved"
                      ? row.recordDetail?.commissionCents || 0
                      : row.proposedCents,
                )}
              </strong>
              <b className={"commission-status " + status}>
                {status === "approved"
                  ? "Aprovada"
                  : status === "rejected"
                    ? "Reprovada"
                    : "Aguardando análise"}
              </b>
            </article>
          </div>
          <div className="customer-summary-columns">
            <section className="customer-summary-card">
              <h3>Informações do cliente</h3>
              <dl>
                {general.map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="customer-summary-contact">
                <span>
                  <Mail size={14} />
                  {customer?.email || "E-mail não informado"}
                </span>
                <span>
                  <PhoneLink
                    phone={customer?.phone || "Telefone não informado"}
                  />
                </span>
                <span>
                  <MapPin size={14} />
                  {[customer?.city, customer?.state]
                    .filter(Boolean)
                    .join(" / ") || "Localidade não informada"}
                </span>
              </div>
            </section>
            <section className="customer-summary-card">
              <h3>
                <CalendarCheck2 size={16} />
                Etapas de acompanhamento
              </h3>
              <div className="customer-summary-timeline">
                {milestones.map(([label, value]) => (
                  <article
                    key={String(label)}
                    className={
                      value &&
                      !["Pendente", "Em andamento"].includes(String(value))
                        ? "completed"
                        : ""
                    }
                  >
                    <i />
                    <span>
                      <strong>{String(label)}</strong>
                      <small>
                        {value
                          ? stageValue(String(value))
                          : "Ainda não informado"}
                      </small>
                    </span>
                    {Boolean(value) &&
                      !["Pendente", "Em andamento"].includes(String(value)) && (
                        <BadgeCheck size={16} />
                      )}
                  </article>
                ))}
              </div>
              <div className="customer-summary-owner">
                {avatar(row.employeeName, row.employeePhoto)}
                <span>
                  <small>Responsável</small>
                  <strong>{row.employeeName}</strong>
                </span>
              </div>
            </section>
          </div>
          <section className="customer-summary-calculation">
            <span>
              <CircleDollarSign size={20} />
            </span>
            <div>
              <small>REGRA E MEMÓRIA DE CÁLCULO</small>
              <p>{row.ruleLabel}</p>
              {!row.saleValueCents && !row.manual && (
                <small className="warning">
                  Valor base não informado. Revise o valor do cliente na
                  aprovação.
                </small>
              )}
            </div>
          </section>
          {row.recordDetail?.reason && (
            <section className="customer-summary-reason">
              <strong>
                Motivo da {status === "rejected" ? "reprovação" : "aprovação"}
              </strong>
              <p>{row.recordDetail.reason}</p>
              <small>
                {row.recordDetail.decidedBy} ·{" "}
                {date(row.recordDetail.decidedAt)}
              </small>
            </section>
          )}
        </div>
        <footer className="customer-summary-footer">
          <span>Dados do cadastro e do acompanhamento do cliente</span>
          <button className="secondary-button" onClick={onClose}>
            Fechar resumo
          </button>
        </footer>
      </section>
    </div>
  );
}

function DecisionModal({
  row,
  decision,
  busy,
  onClose,
  onSubmit,
}: {
  row: Row;
  decision: "approved" | "rejected";
  busy: boolean;
  onClose: () => void;
  onSubmit: (reason: string, base: number) => Promise<void>;
}) {
  const [reason, setReason] = useState("");
  const [base, setBase] = useState((row.saleValueCents / 100).toFixed(2));
  const baseCents = Math.round(Number(base) * 100);
  const calculation = row.appliedRule
    ? calculateCommission(
        row.appliedRule,
        baseCents,
        row.score,
        row.monthlySalesCents,
        row.commissionOffsetCents,
      )
    : null;
  const requiresBase =
    decision === "approved" &&
    !row.manual &&
    row.appliedRule?.type === "percentage" &&
    calculateCommission(
      row.appliedRule,
      10000,
      row.score,
      row.monthlySalesCents,
      row.commissionOffsetCents,
    )?.cents !== 0;
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
    >
      <section className="modal commission-decision-modal">
        <header className="modal-head">
          <div>
            <span className="eyebrow">DECISÃO DE COMISSÃO</span>
            <h2>
              {decision === "approved"
                ? "Aprovar lançamento"
                : "Reprovar lançamento"}
            </h2>
            <p>
              {row.customerName} · {row.employeeName}
            </p>
          </div>
          <button className="icon-button" onClick={onClose}>
            <X />
          </button>
        </header>
        <div className="commission-decision-preview">
          <span>
            <small>Produto</small>
            <strong>{row.product}</strong>
          </span>
          <span>
            <small>Score</small>
            <strong>{row.score === null ? "—" : row.score + "%"}</strong>
          </span>
          <span>
            <small>Comissão</small>
            <strong>
              {money(
                decision === "approved"
                  ? row.manual
                    ? row.proposedCents
                    : (calculation?.cents ?? row.proposedCents)
                  : 0,
              )}
            </strong>
          </span>
        </div>
        <label>
          Valor base do cliente (R$)
          <input
            type="number"
            min={requiresBase ? "0.01" : "0"}
            step="0.01"
            value={base}
            disabled={
              Boolean(row.manual) || (row.scope === "commercial" && !row.manual)
            }
            onChange={(event) => setBase(event.target.value)}
          />
          <small>{calculation?.label || row.ruleLabel}</small>
          {requiresBase && baseCents <= 0 && (
            <small className="warning">
              Informe o valor do cliente para calcular a comissão.
            </small>
          )}
        </label>
        {row.scope === "lia" && row.liaStages && (
          <p>
            Configuração Inicial: {stageValue(row.liaStages.configuration)} ·
            Testes do Cliente: {stageValue(row.liaStages.tests)} · Liberação:{" "}
            {stageValue(row.liaStages.release)} · Status:{" "}
            {row.liaStages.current}
          </p>
        )}
        <label>
          Motivo da decisão *
          <textarea
            rows={4}
            maxLength={4000}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Registre os critérios usados nesta decisão."
          />
        </label>
        <footer className="form-actions">
          <button className="secondary-button" onClick={onClose}>
            Cancelar
          </button>
          <button
            className={
              decision === "approved" ? "primary-button" : "danger-button"
            }
            disabled={
              busy ||
              reason.trim().length < 3 ||
              !Number.isFinite(baseCents) ||
              baseCents < 0 ||
              (requiresBase && baseCents <= 0)
            }
            onClick={() => void onSubmit(reason.trim(), baseCents)}
          >
            {decision === "approved" ? <BadgeCheck /> : <XCircle />}
            {decision === "approved"
              ? "Confirmar aprovação"
              : "Confirmar reprovação"}
          </button>
        </footer>
      </section>
    </div>
  );
}
