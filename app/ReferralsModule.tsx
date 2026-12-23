"use client";
import { commentTime } from "@/lib/comment-time";
import DateRangeFilter from "@/app/DateRangeFilter";
import { inDateRange, dateKey, dateRangeLabel } from "@/lib/date-range";

import PaginatedItems from "@/app/PaginatedItems";

import { BaseAccessButton } from "@/app/BaseAccess";
import PhoneLink, { PhoneInput } from "@/app/PhoneLink";
import CommentInput, { CommentContent } from "@/app/CommentInput";
import RecordOptionsMenu from "@/app/RecordOptionsMenu";
import { cardShareUrl } from "@/app/CardLinkEnhancer";
import { openAgendaComposer, openReminderComposer } from "@/app/ReminderAction";

import ReferralCommissionRules from "@/app/ReferralCommissionRules";
import SearchablePeopleSelect from "@/app/SearchablePeopleSelect";

import { CommissionConfirmationControl } from "@/app/CommissionConfirmations";
import { useReminderFilter } from "@/app/ReminderFilters";

import {
  BadgeCheck,
  BellRing,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  CircleDollarSign,
  Clipboard,
  FileDown,
  History,
  MessageSquareText,
  Pencil,
  Plus,
  Save,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  UserRound,
  X,
  XCircle,
} from "lucide-react";
import { FormEvent, useMemo, useState } from "react";

type OperationResult = { id?: string } | false;
export type ReferralWorkItem = {
  id: string;
  module: string;
  record_type: string;
  title: string;
  customer_name: string;
  owner: string;
  team: string;
  status: string;
  amount_cents: number;
  description: string;
  version: number;
  created_at: string;
  updated_at: string;
  created_by?: string;
};
export type ReferralCatalog = {
  id: string;
  catalog: string;
  name: string;
  description: string;
  active: boolean;
};
type Employee = {
  id: string;
  displayName: string;
  departmentName: string;
  departmentNames?: string[];
  photoDataUrl?: string;
  active: boolean;
};
type Department = { id: string; name: string; active: boolean };
type Comment = { id: string; text: string; at: string; by: string };
export type ReferralDetail = {
  kind: "referral";
  clientId: string;
  date: string;
  dentistName: string;
  phone: string;
  moduleName: string;
  phase: "tracking" | "conference" | "approved" | "rejected";
  forwarded: boolean;
  hired: boolean;
  configured: boolean;
  valueCents: number;
  usageStatus: string;
  decisionReason: string;
  reviewer: string;
  decisionAt: string;
  senderName: string;
  senderDepartment: string;
  commissionCents: number;
  commissionLabel: string;
  comments: Comment[];
};
type Rule = {
  type: "percentage" | "fixed";
  department?: string;
  collaboratorId?: string;
  collaboratorName?: string;
  moduleName: string;
  percentage: number;
  fixedCents: number;
};

const today = () => new Date().toLocaleDateString("en-CA");
const currencyFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});
const money = (cents: number) => currencyFormatter.format(cents / 100);
const referralDateFormatter = new Intl.DateTimeFormat("pt-BR");
const date = (value: string) =>
  value
    ? referralDateFormatter.format(new Date(`${value.slice(0, 10)}T12:00:00`))
    : "—";
const uid = () => crypto.randomUUID();
export function parseReferral(raw: string): ReferralDetail | null {
  try {
    const value = JSON.parse(raw) as Partial<ReferralDetail>;
    if (value.kind !== "referral") return null;
    return {
      kind: "referral",
      clientId: value.clientId ?? "",
      date: value.date ?? today(),
      dentistName: value.dentistName ?? "",
      phone: value.phone ?? "",
      moduleName: value.moduleName ?? "",
      phase: value.phase ?? "tracking",
      forwarded: Boolean(value.forwarded),
      hired: Boolean(value.hired),
      configured: Boolean(value.configured),
      valueCents: Number(value.valueCents ?? 0),
      usageStatus: value.usageStatus ?? "",
      decisionReason: value.decisionReason ?? "",
      reviewer: value.reviewer ?? "",
      decisionAt: value.decisionAt ?? "",
      senderName: value.senderName ?? "",
      senderDepartment: value.senderDepartment ?? "",
      commissionCents: Number(value.commissionCents ?? 0),
      commissionLabel: value.commissionLabel ?? "",
      comments: Array.isArray(value.comments) ? value.comments : [],
    };
  } catch {
    return null;
  }
}
function parseRule(raw: string): Rule | null {
  try {
    const value = JSON.parse(raw) as Rule;
    return value && ["percentage", "fixed"].includes(value.type) ? value : null;
  } catch {
    return null;
  }
}
function calculateCommission(
  detail: ReferralDetail,
  catalogs: ReferralCatalog[],
) {
  const rules = catalogs
    .filter((entry) => entry.active && entry.catalog === "referralCommission")
    .map((entry) => ({ entry, rule: parseRule(entry.description) }))
    .filter((entry): entry is { entry: ReferralCatalog; rule: Rule } =>
      Boolean(entry.rule),
    );
  const found = rules.find(
    ({ rule }) =>
      (rule.collaboratorName
        ? rule.collaboratorName === detail.senderName
        : !rule.department || rule.department === detail.senderDepartment) &&
      (!rule.moduleName || rule.moduleName === detail.moduleName),
  )?.rule;
  if (!found)
    return { commissionCents: 0, commissionLabel: "Sem regra configurada" };
  return found.type === "percentage"
    ? {
        commissionCents: Math.round(
          (detail.valueCents * found.percentage) / 100,
        ),
        commissionLabel: `${found.percentage}% sobre ${money(detail.valueCents)}`,
      }
    : {
        commissionCents: found.fixedCents,
        commissionLabel: `Valor fixo por ${detail.moduleName}`,
      };
}
function avatar(name: string, photo?: string, className = "referral-avatar") {
  return (
    <span
      className={`${className} ${photo ? "has-photo" : ""}`}
      style={photo ? { backgroundImage: `url("${photo}")` } : undefined}
    >
      {!photo &&
        name
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((part) => part[0])
          .join("")}
    </span>
  );
}

export default function ReferralsModule({
  items,
  catalogs,
  employees,
  currentUser,
  busy,
  canEdit,
  canManage,
  operate,
}: {
  items: ReferralWorkItem[];
  catalogs: ReferralCatalog[];
  employees: Employee[];
  currentUser: {
    email: string;
    displayName: string;
    department: string;
    isCoordinator: boolean;
    role: string;
  };
  busy: boolean;
  canEdit: boolean;
  canManage: boolean;
  operate: (
    payload: Record<string, unknown>,
    success: string,
  ) => Promise<OperationResult>;
}) {
  const [settings, setSettings] = useState(false);
  const [tab, setTab] = useState<ReferralDetail["phase"] | "decisions">(
    "tracking",
  );
  const [query, setQuery] = useState("");
  const [owner, setOwner] = useState("all");
  const [month, setMonth] = useState(today().slice(0, 7));
  const [selected, setSelected] = useState<ReferralWorkItem | null>(null);
  const [editing, setEditing] = useState<ReferralWorkItem | null>(null);
  const records = useMemo(
    () =>
      items
        .filter(
          (item) =>
            item.module === "referrals" &&
            (canManage ||
              (item.created_by
                ? item.created_by.toLowerCase() ===
                  currentUser.email.toLowerCase()
                : item.owner === currentUser.displayName)),
        )
        .map((item) => ({ item, detail: parseReferral(item.description) }))
        .filter(
          (
            entry,
          ): entry is { item: ReferralWorkItem; detail: ReferralDetail } =>
            Boolean(entry.detail),
        ),
    [items, canManage, currentUser.email, currentUser.displayName],
  );
  const employeePhotos = useMemo(() => {
    const photos = new Map<string, string | undefined>();
    for (const employee of employees)
      if (!photos.has(employee.displayName))
        photos.set(employee.displayName, employee.photoDataUrl);
    return photos;
  }, [employees]);
  const counts = Object.fromEntries(
    (["tracking", "conference", "approved", "rejected"] as const).map(
      (phase) => [
        phase,
        records.filter((entry) => entry.detail.phase === phase).length,
      ],
    ),
  ) as Record<ReferralDetail["phase"], number>;
  const reminderFilter = useReminderFilter("referrals");
  const visible = records.filter(
    ({ item, detail }) =>
      reminderFilter.matches({
        entityId: item.id,
        clientId: detail.clientId,
        title: detail.dentistName,
      }) &&
      (tab === "decisions"
        ? ["approved", "rejected"].includes(detail.phase)
        : detail.phase === tab) &&
      (!query.trim() ||
        `${detail.clientId} ${detail.dentistName} ${detail.phone} ${detail.moduleName} ${item.owner}`
          .toLowerCase()
          .includes(query.toLowerCase())) &&
      (owner === "all" || item.owner === owner) &&
      inDateRange(
        ["approved", "rejected"].includes(detail.phase)
          ? detail.decisionAt || detail.date
          : detail.date,
        month,
      ),
  );
  const update = async (
    item: ReferralWorkItem,
    detail: ReferralDetail,
    message: string,
    requireConfirmation = false,
    lightResponse = false,
  ) => {
    const result = await operate(
      {
        action: "updateWorkItem",
        ...(requireConfirmation ? { requireConfirmation: true } : {}),
        ...(lightResponse ? { lightResponse: true } : {}),
        id: item.id,
        title: detail.dentistName,
        customerName: detail.dentistName,
        owner: item.owner,
        amountCents: detail.commissionCents,
        version: item.version,
        description: JSON.stringify(detail),
      },
      message,
    );
    if (result)
      setSelected((current) =>
        current?.id === item.id
          ? {
              ...current,
              title: detail.dentistName,
              customer_name: detail.dentistName,
              description: JSON.stringify(detail),
              amount_cents: detail.commissionCents,
              version: current.version + 1,
            }
          : current,
      );
    return result;
  };
  const report = () => {
    const rows = visible;
    const popup = window.open("", "_blank", "noopener,noreferrer");
    if (!popup) return;
    popup.document.write(
      `<!doctype html><html><head><title>Relatório de indicações</title><style>body{font:12px Arial;padding:28px;color:#172033}h1{margin:0}p{color:#5c6778}table{width:100%;border-collapse:collapse;margin-top:22px}th,td{padding:9px;border:1px solid #d9e0e8;text-align:left}th{background:#edf4ff}.ok{color:#087c4a}.no{color:#b4233b}</style></head><body><h1>Dontus · Indicações</h1><p>Competência ${month || "Todas"} · ${rows.length} registro(s)</p><table><thead><tr><th>ID</th><th>Profissional</th><th>Módulo</th><th>Resultado</th><th>Valor</th><th>Comissão</th><th>Responsáveis</th><th>Motivo</th></tr></thead><tbody>${rows.map(({ item, detail }) => `<tr><td>${detail.clientId}</td><td>${detail.dentistName}</td><td>${detail.moduleName}</td><td class="${detail.phase === "approved" ? "ok" : "no"}">${detail.phase === "approved" ? "Aprovado" : "Reprovado"}</td><td>${money(detail.valueCents)}</td><td>${money(detail.commissionCents)}</td><td>${item.owner} / ${detail.reviewer}</td><td>${detail.decisionReason}</td></tr>`).join("")}</tbody></table><script>window.print()<\/script></body></html>`,
    );
    popup.document.close();
  };
  if (settings && canManage)
    return (
      <section className="referrals-module">
        <button className="secondary-button" onClick={() => setSettings(false)}>
          ← Voltar às indicações
        </button>
        <ReferralSettingsPage
          catalogs={catalogs}
          employees={employees}
          busy={busy}
          operate={operate}
        />
      </section>
    );
  return (
    <section className="referrals-module">
      <header className="module-page-header">
        <div className="module-page-title">
          <span className="module-page-title-icon">
            <UserPlus size={21} />
          </span>
          <span className="module-page-copy">
            <span className="eyebrow">OPERAÇÃO · INDICAÇÕES</span>
            <h1>Indicações</h1>
            <p>
              Acompanhamento, conferência e cálculo auditável das comissões.
            </p>
          </span>
        </div>
        <div className="module-page-actions">
          {canManage && (
            <button
              className="icon-button"
              onClick={() => setSettings(true)}
              title="Abrir cadastros de Indicações"
            >
              <Settings size={18} />
            </button>
          )}
          {["approved", "rejected", "decisions"].includes(tab) && (
            <button className="secondary-button" onClick={report}>
              <FileDown size={16} /> Gerar PDF
            </button>
          )}
        </div>
      </header>
      <section className="referral-metrics">
        <article>
          <UserCheck />
          <span>
            <small>Em acompanhamento</small>
            <strong>{counts.tracking}</strong>
          </span>
        </article>
        <article>
          <ShieldCheck />
          <span>
            <small>Em conferência</small>
            <strong>{counts.conference}</strong>
          </span>
        </article>
        <article>
          <CheckCircle2 />
          <span>
            <small>Aprovadas</small>
            <strong>{counts.approved}</strong>
          </span>
        </article>
        <article>
          <CircleDollarSign />
          <span>
            <small>Comissões aprovadas</small>
            <strong>
              {money(
                records
                  .filter((entry) => entry.detail.phase === "approved")
                  .reduce(
                    (sum, entry) => sum + entry.detail.commissionCents,
                    0,
                  ),
              )}
            </strong>
          </span>
        </article>
      </section>
      <div className="review-workspace-panel">
        <div className="review-workspace-navigation">
          <nav className="referral-tabs" aria-label="Etapas das indicações">
            {(
              [
                ["tracking", "Acompanhamento"],
                ["conference", "Conferência"],
                ["rejected", "Reprovados"],
                ["approved", "Aprovados"],
                ["decisions", "Todas as decisões"],
              ] as const
            ).map(([id, label]) => (
              <button
                type="button"
                aria-pressed={tab === id}
                className={tab === id ? "active" : ""}
                onClick={() => setTab(id)}
                key={id}
              >
                {label}
                <b>
                  {id === "decisions"
                    ? counts.approved + counts.rejected
                    : counts[id]}
                </b>
              </button>
            ))}
          </nav>
          <span className="review-result-count">
            {visible.length} registros
          </span>
        </div>
        <section
          className="review-filter-panel"
          aria-label="Filtros de indicações"
        >
          <div className="review-filter-grid">
            <label className="review-search-field">
              <span>Pesquisar</span>
              <span className="review-search-control">
                <Search size={17} aria-hidden="true" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="ID, profissional, módulo ou responsável"
                />
              </span>
            </label>
            <label>
              <span>Responsável</span>
              <select
                value={owner}
                onChange={(event) => setOwner(event.target.value)}
              >
                <option value="all">Todos os responsáveis</option>
                {[
                  ...new Set(
                    records.map((entry) => entry.item.owner).filter(Boolean),
                  ),
                ].map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
            {reminderFilter.control}
          </div>
          <div className="review-filter-period">
            <DateRangeFilter
              showClear={false}
              value={month}
              onChange={setMonth}
              label="Datas das indicações"
            />
            <button
              type="button"
              className="secondary-button operation-filter-clear"
              aria-label="Limpar todos os filtros"
              onClick={() => {
                setQuery("");
                setOwner("all");
                setMonth(dateKey(new Date()).slice(0, 7));
                reminderFilter.setMode("all");
              }}
            >
              Limpar
            </button>
          </div>
        </section>
      </div>
      {["approved", "rejected", "decisions"].includes(tab) &&
        [
          ...new Set(
            visible.map(({ detail }) =>
              dateKey(detail.decisionAt || detail.date).slice(0, 7),
            ),
          ),
        ]
          .filter(Boolean)
          .sort()
          .map((confirmationMonth) => (
            <CommissionConfirmationControl
              key={confirmationMonth}
              periodLabel={dateRangeLabel(month)}
              module="referrals"
              scope="referrals"
              competence={confirmationMonth}
              entries={visible
                .filter(
                  ({ detail }) =>
                    dateKey(detail.decisionAt || detail.date).slice(0, 7) ===
                    confirmationMonth,
                )
                .map(({ item }) => ({
                  id: item.id,
                  version: item.version,
                }))}
              complete={
                visible.length > 0 &&
                visible.every(({ detail }) =>
                  ["approved", "rejected"].includes(detail.phase),
                )
              }
              canGenerate={canManage}
              employee={owner}
              filters={{
                Período: dateRangeLabel(month),
                Competência: confirmationMonth,
                Responsável: owner === "all" ? "Todos" : owner,
                Busca: query || "Sem busca",
                Decisão:
                  tab === "decisions"
                    ? "Todas"
                    : tab === "approved"
                      ? "Aprovadas"
                      : "Reprovadas",
                Lembretes: {
                  all: "Todos",
                  today: "Para hoje",
                  scheduled: "Com agendamento",
                  none: "Sem agendamento",
                }[reminderFilter.mode],
              }}
            />
          ))}

      <div className="referral-grid">
        {
          <PaginatedItems mode="kanban" label="indicações">
            {visible.map(({ item, detail }) => (
              <ReferralCard
                key={item.id}
                item={item}
                detail={detail}
                photo={employeePhotos.get(item.owner)}
                canEdit={canEdit}
                canManage={canManage}
                onOpen={setSelected}
                onEdit={setEditing}
                operate={operate}
              />
            ))}
          </PaginatedItems>
        }
      </div>
      {visible.length === 0 && (
        <div className="referral-empty">
          <UserPlus />
          <h2>Nenhuma indicação nesta etapa</h2>
          <p>
            Novas indicações enviadas pelo Portal Dontus aparecerão
            automaticamente aqui.
          </p>
        </div>
      )}
      {editing &&
        canEdit &&
        (canManage ||
          parseReferral(editing.description)?.phase === "tracking") && (
          <ReferralEditModal
            detail={parseReferral(editing.description)!}
            catalogs={catalogs}
            busy={busy}
            onClose={() => setEditing(null)}
            onSave={async (detail) => {
              const next = {
                ...detail,
                ...calculateCommission(detail, catalogs),
              };
              const result = await update(
                editing,
                next,
                "Indicação atualizada.",
                true,
              );
              if (result) setEditing(null);
            }}
          />
        )}
      {selected && (
        <ReferralDrawer
          item={selected}
          detail={parseReferral(selected.description)!}
          catalogs={catalogs}
          employees={employees}
          currentUser={currentUser}
          busy={busy}
          canEdit={canEdit}
          canApprove={canManage}
          onClose={() => setSelected(null)}
          onSave={(detail, message, light) =>
            update(selected, detail, message, false, light)
          }
        />
      )}
    </section>
  );
}

function ReferralEditModal({
  detail,
  catalogs,
  busy,
  onClose,
  onSave,
}: {
  detail: ReferralDetail;
  catalogs: ReferralCatalog[];
  busy: boolean;
  onClose: () => void;
  onSave: (detail: ReferralDetail) => Promise<void>;
}) {
  const modules = catalogs.filter(
    (entry) => entry.catalog === "referralModule" && entry.active,
  );
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void onSave({
      ...detail,
      clientId: String(form.get("clientId") || "").trim(),
      dentistName: String(form.get("dentistName") || "").trim(),
      phone: String(form.get("phone") || "").trim(),
      moduleName: String(form.get("moduleName") || detail.moduleName).trim(),
      date: String(form.get("date") || detail.date),
    });
  };
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
    >
      <section className="modal referral-edit-modal">
        <header className="modal-head">
          <div>
            <span className="eyebrow">INDICAÇÕES</span>
            <h2>Editar indicação</h2>
            <p>Atualize o cadastro sem alterar a decisão de conferência.</p>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Fechar">
            <X />
          </button>
        </header>
        <form className="form-grid" onSubmit={submit}>
          <label>
            ID *
            <input name="clientId" required defaultValue={detail.clientId} />
          </label>
          <label>
            Data
            <input name="date" type="date" defaultValue={detail.date} />
          </label>
          <label className="wide">
            Nome do dentista *
            <input
              name="dentistName"
              required
              defaultValue={detail.dentistName}
            />
          </label>
          <label>
            WhatsApp *
            <PhoneInput
              name="phone"
              required
              type="tel"
              defaultValue={detail.phone}
            />
          </label>
          <label>
            Módulo
            <select
              name="moduleName"
              defaultValue={detail.moduleName}
              disabled={
                detail.phase === "approved" || detail.phase === "rejected"
              }
            >
              <option>{detail.moduleName}</option>
              {modules
                .filter((entry) => entry.name !== detail.moduleName)
                .map((entry) => (
                  <option key={entry.id}>{entry.name}</option>
                ))}
            </select>
          </label>
          <div className="form-actions wide">
            <button
              type="button"
              className="secondary-button"
              onClick={onClose}
            >
              Cancelar
            </button>
            <button className="primary-button" disabled={busy}>
              <Save size={15} />
              Salvar alterações
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function ReferralDrawer({
  item,
  detail,
  catalogs,
  employees,
  currentUser,
  busy,
  canEdit,
  canApprove,
  onClose,
  onSave,
}: {
  item: ReferralWorkItem;
  detail: ReferralDetail;
  catalogs: ReferralCatalog[];
  employees: Employee[];
  currentUser: { displayName: string };
  busy: boolean;
  canEdit: boolean;
  canApprove: boolean;
  onClose: () => void;
  onSave: (
    detail: ReferralDetail,
    message: string,
    light?: boolean,
  ) => Promise<OperationResult>;
}) {
  const [draft, setDraft] = useState(detail);
  const [comment, setComment] = useState("");
  const [reason, setReason] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [commentLimit, setCommentLimit] = useState(5);
  const usage = catalogs.filter(
    (entry) => entry.active && entry.catalog === "referralUsageStatus",
  );
  const owner = employees.find(
    (employee) => employee.displayName === item.owner,
  );
  const patch = (value: Partial<ReferralDetail>) =>
    setDraft((current) => ({ ...current, ...value }));
  const save = async (message = "Indicação atualizada.") => {
    const commission = calculateCommission(draft, catalogs);
    const next = { ...draft, ...commission };
    const result = await onSave(next, message);
    if (result) setDraft(next);
    return result;
  };
  const addComment = async () => {
    if (!comment.trim()) return;
    const next = {
      ...draft,
      comments: [
        ...draft.comments,
        {
          id: uid(),
          text: comment,
          at: new Date().toISOString(),
          by: currentUser.displayName,
        },
      ],
    };
    const result = await onSave(next, "", true);
    if (result) {
      setDraft(next);
      setComment("");
    }
  };
  const historyEvents = [
    ...(["approved", "rejected"].includes(draft.phase) && draft.decisionAt
      ? [
          {
            id: "decision",
            summary:
              draft.phase === "approved"
                ? "Comissão aprovada"
                : "Comissão reprovada",
            actor: draft.reviewer,
            at: draft.decisionAt,
            note: draft.decisionReason,
          },
        ]
      : []),
    ...(draft.phase === "conference"
      ? [
          {
            id: "conference",
            summary: "Enviada para conferência",
            actor: item.owner,
            at: draft.date,
            note: "",
          },
        ]
      : []),
    {
      id: "created",
      summary: "Indicação recebida",
      actor: "Portal Dontus",
      at: draft.date,
      note: "",
    },
  ];
  const decide = async (phase: "approved" | "rejected") => {
    if (!reason.trim()) return;
    const next = {
      ...draft,
      phase,
      decisionReason: reason.trim(),
      reviewer: currentUser.displayName,
      decisionAt: new Date().toISOString(),
      ...calculateCommission(draft, catalogs),
    };
    if (phase === "rejected") next.commissionCents = 0;
    const result = await onSave(
      next,
      `Indicação ${phase === "approved" ? "aprovada" : "reprovada"}.`,
    );
    if (result) setDraft(next);
  };
  const phaseLabel =
    {
      tracking: "Acompanhamento",
      conference: "Em conferência",
      approved: "Aprovada",
      rejected: "Reprovada",
    }[draft.phase] ?? draft.phase;
  return (
    <div
      className="task-overlay task-side-overlay task-detail-overlay task-reference-overlay task-detail-workspace task-modern-reference"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
    >
      <div
        className="task-modal wide task-side-panel referral-task-panel"
        role="dialog"
        aria-modal="true"
        aria-label={draft.dentistName}
        data-detail-enhancement="disabled"
        data-reminder-enhanced="true"
      >
        <header className="task-ideal-header" data-layout-owned="task">
          <div className="task-ideal-title">
            <span className="task-reference-title-icon">
              <UserPlus size={24} />
            </span>
            <div>
              <span className="eyebrow">DETALHES DA INDICAÇÃO</span>
              <h2 title={draft.dentistName}>{draft.dentistName}</h2>
              <div className="task-header-meta-line">
                <span className="task-title-accessories">
                  <span className="task-current-status">
                    <i />
                    {phaseLabel}
                  </span>
                </span>
                <p className="task-detail-subtitle">
                  ID {draft.clientId} · {draft.moduleName} · recebida em{" "}
                  {date(draft.date)}
                </p>
              </div>
            </div>
          </div>
          <button
            type="button"
            className="copy-task-link card-copy-link"
            title="Copiar link da indicação"
            aria-label="Copiar link da indicação"
            onClick={async () => {
              await navigator.clipboard.writeText(
                cardShareUrl(item.module || "referrals", item.id),
              );
            }}
          >
            <Clipboard size={16} /> Copiar link
          </button>
          <button
            type="button"
            className="task-ideal-close"
            onClick={onClose}
            aria-label="Fechar"
          >
            <X size={21} />
          </button>
        </header>
        <div className="task-modal-body">
          <div className="task-detail-layout">
            <main className="task-detail-main-column">
              <div className="task-content-card">
                <dl
                  className="task-overview-strip"
                  aria-label="Resumo da indicação"
                >
                  <div>
                    <dt>
                      <UserRound size={18} /> ID do cliente
                    </dt>
                    <dd>{draft.clientId}</dd>
                  </div>
                  <div>
                    <dt>
                      <CalendarDays size={18} /> Data
                    </dt>
                    <dd>{date(draft.date)}</dd>
                  </div>
                  <div>
                    <dt>
                      <BadgeCheck size={18} /> Comissão calculada
                    </dt>
                    <dd>
                      {money(draft.commissionCents)} · {draft.commissionLabel}
                    </dd>
                  </div>
                </dl>
                {draft.phase === "tracking" && (
                  <section className="referral-editor">
                    <h3 className="referral-editor-title">
                      <UserCheck size={16} /> Acompanhamento da indicação
                    </h3>
                    <div className="referral-flags">
                      <label>
                        <input
                          type="checkbox"
                          checked={draft.forwarded}
                          disabled={!canEdit}
                          onChange={(event) =>
                            patch({ forwarded: event.target.checked })
                          }
                        />{" "}
                        Encaminhado com sucesso
                      </label>
                      <label>
                        <input
                          type="checkbox"
                          checked={draft.hired}
                          disabled={!canEdit}
                          onChange={(event) =>
                            patch({ hired: event.target.checked })
                          }
                        />{" "}
                        Cliente contratou
                      </label>
                      <label>
                        <input
                          type="checkbox"
                          checked={draft.configured}
                          disabled={!canEdit}
                          onChange={(event) =>
                            patch({ configured: event.target.checked })
                          }
                        />{" "}
                        Configurado
                      </label>
                    </div>
                    <div className="referral-fields">
                      <label>
                        Valor contratado (R$)
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={draft.valueCents / 100 || ""}
                          disabled={!canEdit}
                          onChange={(event) =>
                            patch({
                              valueCents: Math.round(
                                Number(event.target.value) * 100,
                              ),
                            })
                          }
                        />
                      </label>
                      <label>
                        Status de utilização
                        <select
                          value={draft.usageStatus}
                          disabled={!canEdit}
                          onChange={(event) =>
                            patch({ usageStatus: event.target.value })
                          }
                        >
                          <option value="">Selecionar</option>
                          {usage.map((entry) => (
                            <option key={entry.id}>{entry.name}</option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <div className="referral-flow-actions">
                      <button
                        className="secondary-button"
                        disabled={!canEdit || busy}
                        onClick={() => void save()}
                      >
                        <Save size={15} />
                        Salvar
                      </button>
                      <button
                        className="primary-button"
                        disabled={!canEdit || busy}
                        onClick={() =>
                          void onSave(
                            {
                              ...draft,
                              phase: "conference",
                              ...calculateCommission(draft, catalogs),
                            },
                            "Indicação enviada para conferência.",
                          )
                        }
                      >
                        <Send size={15} />
                        Enviar para conferência
                      </button>
                    </div>
                  </section>
                )}
                {draft.phase === "conference" && canApprove && (
                  <section className="referral-decision">
                    <h3>Conferência da comissão</h3>
                    <p>
                      Revise os dados alimentados e informe obrigatoriamente o
                      motivo da decisão.
                    </p>
                    <textarea
                      rows={4}
                      value={reason}
                      onChange={(event) => setReason(event.target.value)}
                      placeholder="Motivo da aprovação ou reprovação"
                    />
                    <div>
                      <button
                        className="secondary-button danger-action"
                        disabled={!reason.trim() || busy}
                        onClick={() => void decide("rejected")}
                      >
                        <XCircle size={15} />
                        Reprovar
                      </button>
                      <button
                        className="primary-button"
                        disabled={!reason.trim() || busy}
                        onClick={() => void decide("approved")}
                      >
                        <BadgeCheck size={15} />
                        Aprovar comissão
                      </button>
                    </div>
                  </section>
                )}
                {["approved", "rejected"].includes(draft.phase) && (
                  <section
                    className={`referral-decision-result ${draft.phase}`}
                  >
                    <h3>
                      {draft.phase === "approved"
                        ? "Comissão aprovada"
                        : "Comissão reprovada"}
                    </h3>
                    <p>{draft.decisionReason}</p>
                    <span>
                      {draft.reviewer} · {date(draft.decisionAt)}
                    </span>
                  </section>
                )}
              </div>
              <section className="task-conversation-card">
                <div
                  className="task-activity-tabs"
                  role="tablist"
                  aria-label="Atividade da indicação"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={!historyOpen}
                    tabIndex={historyOpen ? -1 : 0}
                    onClick={() => setHistoryOpen(false)}
                  >
                    <MessageSquareText size={18} /> Comentários{" "}
                    <span>{draft.comments.length}</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={historyOpen}
                    tabIndex={historyOpen ? 0 : -1}
                    onClick={() => setHistoryOpen(true)}
                  >
                    <History size={18} /> Histórico
                  </button>
                </div>
                <div
                  className="task-activity-panel"
                  role="tabpanel"
                  hidden={historyOpen}
                >
                  {draft.comments.length === 0 ? (
                    <div className="task-empty-message">
                      <MessageSquareText size={44} />
                      <strong>Nenhum comentário registrado.</strong>
                      <span>
                        Registre o primeiro comentário para iniciar o
                        acompanhamento.
                      </span>
                    </div>
                  ) : (
                    <div className="task-comments">
                      {draft.comments
                        .slice()
                        .reverse()
                        .slice(0, commentLimit)
                        .map((entry) => (
                          <article
                            className={`task-comment-entry${entry.by === currentUser.displayName ? " own" : ""}`}
                            data-reminder-entity-id={entry.id}
                            key={entry.id}
                          >
                            {avatar(
                              entry.by,
                              employees.find(
                                (employee) => employee.displayName === entry.by,
                              )?.photoDataUrl,
                              "task-assignee-avatar",
                            )}
                            <div>
                              <header className="task-comment-head">
                                <b>{entry.by}</b>
                                <time>{commentTime(entry.at)}</time>
                              </header>
                              <p>
                                <CommentContent text={entry.text} />
                              </p>
                            </div>
                          </article>
                        ))}
                      {draft.comments.length > commentLimit && (
                        <button
                          type="button"
                          className="task-older-messages"
                          onClick={() => setCommentLimit((value) => value + 10)}
                        >
                          <History size={15} /> Ver mensagens anteriores (
                          {draft.comments.length - commentLimit})
                        </button>
                      )}
                    </div>
                  )}
                  {!historyOpen && draft.phase === "tracking" && canEdit && (
                    <div data-comment-composer="true">
                      <CommentInput
                        disabled={busy}
                        data-comment-input="true"
                        value={comment}
                        onChange={(event) => setComment(event.target.value)}
                        placeholder="Escreva uma mensagem…"
                      />
                      <button
                        className="primary-button"
                        disabled={!comment.trim() || busy}
                        onClick={() => void addComment()}
                      >
                        Adicionar
                      </button>
                    </div>
                  )}
                </div>
                <section
                  className="task-history-card task-activity-panel"
                  role="tabpanel"
                  hidden={!historyOpen}
                >
                  <div className="task-history-content">
                    <div className="task-history">
                      {historyEvents.map((event) => (
                        <article key={event.id}>
                          <i />
                          <div>
                            <b>{event.summary}</b>
                            <small>
                              {event.actor} · {date(event.at)}
                            </small>
                            {event.note && <p>Justificativa: {event.note}</p>}
                          </div>
                        </article>
                      ))}
                    </div>
                  </div>
                </section>
              </section>
            </main>
            <aside className="task-detail-side-column">
              <section className="task-actions-panel">
                <header>
                  <h3>
                    <Settings size={19} /> Gestão da indicação
                  </h3>
                  <RecordOptionsMenu label="" name="Ações da indicação">
                    <BaseAccessButton
                      clientId={draft.clientId}
                      customerName={draft.dentistName}
                      title={draft.dentistName}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        openAgendaComposer({
                          module: "referrals",
                          entityId: item.id,
                          clientId: draft.clientId,
                          customerName: draft.dentistName,
                          title: draft.dentistName,
                        })
                      }
                    >
                      <CalendarDays size={15} /> Agendar
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        openReminderComposer({
                          module: "referrals",
                          entityId: item.id,
                          clientId: draft.clientId,
                          customerName: draft.dentistName,
                          title: draft.dentistName,
                        })
                      }
                    >
                      <BellRing size={15} /> Adicionar lembrete
                    </button>
                  </RecordOptionsMenu>
                </header>
                <div className="task-action-fields">
                  <label>
                    <span>Responsável pelo ajuste</span>
                    <input value={item.owner} readOnly />
                  </label>
                  <label>
                    <span>WhatsApp</span>
                    <PhoneLink phone={draft.phone} />
                  </label>
                </div>
              </section>
            </aside>
          </div>
        </div>
      </div>
    </div>
  );
}

function ReferralSettings({
  catalogs,
  departments,
  busy,
  operate,
  onClose,
}: {
  catalogs: ReferralCatalog[];
  departments: Department[];
  busy: boolean;
  operate: (
    payload: Record<string, unknown>,
    success: string,
  ) => Promise<OperationResult>;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<
    "referralModule" | "referralUsageStatus" | "referralCommission"
  >("referralModule");
  const [editing, setEditing] = useState<ReferralCatalog | null | undefined>(
    undefined,
  );
  const entries = catalogs.filter((entry) => entry.catalog === tab);
  const editingRule = editing ? parseRule(editing.description) : null;
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const isRule = tab === "referralCommission";
    const description = isRule
      ? JSON.stringify({
          type: String(form.get("type")) as Rule["type"],
          department: String(form.get("department")),
          moduleName: String(form.get("moduleName")),
          percentage: Number(form.get("percentage") || 0),
          fixedCents: Math.round(Number(form.get("fixed") || 0) * 100),
        } satisfies Rule)
      : String(form.get("description") || "");
    void operate(
      {
        action: "saveCustomerCatalog",
        id: editing?.id,
        catalog: tab,
        name: String(form.get("name")),
        catalogDescription: description,
        active: form.get("active") === "on",
      },
      "Configuração de indicações salva.",
    ).then((result) => result && setEditing(undefined));
  };
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
    >
      <section className="modal referral-settings-modal">
        <header className="modal-head">
          <div>
            <span className="eyebrow">CONFIGURAÇÕES</span>
            <h2>Indicações e comissões</h2>
            <p>Cadastre módulos, status de utilização e regras por setor.</p>
          </div>
          <button className="icon-button" onClick={onClose}>
            <X />
          </button>
        </header>
        <nav>
          {(
            [
              ["referralModule", "Módulos"],
              ["referralUsageStatus", "Status de utilização"],
              ["referralCommission", "Comissões"],
            ] as const
          ).map(([id, label]) => (
            <button
              type="button"
              aria-pressed={tab === id}
              className={tab === id ? "active" : ""}
              onClick={() => {
                setTab(id);
                setEditing(undefined);
              }}
              key={id}
            >
              {label}
            </button>
          ))}
        </nav>
        <div className="referral-settings-list">
          <header>
            <strong>{entries.length} cadastro(s)</strong>
            <button className="primary-button" onClick={() => setEditing(null)}>
              <Plus size={15} />
              Novo
            </button>
          </header>
          {
            <PaginatedItems label="indicações">
              {entries.map((entry) => {
                const rule = parseRule(entry.description);
                return (
                  <article data-reminder-entity-id={entry.id} key={entry.id}>
                    <span>
                      <strong>{entry.name}</strong>
                      <small>
                        {rule
                          ? `${rule.department || "Todos os setores"} · ${rule.moduleName || "Todos os módulos"} · ${rule.type === "percentage" ? `${rule.percentage}%` : money(rule.fixedCents)}`
                          : entry.description || "Sem descrição"}
                      </small>
                    </span>
                    <button
                      className="secondary-button"
                      onClick={() => setEditing(entry)}
                    >
                      Editar
                    </button>
                    <button
                      className="secondary-button danger-action"
                      onClick={() =>
                        void operate(
                          { action: "deleteCustomerCatalog", id: entry.id },
                          "Configuração removida.",
                        )
                      }
                    >
                      Excluir
                    </button>
                  </article>
                );
              })}
            </PaginatedItems>
          }
        </div>
        {editing !== undefined && (
          <form className="referral-settings-form" onSubmit={submit}>
            <label>
              Nome *<input name="name" required defaultValue={editing?.name} />
            </label>
            {tab === "referralCommission" ? (
              <>
                <label>
                  Setor
                  <select
                    name="department"
                    defaultValue={editingRule?.department || ""}
                  >
                    <option value="">Todos os setores</option>
                    {departments
                      .filter((entry) => entry.active)
                      .map((entry) => (
                        <option key={entry.id}>{entry.name}</option>
                      ))}
                  </select>
                </label>
                <label>
                  Módulo
                  <select
                    name="moduleName"
                    defaultValue={editingRule?.moduleName || ""}
                  >
                    <option value="">Todos os módulos</option>
                    {catalogs
                      .filter(
                        (entry) =>
                          entry.active && entry.catalog === "referralModule",
                      )
                      .map((entry) => (
                        <option key={entry.id}>{entry.name}</option>
                      ))}
                  </select>
                </label>
                <label>
                  Regra
                  <select
                    name="type"
                    defaultValue={editingRule?.type || "percentage"}
                  >
                    <option value="percentage">Percentual</option>
                    <option value="fixed">Valor fixo</option>
                  </select>
                </label>
                <label>
                  Percentual (%)
                  <input
                    name="percentage"
                    type="number"
                    min="0"
                    step="0.01"
                    defaultValue={editingRule?.percentage}
                  />
                </label>
                <label>
                  Valor fixo (R$)
                  <input
                    name="fixed"
                    type="number"
                    min="0"
                    step="0.01"
                    defaultValue={(editingRule?.fixedCents || 0) / 100}
                  />
                </label>
              </>
            ) : (
              <label className="wide">
                Descrição
                <textarea
                  name="description"
                  defaultValue={editing?.description}
                />
              </label>
            )}
            <label className="checkbox-label">
              <input
                name="active"
                type="checkbox"
                defaultChecked={editing?.active ?? true}
              />
              Ativo
            </label>
            <div className="form-actions wide">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setEditing(undefined)}
              >
                Cancelar
              </button>
              <button className="primary-button" disabled={busy}>
                <Save size={15} />
                Salvar
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}

export function ReferralSettingsPage({
  catalogs,
  employees,
  busy,
  operate,
}: {
  catalogs: ReferralCatalog[];
  employees: Employee[];
  busy: boolean;
  operate: (
    payload: Record<string, unknown>,
    success: string,
  ) => Promise<OperationResult>;
}) {
  const [tab, setTab] = useState<
    "referralModule" | "referralUsageStatus" | "referralCommission"
  >("referralModule");
  const [editing, setEditing] = useState<ReferralCatalog | null | undefined>(
    undefined,
  );
  const [collaboratorId, setCollaboratorId] = useState("");
  const entries = catalogs.filter((entry) => entry.catalog === tab);
  const modules = catalogs.filter(
    (entry) => entry.active && entry.catalog === "referralModule",
  );
  const collaborators = employees.filter((entry) => entry.active);
  const collaborator = collaborators.find(
    (entry) => entry.id === collaboratorId,
  );
  const saveCatalog = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void operate(
      {
        action: "saveCustomerCatalog",
        id: editing?.id,
        catalog: tab,
        name: String(form.get("name")),
        catalogDescription: String(form.get("description") || ""),
        active: form.get("active") === "on",
      },
      "Cadastro de Indicações salvo.",
    ).then((result) => result && setEditing(undefined));
  };
  return (
    <section className="referral-settings-page">
      <header className="module-page-header">
        <div className="module-page-title">
          <span className="module-page-title-icon">
            <Settings size={20} />
          </span>
          <span className="module-page-copy">
            <span className="eyebrow">CADASTROS · INDICAÇÕES</span>
            <h1>Configurações de Indicações</h1>
            <p>
              Módulos, status de utilização e comissão individual por
              colaborador.
            </p>
          </span>
        </div>
      </header>
      <nav className="referral-settings-tabs">
        {(
          [
            ["referralModule", "Módulos"],
            ["referralUsageStatus", "Status de utilização"],
            ["referralCommission", "Comissões por colaborador"],
          ] as const
        ).map(([id, label]) => (
          <button
            type="button"
            aria-pressed={tab === id}
            className={tab === id ? "active" : ""}
            onClick={() => {
              setTab(id);
              setEditing(undefined);
            }}
            key={id}
          >
            {label}
          </button>
        ))}
      </nav>
      {tab !== "referralCommission" ? (
        <section className="referral-catalog-page">
          <header>
            <div>
              <span className="eyebrow">CADASTROS ATIVOS</span>
              <h2>
                {tab === "referralModule"
                  ? "Módulos indicados"
                  : "Status de utilização"}
              </h2>
            </div>
            <button className="primary-button" onClick={() => setEditing(null)}>
              <Plus size={15} />
              Novo cadastro
            </button>
          </header>
          <div className="referral-settings-list">
            {
              <PaginatedItems label="indicações">
                {entries.map((entry) => (
                  <article data-reminder-entity-id={entry.id} key={entry.id}>
                    <span>
                      <strong>{entry.name}</strong>
                      <small>
                        {entry.description || "Sem descrição"} ·{" "}
                        {entry.active ? "Ativo" : "Inativo"}
                      </small>
                    </span>
                    <button
                      className="secondary-button"
                      onClick={() => setEditing(entry)}
                    >
                      Editar
                    </button>
                    <button
                      className="secondary-button danger-action"
                      onClick={() =>
                        void operate(
                          { action: "deleteCustomerCatalog", id: entry.id },
                          "Cadastro removido.",
                        )
                      }
                    >
                      <Trash2 size={13} /> Excluir
                    </button>
                  </article>
                ))}
              </PaginatedItems>
            }
          </div>
          {editing !== undefined && (
            <form className="referral-settings-form" onSubmit={saveCatalog}>
              <label>
                Nome *
                <input
                  name="name"
                  required
                  autoFocus
                  defaultValue={editing?.name}
                />
              </label>
              <label className="wide">
                Descrição
                <textarea
                  name="description"
                  defaultValue={editing?.description}
                />
              </label>
              <label className="checkbox-label">
                <input
                  name="active"
                  type="checkbox"
                  defaultChecked={editing?.active ?? true}
                />
                Ativo
              </label>
              <div className="form-actions wide">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setEditing(undefined)}
                >
                  Cancelar
                </button>
                <button className="primary-button" disabled={busy}>
                  <Save size={15} />
                  Salvar
                </button>
              </div>
            </form>
          )}
        </section>
      ) : (
        <section className="referral-commission-page">
          <header>
            <div>
              <span className="eyebrow">REGRA INDIVIDUAL</span>
              <h2>Comissão por colaborador e módulo</h2>
              <p>
                Selecione o colaborador. A lista de módulos cadastrados será
                aberta para configurar percentual ou valor fixo.
              </p>
            </div>
            <label>
              Colaborador
              <SearchablePeopleSelect
                searchLabel="Colaborador"
                disabled={busy}
                value={collaboratorId}
                onChange={(event) => setCollaboratorId(event.target.value)}
              >
                <option value="">Selecionar colaborador</option>
                {collaborators.map((entry) => (
                  <option value={entry.id} key={entry.id}>
                    {entry.displayName} · {entry.departmentName}
                  </option>
                ))}
              </SearchablePeopleSelect>
            </label>
          </header>
          {!collaborator ? (
            <div className="referral-empty">
              <UserCheck />
              <h2>Selecione um colaborador</h2>
              <p>
                As regras configuradas ficarão vinculadas ao colaborador
                escolhido.
              </p>
            </div>
          ) : modules.length === 0 ? (
            <div className="referral-empty">
              <CircleDollarSign />
              <h2>Nenhum módulo cadastrado</h2>
              <p>
                Cadastre os módulos na primeira aba antes de definir as
                comissões.
              </p>
            </div>
          ) : (
            <ReferralCommissionRules
              key={collaborator.id}
              collaborator={collaborator}
              collaborators={collaborators}
              modules={modules}
              catalogs={catalogs}
              busy={busy}
              operate={operate}
            />
          )}
        </section>
      )}
    </section>
  );
}

export function ReferralPortalPage({
  items,
  catalogs,
  user,
  busy,
  operate,
  onBack,
}: {
  items: ReferralWorkItem[];
  catalogs: ReferralCatalog[];
  user: { displayName: string; department: string };
  busy: boolean;
  operate: (
    payload: Record<string, unknown>,
    success: string,
  ) => Promise<OperationResult>;
  onBack: () => void;
}) {
  const [idQuery, setIdQuery] = useState("");
  const [professionalQuery, setProfessionalQuery] = useState("");
  const [validated, setValidated] = useState<{
    label: string;
    records: Array<{ item: ReferralWorkItem; detail: ReferralDetail }>;
  } | null>(null);
  const [success, setSuccess] = useState("");
  const records = useMemo(
    () =>
      items
        .filter((item) => item.module === "referrals")
        .map((item) => ({ item, detail: parseReferral(item.description) }))
        .filter(
          (
            entry,
          ): entry is { item: ReferralWorkItem; detail: ReferralDetail } =>
            Boolean(entry.detail),
        ),
    [items],
  );
  const modules = catalogs.filter(
    (entry) => entry.active && entry.catalog === "referralModule",
  );
  const validate = (kind: "id" | "professional") => {
    const needle = (kind === "id" ? idQuery : professionalQuery)
      .trim()
      .toLowerCase();
    const found = records.filter(({ detail }) =>
      (kind === "id" ? detail.clientId : detail.dentistName)
        .toLowerCase()
        .includes(needle),
    );
    setValidated({
      label: kind === "id" ? `ID ${idQuery}` : professionalQuery,
      records: found,
    });
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const detail: ReferralDetail = {
      kind: "referral",
      clientId: String(form.get("clientId")),
      date: today(),
      dentistName: String(form.get("dentistName")),
      phone: String(form.get("phone")),
      moduleName: String(form.get("moduleName")),
      phase: "tracking",
      forwarded: false,
      hired: false,
      configured: false,
      valueCents: 0,
      usageStatus: "",
      decisionReason: "",
      reviewer: "",
      decisionAt: "",
      senderName: user.displayName,
      senderDepartment: user.department,
      commissionCents: 0,
      commissionLabel: "Aguardando valor",
      comments: [],
    };
    void operate(
      {
        action: "createWorkItem",
        module: "referrals",
        recordType: "Indicação",
        title: detail.dentistName,
        customerName: detail.dentistName,
        owner: user.displayName,
        team: user.department || "Comercial",
        status: "Em acompanhamento",
        priority: "P3",
        amountCents: 0,
        description: JSON.stringify(detail),
      },
      "Indicação enviada com sucesso.",
    ).then((result) => result && setSuccess(detail.dentistName));
  };
  return (
    <section className="portal-referral-page">
      <header>
        <button onClick={onBack}>← Voltar ao Portal</button>
        <UserPlus />
        <span className="eyebrow">PORTAL DE INDICAÇÕES</span>
        <h1>Envie uma nova indicação</h1>
        <p>
          Valide o histórico e encaminhe o profissional diretamente para
          acompanhamento.
        </p>
      </header>
      <section className="portal-referral-validation">
        <article>
          <UserCheck />
          <span>
            <h2>Validar ID</h2>
            <p>Consulte se este cliente já foi indicado.</p>
          </span>
          <div>
            <input
              value={idQuery}
              onChange={(event) => setIdQuery(event.target.value)}
              inputMode="numeric"
              placeholder="ID do cliente"
            />
            <button disabled={!idQuery.trim()} onClick={() => validate("id")}>
              Validar
            </button>
          </div>
        </article>
        <article>
          <Search />
          <span>
            <h2>Validar profissional</h2>
            <p>Consulte o histórico pelo nome.</p>
          </span>
          <div>
            <input
              value={professionalQuery}
              onChange={(event) => setProfessionalQuery(event.target.value)}
              placeholder="Nome do profissional"
            />
            <button
              disabled={!professionalQuery.trim()}
              onClick={() => validate("professional")}
            >
              Validar
            </button>
          </div>
        </article>
      </section>
      {validated && (
        <section className="portal-referral-history">
          <header>
            <History />
            <strong>Histórico · {validated.label}</strong>
            <button onClick={() => setValidated(null)}>
              <X />
            </button>
          </header>
          {validated.records.length ? (
            validated.records.map(({ item, detail }) => (
              <article data-reminder-entity-id={item.id} key={item.id}>
                <span>
                  <strong>{detail.dentistName}</strong>
                  <small>
                    ID {detail.clientId} · {detail.moduleName}
                  </small>
                </span>
                <b>{detail.phase}</b>
                <time>{date(detail.date)}</time>
              </article>
            ))
          ) : (
            <p>Nenhuma indicação encontrada. O cadastro pode prosseguir.</p>
          )}
        </section>
      )}
      {success ? (
        <section className="portal-referral-success">
          <CheckCircle2 />
          <h2>Indicação enviada!</h2>
          <p>
            <strong>{success}</strong> já está disponível na funcionalidade de
            Indicações.
          </p>
          <button onClick={() => setSuccess("")}>
            <Plus />
            Enviar outra indicação
          </button>
        </section>
      ) : (
        <form className="portal-referral-form" onSubmit={submit}>
          <header>
            <span>
              <Send />
            </span>
            <div>
              <h2>Formulário de indicação</h2>
              <p>Os campos serão enviados para o fluxo de acompanhamento.</p>
            </div>
          </header>
          <label>
            ID *<input name="clientId" required inputMode="numeric" />
          </label>
          <label>
            Data
            <input value={today()} readOnly disabled />
          </label>
          <label className="wide">
            Nome do dentista *<input name="dentistName" required />
          </label>
          <label>
            Telefone | WhatsApp *
            <PhoneInput name="phone" required inputMode="tel" />
          </label>
          <label>
            Módulo *
            <select name="moduleName" required defaultValue="">
              <option value="">Selecionar módulo</option>
              {modules.map((entry) => (
                <option key={entry.id}>{entry.name}</option>
              ))}
            </select>
          </label>
          <footer className="wide">
            <span>
              Enviado por <strong>{user.displayName}</strong>
            </span>
            <button disabled={busy || modules.length === 0}>
              <Send />
              {busy ? "Enviando..." : "Enviar indicação"}
            </button>
          </footer>
          {modules.length === 0 && (
            <p className="portal-form-error wide">
              Cadastre ao menos um módulo nas configurações da funcionalidade
              Indicações.
            </p>
          )}
        </form>
      )}
    </section>
  );
}

function ReferralCard({
  item,
  detail,
  photo,
  canEdit,
  canManage,
  onOpen,
  onEdit,
  operate,
}: {
  item: ReferralWorkItem;
  detail: ReferralDetail;
  photo?: string;
  canEdit: boolean;
  canManage: boolean;
  onOpen: (item: ReferralWorkItem) => void;
  onEdit: (item: ReferralWorkItem) => void;
  operate: (
    payload: Record<string, unknown>,
    success: string,
  ) => Promise<OperationResult>;
}) {
  return (
    <article data-reminder-entity-id={item.id} className="referral-card-shell">
      <button className="referral-card" onClick={() => onOpen(item)}>
        <header>
          <span>
            <small>ID {detail.clientId}</small>
            <h3>{detail.dentistName}</h3>
          </span>
          <b className={detail.phase}>
            {detail.phase === "tracking"
              ? "Em acompanhamento"
              : detail.phase === "conference"
                ? "Conferência"
                : detail.phase === "approved"
                  ? "Aprovado"
                  : "Reprovado"}
          </b>
        </header>
        <div>
          <span>
            <small>Módulo</small>
            <strong>{detail.moduleName}</strong>
          </span>
          <span>
            <small>Valor</small>
            <strong>{money(detail.valueCents)}</strong>
          </span>
          <span>
            <small>Comissão</small>
            <strong>{money(detail.commissionCents)}</strong>
          </span>
          <span>
            <small>Utilização</small>
            <strong>{detail.usageStatus || "Não informada"}</strong>
          </span>
        </div>
        <footer>
          {avatar(item.owner, photo)}
          <span>
            <strong data-collaborator-name={item.owner}>{item.owner}</strong>
            <small>{date(detail.date)}</small>
          </span>
          <ChevronRight size={16} />
        </footer>
      </button>
      {canEdit && (canManage || detail.phase === "tracking") && (
        <span className="referral-card-actions">
          <button
            type="button"
            title="Editar indicação"
            aria-label="Editar indicação"
            onClick={() => onEdit(item)}
          >
            <Pencil size={14} />
          </button>
          <button
            type="button"
            className="delete"
            title="Excluir indicação"
            aria-label="Excluir indicação"
            onClick={() => {
              void operate(
                { action: "deleteWorkItem", id: item.id },
                "Indicação excluída.",
              );
            }}
          >
            <Trash2 size={14} />
          </button>
        </span>
      )}
    </article>
  );
}
