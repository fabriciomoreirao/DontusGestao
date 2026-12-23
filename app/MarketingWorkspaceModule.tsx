"use client";
import { cardMovedMessage } from "@/lib/task-quick-notice";
import { uploadWorkspaceFile } from "@/lib/workspace-upload";
import DateRangeFilter from "@/app/DateRangeFilter";
import PaginatedItems from "@/app/PaginatedItems";
import RecordOptionsMenu from "@/app/RecordOptionsMenu";
import useDialogFocus from "@/app/useDialogFocus";

import CommentHistory from "@/app/CommentHistory";
import CommentInput, { CommentContent, openFile } from "@/app/CommentInput";

import { beginKanbanDrag, readKanbanDrop } from "@/lib/kanban-drag";

import SearchablePeopleSelect from "@/app/SearchablePeopleSelect";

import { useReminderFilter } from "@/app/ReminderFilters";

import {
  ArrowLeft,
  BadgeCheck,
  BarChart3,
  CalendarDays,
  Copy,
  Layers,
  Send,
  UserRound,
  ChevronRight,
  Columns3,
  FileText,
  Film,
  ImageIcon,
  List,
  Mail,
  Megaphone,
  MessageCircle,
  Pencil,
  Plus,
  Save,
  Search,
  Settings,
  Trash2,
  TrendingUp,
  Upload,
  UserCheck,
  UsersRound,
  X,
  XCircle,
} from "lucide-react";
import { FormEvent, useMemo, useRef, useState } from "react";
import type { AgendaModuleData } from "@/app/AgendaModule";
import IndicatorTabs from "@/app/IndicatorTabs";

type Operation = (
  payload: Record<string, unknown>,
  success: string,
) => Promise<{ id?: string } | false>;
type Item = {
  id: string;
  module: string;
  record_type: string;
  title: string;
  customer_name: string;
  owner: string;
  team: string;
  status: string;
  priority: string;
  amount_cents: number;
  description: string;
  version: number;
  updated_at: string;
  created_at: string;
};
type Employee = {
  id: string;
  displayName: string;
  departmentName: string;
  photoDataUrl?: string;
  active: boolean;
};
type CurrentUser = {
  displayName: string;
  email: string;
  isCoordinator: boolean;
};
type Props = {
  period: string;
  onPeriodChange: (value: string) => void;
  onClearPeriod: () => void;
  items: Item[];
  campaignItems?: Item[];
  employees: Employee[];
  currentUser: CurrentUser;
  agendaModule?: AgendaModuleData | null;
  canEdit: boolean;
  busy: boolean;
  operate: Operation;
  onOpenSettings?: () => void;
};
type MarketingType =
  | "Solicitação"
  | "Criativo"
  | "Vídeo"
  | "Conteúdo"
  | "E-mail marketing"
  | "WhatsApp";
type Attachment = {
  id: string;
  name: string;
  type: string;
  dataUrl: string;
  uploadedAt: string;
  uploadedBy: string;
};
type Comment = {
  id: string;
  text: string;
  at: string;
  by: string;
  kind?: "comment" | "approval" | "rejection" | "schedule";
};
type Detail = {
  kind: "marketingRequest";
  type: MarketingType;
  campaign: string;
  channel: string;
  dueDate: string;
  summary: string;
  createdAt: string;
  comments: Comment[];
  attachments: Attachment[];
};
type CampaignStage = "Planejada" | "Em desenvolvimento" | "Publicada";
type CampaignDetail = {
  kind: "marketingCampaign";
  name: string;
  description: string;
  startDate: string;
  createdAt: string;
  comments: Comment[];
  attachments: Attachment[];
};
const CAMPAIGN_STAGES: CampaignStage[] = [
  "Planejada",
  "Em desenvolvimento",
  "Publicada",
];

const TYPES: Array<{
  id: "all" | MarketingType;
  label: string;
  icon: typeof ImageIcon;
}> = [
  { id: "all", label: "Visão geral", icon: Megaphone },
  { id: "Solicitação", label: "Solicitações", icon: FileText },
  { id: "Criativo", label: "Criativos", icon: ImageIcon },
  { id: "Vídeo", label: "Vídeos", icon: Film },
  { id: "Conteúdo", label: "Conteúdos", icon: Pencil },
  { id: "E-mail marketing", label: "E-mail marketing", icon: Mail },
  { id: "WhatsApp", label: "WhatsApp", icon: MessageCircle },
];
const STAGES = [
  "Recebida",
  "Em planejamento",
  "Em produção",
  "Em revisão",
  "Concluída",
];
const marketingStage = (status: string) =>
  STAGES.includes(status) ? status : "Recebida";
const date = (value: string) =>
  value
    ? new Intl.DateTimeFormat("pt-BR").format(new Date(`${value}T12:00:00`))
    : "Sem prazo";
const dt = (value: string) =>
  new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
function parse(value: string, recordType: string): Detail {
  try {
    const raw = JSON.parse(value) as Partial<Detail>;
    const type = (raw.type || recordType) as MarketingType;
    return {
      kind: "marketingRequest",
      type: TYPES.some((entry) => entry.id === type) ? type : "Solicitação",
      campaign: raw.campaign ?? "",
      channel: raw.channel ?? "",
      dueDate: raw.dueDate ?? "",
      summary: raw.summary ?? "",
      createdAt: raw.createdAt ?? "",
      comments: Array.isArray(raw.comments) ? raw.comments : [],
      attachments: Array.isArray(raw.attachments) ? raw.attachments : [],
    };
  } catch {
    return {
      kind: "marketingRequest",
      type: "Solicitação",
      campaign: "",
      channel: "",
      dueDate: "",
      summary: "",
      createdAt: "",
      comments: [],
      attachments: [],
    };
  }
}
function parseCampaign(value: string): CampaignDetail | null {
  try {
    const raw = JSON.parse(value) as Partial<CampaignDetail>;
    if (raw.kind !== "marketingCampaign") return null;
    return {
      kind: "marketingCampaign",
      name: raw.name ?? "",
      description: raw.description ?? "",
      startDate: raw.startDate ?? "",
      createdAt: raw.createdAt ?? "",
      comments: Array.isArray(raw.comments) ? raw.comments : [],
      attachments: Array.isArray(raw.attachments) ? raw.attachments : [],
    };
  } catch {
    return null;
  }
}

export default function MarketingWorkspaceModule({
  period,
  onPeriodChange,
  onClearPeriod,
  items,
  campaignItems = items,
  employees,
  currentUser,
  agendaModule,
  canEdit,
  busy,
  operate,
  onOpenSettings,
}: Props) {
  const reminderFilter = useReminderFilter("marketing");
  const [screen, setScreen] = useState<
    "workspace" | "campaigns" | "campaignIndicators"
  >("workspace");
  const [area, setArea] = useState<"all" | MarketingType>("all");
  const [query, setQuery] = useState("");
  const [owner, setOwner] = useState("all");
  const [view, setView] = useState<"kanban" | "list">("kanban");
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Item | null>(null);
  const [selectedSnapshot, setSelected] = useState<Item | null>(() =>
    typeof window === "undefined"
      ? null
      : items.find(
          (item) =>
            item.module === "marketing" &&
            item.id === new URLSearchParams(window.location.search).get("card"),
        ) || null,
  );
  const selected = selectedSnapshot
    ? items.find(
        (item) =>
          item.id === selectedSnapshot.id &&
          item.version >= selectedSnapshot.version,
      ) || selectedSnapshot
    : null;
  const [dragging, setDragging] = useState<Item | null>(null);
  const [dropStage, setDropStage] = useState("");
  const records = useMemo(
    () =>
      items
        .filter(
          (item) =>
            item.module === "marketing" && !parseCampaign(item.description),
        )
        .map((item) => ({
          item,
          detail: parse(item.description, item.record_type),
        })),
    [items],
  );
  const campaigns = useMemo(
    () =>
      campaignItems
        .filter((item) => item.module === "marketing")
        .map((item) => ({ item, detail: parseCampaign(item.description) }))
        .filter((entry): entry is { item: Item; detail: CampaignDetail } =>
          Boolean(entry.detail),
        ),
    [campaignItems],
  );
  const visible = records.filter(
    ({ item, detail }) =>
      reminderFilter.matches({ entityId: item.id, title: item.title }) &&
      (area === "all" || detail.type === area) &&
      (owner === "all" || item.owner === owner) &&
      (!query.trim() ||
        `${item.title} ${detail.campaign} ${detail.channel} ${detail.summary} ${item.owner}`
          .toLocaleLowerCase("pt-BR")
          .includes(query.trim().toLocaleLowerCase("pt-BR"))),
  );
  const owners = [
    ...new Set(
      [
        ...employees
          .filter((employee) => employee.active)
          .map((employee) => employee.displayName),
        ...records.map((record) => record.item.owner),
      ].filter(Boolean),
    ),
  ];
  const move = async (
    item: Item,
    stage: string,
    message = cardMovedMessage(item.title, stage),
  ) => {
    if (!canEdit || busy || marketingStage(item.status) === stage) return false;
    const result = await operate(
      {
        action: "transitionWorkItem",
        id: item.id,
        nextStatus: stage,
        version: item.version,
        confirmed: true,
        boardMove: true,
      },
      message,
    );
    if (result && selected?.id === item.id)
      setSelected({ ...item, status: stage, version: item.version + 1 });
    return Boolean(result);
  };
  const moveDropped = async (
    stage: string,
    event: React.DragEvent<HTMLElement>,
  ) => {
    const item =
      records.find(
        (record) => record.item.id === readKanbanDrop(event, "text/plain"),
      )?.item ?? dragging;
    if (item) await move(item, stage);
    setDragging(null);
    setDropStage("");
  };
  const saveSelected = async (
    detail: Detail,
    ownerName = selected?.owner,
    success = "Solicitação de Marketing atualizada.",
  ) => {
    if (!selected) return false;
    const result = await operate(
      {
        action: "updateWorkItem",
        id: selected.id,
        title: selected.title,
        customerName: selected.customer_name,
        owner: ownerName,
        amountCents: selected.amount_cents,
        version: selected.version,
        description: JSON.stringify(detail),
      },
      success,
    );
    if (result)
      setSelected({
        ...selected,
        owner: ownerName || selected.owner,
        description: JSON.stringify(detail),
        version: selected.version + 1,
        updated_at: new Date().toISOString(),
      });
    return Boolean(result);
  };
  if (screen !== "workspace")
    return (
      <CampaignWorkspace
        mode={screen}
        campaigns={campaigns}
        employees={employees}
        currentUser={currentUser}
        canEdit={canEdit}
        busy={busy}
        operate={operate}
        onBack={() => setScreen("workspace")}
        onChangeMode={setScreen}
      />
    );
  return (
    <section className="marketing-workspace">
      <header className="marketing-workspace-head module-page-header">
        <div className="module-page-title">
          <span className="marketing-head-icon module-page-title-icon">
            <Megaphone size={20} />
          </span>
          <span className="module-page-copy">
            <p className="eyebrow">OPERAÇÃO · MARKETING</p>
            <h1>Gestão de Marketing</h1>
            <p>
              Solicitações, criativos, campanhas de e-mail e WhatsApp em um
              único fluxo.
            </p>
          </span>
        </div>
        <div className="module-page-actions">
          <button
            className="secondary-button"
            onClick={() => setScreen("campaignIndicators")}
          >
            <BarChart3 size={16} /> Indicadores de campanhas
          </button>
          <button
            className="secondary-button"
            onClick={() => setScreen("campaigns")}
          >
            <Megaphone size={16} /> Campanhas
          </button>
          {onOpenSettings && (
            <button
              className="icon-button"
              onClick={onOpenSettings}
              aria-label="Configurar Marketing"
            >
              <Settings size={18} />
            </button>
          )}
          {canEdit && (
            <button
              className="primary-button"
              onClick={() => setCreating(true)}
            >
              <Plus size={16} /> Novo item
            </button>
          )}
        </div>
      </header>
      <div className="review-workspace-panel">
        <nav className="marketing-area-tabs" aria-label="Áreas do Marketing">
          {TYPES.map((entry) => {
            const Icon = entry.icon;
            const count =
              entry.id === "all"
                ? records.length
                : records.filter((record) => record.detail.type === entry.id)
                    .length;
            return (
              <button
                key={entry.id}
                className={area === entry.id ? "active" : ""}
                onClick={() => setArea(entry.id)}
              >
                <Icon size={15} />
                <span>{entry.label}</span>
                <b>{count}</b>
              </button>
            );
          })}
        </nav>
        <section className="review-filter-panel">
          <div className="review-filter-grid">
            <label>
              <span>Pesquisar</span>
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Pesquisar campanha, canal ou responsável"
              />
            </label>
            {reminderFilter.control}
            <label>
              <span>Responsável</span>
              <select
                value={owner}
                onChange={(event) => setOwner(event.target.value)}
              >
                <option value="all">Todos os responsáveis</option>
                {owners.map((entry) => (
                  <option key={entry}>{entry}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="review-filter-period">
            <DateRangeFilter
              value={period}
              onChange={onPeriodChange}
              showClear={false}
              label="Datas do Marketing"
            />
            <button
              type="button"
              className="secondary-button operation-filter-clear"
              aria-label="Limpar todos os filtros"
              onClick={() => {
                onClearPeriod();
                setQuery("");
                setOwner("all");
                reminderFilter.setMode("all");
              }}
            >
              Limpar
            </button>
            <span className="filter-row-summary">
              {visible.length} itens
              <span className="commercial-view-switch segmented">
                <button
                  type="button"
                  aria-pressed={view === "list"}
                  className={view === "list" ? "active" : ""}
                  onClick={() => setView("list")}
                >
                  <List size={15} /> Lista
                </button>
                <button
                  type="button"
                  aria-pressed={view === "kanban"}
                  className={view === "kanban" ? "active" : ""}
                  onClick={() => setView("kanban")}
                >
                  <Columns3 size={15} /> Kanban
                </button>
              </span>
            </span>
          </div>
        </section>
      </div>
      {view === "kanban" ? (
        <div className="standard-kanban marketing-kanban">
          {STAGES.map((stage) => (
            <section
              className={`standard-kanban-column ${dropStage === stage ? "drag-target" : ""}`}
              key={stage}
              onDragOver={(event) => {
                if (canEdit) {
                  event.preventDefault();
                  setDropStage(stage);
                }
              }}
              onDrop={(event) => {
                event.preventDefault();
                void moveDropped(stage, event);
              }}
            >
              <header>
                <strong>{stage}</strong>
                <span>
                  {
                    visible.filter(
                      (record) => marketingStage(record.item.status) === stage,
                    ).length
                  }
                </span>
              </header>
              <PaginatedItems mode="kanban" label="cards">
                {visible
                  .filter(
                    (record) => marketingStage(record.item.status) === stage,
                  )
                  .map(({ item, detail }) => (
                    <article
                      className="standard-card marketing-card"
                      draggable={canEdit}
                      data-reminder-entity-id={item.id}
                      data-reminder-customer-name={
                        item.customer_name || item.title
                      }
                      onDragStart={(event) => {
                        setDragging(item);
                        beginKanbanDrag(event, "text/plain", item.id);
                      }}
                      onDragEnd={() => {
                        setDragging(null);
                        setDropStage("");
                      }}
                      onClick={() => !dragging && setSelected(item)}
                      key={item.id}
                    >
                      <small>{detail.type}</small>
                      <h3>{item.title}</h3>
                      <p>
                        {detail.campaign ||
                          detail.summary ||
                          "Sem campanha vinculada"}
                      </p>
                      <div>
                        <span>{detail.channel || "Canal não informado"}</span>
                        <span>{date(detail.dueDate)}</span>
                      </div>
                      {detail.attachments.length > 0 && (
                        <span className="marketing-media-count">
                          <ImageIcon size={13} />
                          {detail.attachments.length} arquivo(s)
                        </span>
                      )}
                      <footer>
                        <span
                          className="marketing-owner-chip"
                          data-collaborator-name={item.owner}
                        >
                          {item.owner || "Fila de Marketing"}
                        </span>
                        <ChevronRight size={16} />
                      </footer>
                      {canEdit && (
                        <span className="marketing-card-actions">
                          <button
                            onClick={(event) => {
                              event.stopPropagation();
                              setEditing(item);
                            }}
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            className="delete"
                            onClick={(event) => {
                              event.stopPropagation();
                              void operate(
                                { action: "deleteWorkItem", id: item.id },
                                "Item de Marketing excluído.",
                              );
                            }}
                          >
                            <Trash2 size={14} />
                          </button>
                        </span>
                      )}
                    </article>
                  ))}
              </PaginatedItems>
            </section>
          ))}
        </div>
      ) : (
        <div className="marketing-list">
          <header>
            <span>TIPO</span>
            <span>ITEM</span>
            <span>CAMPANHA</span>
            <span>CANAL</span>
            <span>RESPONSÁVEL</span>
            <span>ETAPA</span>
            <span>PRAZO</span>
            <span />
          </header>
          <PaginatedItems label="registros">
            {visible.map(({ item, detail }) => (
              <button
                data-reminder-entity-id={item.id}
                key={item.id}
                onClick={() => setSelected(item)}
              >
                <span>{detail.type}</span>
                <span>
                  <strong>{item.title}</strong>
                  <small>{detail.summary}</small>
                </span>
                <span>{detail.campaign || "—"}</span>
                <span>{detail.channel || "—"}</span>
                <span>{item.owner}</span>
                <span>{marketingStage(item.status)}</span>
                <span>{date(detail.dueDate)}</span>
                <ChevronRight size={15} />
              </button>
            ))}
          </PaginatedItems>
        </div>
      )}
      {visible.length === 0 && (
        <div className="marketing-empty">
          <ImageIcon size={25} />
          <h2>Nenhum item encontrado</h2>
          <p>Cadastre o primeiro item ou ajuste os filtros.</p>
        </div>
      )}
      {creating && (
        <MarketingItemModal
          initialType={area === "all" ? "Solicitação" : area}
          employees={employees}
          currentUser={currentUser.displayName}
          busy={busy}
          onClose={() => setCreating(false)}
          onSave={async (payload) => {
            const result = await operate(
              {
                action: "createWorkItem",
                module: "marketing",
                recordType: payload.type,
                title: payload.title,
                owner: payload.owner,
                team: "Marketing",
                status: "Recebida",
                priority: "P3",
                amountCents: 0,
                description: JSON.stringify(payload.detail),
              },
              `${payload.type} cadastrado no Marketing.`,
            );
            if (result) setCreating(false);
          }}
        />
      )}
      {editing && (
        <MarketingItemModal
          item={editing}
          initialType={parse(editing.description, editing.record_type).type}
          employees={employees}
          currentUser={currentUser.displayName}
          busy={busy}
          onClose={() => setEditing(null)}
          onSave={async (payload) => {
            const result = await operate(
              {
                action: "updateWorkItem",
                requireConfirmation: true,
                id: editing.id,
                title: payload.title,
                owner: payload.owner,
                customerName: editing.customer_name,
                amountCents: editing.amount_cents,
                version: editing.version,
                description: JSON.stringify(payload.detail),
              },
              "Item de Marketing atualizado.",
            );
            if (result) setEditing(null);
          }}
        />
      )}
      {selected && (
        <MarketingDrawer
          item={selected}
          detail={parse(selected.description, selected.record_type)}
          employees={employees}
          currentUser={currentUser}
          agendaModule={agendaModule}
          canEdit={canEdit}
          busy={busy}
          operate={operate}
          onClose={() => setSelected(null)}
          onEdit={() => {
            setEditing(selected);
            setSelected(null);
          }}
          onSave={saveSelected}
          onStage={(stage, versionOverride) =>
            move(
              versionOverride === undefined
                ? selected
                : { ...selected, version: versionOverride },
              stage,
            )
          }
          onDelete={async () => {
            if (
              await operate(
                { action: "deleteWorkItem", id: selected.id },
                "Item de Marketing excluído.",
              )
            )
              setSelected(null);
          }}
        />
      )}
    </section>
  );
}

function CampaignWorkspace({
  mode,
  campaigns,
  employees,
  currentUser,
  canEdit,
  busy,
  operate,
  onBack,
  onChangeMode,
}: {
  mode: "campaigns" | "campaignIndicators";
  campaigns: Array<{ item: Item; detail: CampaignDetail }>;
  employees: Employee[];
  currentUser: CurrentUser;
  canEdit: boolean;
  busy: boolean;
  operate: Operation;
  onBack: () => void;
  onChangeMode: (
    mode: "workspace" | "campaigns" | "campaignIndicators",
  ) => void;
}) {
  const [indicatorTab, setIndicatorTab] = useState<
    "overview" | "team" | "published"
  >("overview");
  const [creating, setCreating] = useState(false);
  const [selected, setSelected] = useState<Item | null>(null);
  const [dragging, setDragging] = useState<Item | null>(null);
  const [query, setQuery] = useState("");
  const [owner, setOwner] = useState("all");
  const visible = campaigns.filter(
    ({ item, detail }) =>
      (owner === "all" || item.owner === owner) &&
      (!query.trim() ||
        `${detail.name} ${detail.description} ${item.owner}`
          .toLocaleLowerCase("pt-BR")
          .includes(query.trim().toLocaleLowerCase("pt-BR"))),
  );
  const owners = [
    ...new Set(campaigns.map(({ item }) => item.owner).filter(Boolean)),
  ];
  const counts = Object.fromEntries(
    CAMPAIGN_STAGES.map((stage) => [
      stage,
      campaigns.filter(({ item }) => item.status === stage).length,
    ]),
  ) as Record<CampaignStage, number>;
  const move = async (item: Item, stage: CampaignStage) => {
    if (!canEdit || busy || item.status === stage) return;
    const result = await operate(
      {
        action: "transitionWorkItem",
        id: item.id,
        nextStatus: stage,
        version: item.version,
        confirmed: true,
        boardMove: true,
      },
      cardMovedMessage(item.title, stage),
    );
    if (result && selected?.id === item.id)
      setSelected({ ...item, status: stage, version: item.version + 1 });
  };
  const selectedDetail = selected ? parseCampaign(selected.description) : null;
  const updateSelected = async (
    detail: CampaignDetail,
    ownerName = selected?.owner,
    success = "Campanha atualizada.",
  ) => {
    if (!selected) return false;
    const result = await operate(
      {
        action: "updateWorkItem",
        id: selected.id,
        title: detail.name,
        owner: ownerName,
        customerName: selected.customer_name,
        amountCents: selected.amount_cents,
        version: selected.version,
        description: JSON.stringify(detail),
      },
      success,
    );
    if (result)
      setSelected({
        ...selected,
        title: detail.name,
        owner: ownerName || selected.owner,
        description: JSON.stringify(detail),
        version: selected.version + 1,
        updated_at: new Date().toISOString(),
      });
    return Boolean(result);
  };
  if (mode === "campaignIndicators")
    return (
      <section className="marketing-workspace campaign-workspace campaign-indicators-page">
        <header className="module-page-header">
          <div className="module-page-title">
            <span className="module-page-title-icon">
              <BarChart3 size={20} />
            </span>
            <span className="module-page-copy">
              <p className="eyebrow">MARKETING · CAMPANHAS</p>
              <h1>Indicadores de campanhas</h1>
              <p>Volume, andamento e responsáveis das campanhas cadastradas.</p>
            </span>
          </div>
          <div className="module-page-actions">
            <button
              className="secondary-button"
              onClick={() => onChangeMode("campaigns")}
            >
              <Columns3 size={16} /> Ver kanban
            </button>
            <button className="secondary-button" onClick={onBack}>
              <ArrowLeft size={16} /> Voltar
            </button>
          </div>
        </header>
        <IndicatorTabs
          id="campaign"
          value={indicatorTab}
          onChange={setIndicatorTab}
          tabs={[
            { id: "overview", label: "Visão geral" },
            { id: "team", label: "Responsáveis" },
            { id: "published", label: "Publicadas" },
          ]}
        />
        <section
          role="tabpanel"
          id={`campaign-panel-${indicatorTab}`}
          aria-labelledby={`campaign-tab-${indicatorTab}`}
          className="indicator-panel"
        >
          {indicatorTab === "overview" && (
            <section className="campaign-kpis">
              <article>
                <small>Total de campanhas</small>
                <strong>{campaigns.length}</strong>
                <span>Histórico completo</span>
              </article>
              {CAMPAIGN_STAGES.map((stage) => (
                <article key={stage}>
                  <small>{stage}</small>
                  <strong>{counts[stage]}</strong>
                  <span>
                    {campaigns.length
                      ? Math.round((counts[stage] / campaigns.length) * 100)
                      : 0}
                    % do total
                  </span>
                </article>
              ))}
            </section>
          )}
          <section className="campaign-indicator-grid">
            {indicatorTab === "overview" && (
              <article>
                <header>Campanhas por etapa</header>
                <div className="campaign-stage-bars">
                  {CAMPAIGN_STAGES.map((stage) => (
                    <div key={stage}>
                      <span>
                        <b>{stage}</b>
                        <em>{counts[stage]}</em>
                      </span>
                      <i>
                        <b
                          style={{
                            width: `${campaigns.length ? (counts[stage] / campaigns.length) * 100 : 0}%`,
                          }}
                        />
                      </i>
                    </div>
                  ))}
                </div>
              </article>
            )}
            {indicatorTab === "team" && (
              <article>
                <header>Campanhas por responsável</header>
                <div className="campaign-owner-ranking">
                  {owners.length ? (
                    <>
                      {owners.map((name, index) => (
                        <span key={name}>
                          <b>#{index + 1}</b>
                          <strong>{name}</strong>
                          <em>
                            {
                              campaigns.filter(
                                ({ item }) => item.owner === name,
                              ).length
                            }
                          </em>
                        </span>
                      ))}
                    </>
                  ) : (
                    <p>Nenhuma campanha cadastrada.</p>
                  )}
                </div>
              </article>
            )}
            {indicatorTab === "published" && (
              <article className="campaign-published-list">
                <header>Campanhas publicadas</header>
                {campaigns.filter(({ item }) => item.status === "Publicada")
                  .length ? (
                  <>
                    {campaigns
                      .filter(({ item }) => item.status === "Publicada")
                      .map(({ item, detail }) => (
                        <button
                          data-reminder-entity-id={item.id}
                          key={item.id}
                          onClick={() => {
                            setSelected(item);
                            onChangeMode("campaigns");
                          }}
                        >
                          <span>
                            <strong>{detail.name}</strong>
                            <small>Início em {date(detail.startDate)}</small>
                          </span>
                          <ChevronRight size={16} />
                        </button>
                      ))}
                  </>
                ) : (
                  <p>Nenhuma campanha publicada.</p>
                )}
              </article>
            )}
          </section>
        </section>
      </section>
    );
  return (
    <section className="marketing-workspace campaign-workspace">
      <header className="module-page-header">
        <div className="module-page-title">
          <span className="module-page-title-icon">
            <Megaphone size={20} />
          </span>
          <span className="module-page-copy">
            <p className="eyebrow">MARKETING · PLANEJAMENTO</p>
            <h1>Gestão de campanhas</h1>
            <p>
              Planeje, desenvolva e publique campanhas com histórico
              centralizado.
            </p>
          </span>
        </div>
        <div className="module-page-actions">
          <button
            className="secondary-button"
            onClick={() => onChangeMode("campaignIndicators")}
          >
            <BarChart3 size={16} /> Indicadores de campanhas
          </button>
          <button className="secondary-button" onClick={onBack}>
            <ArrowLeft size={16} /> Voltar
          </button>
          {canEdit && (
            <button
              className="primary-button"
              onClick={() => setCreating(true)}
            >
              <Plus size={16} /> Nova campanha
            </button>
          )}
        </div>
      </header>
      <section className="campaign-kpis">
        <article>
          <small>Total</small>
          <strong>{campaigns.length}</strong>
          <span>campanhas cadastradas</span>
        </article>
        {CAMPAIGN_STAGES.map((stage) => (
          <article key={stage}>
            <small>{stage}</small>
            <strong>{counts[stage]}</strong>
            <span>campanha(s)</span>
          </article>
        ))}
      </section>
      <section className="marketing-toolbar campaign-toolbar">
        <label>
          <Search size={16} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Pesquisar campanha ou responsável"
          />
        </label>
        <select
          value={owner}
          onChange={(event) => setOwner(event.target.value)}
        >
          <option value="all">Todos os responsáveis</option>
          {owners.map((entry) => (
            <option key={entry}>{entry}</option>
          ))}
        </select>
        <strong>{visible.length} campanha(s)</strong>
      </section>
      <div className="standard-kanban campaign-kanban">
        {CAMPAIGN_STAGES.map((stage) => (
          <section
            className="standard-kanban-column"
            key={stage}
            onDragOver={(event) => canEdit && event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              const item =
                campaigns.find(
                  (record) =>
                    record.item.id === readKanbanDrop(event, "text/plain"),
                )?.item ?? dragging;
              if (item) void move(item, stage);
              setDragging(null);
            }}
          >
            <header>
              <strong>{stage}</strong>
              <span>
                {visible.filter(({ item }) => item.status === stage).length}
              </span>
            </header>
            <PaginatedItems mode="kanban" label="cards">
              {visible
                .filter(({ item }) => item.status === stage)
                .map(({ item, detail }) => (
                  <article
                    data-reminder-entity-id={item.id}
                    className="standard-card campaign-card"
                    draggable={canEdit}
                    key={item.id}
                    onDragStart={(event) => {
                      beginKanbanDrag(event, "text/plain", item.id);
                      setDragging(item);
                    }}
                    onDragEnd={() => setDragging(null)}
                    onClick={() => !dragging && setSelected(item)}
                  >
                    <small>{stage}</small>
                    <h3>{detail.name}</h3>
                    <p>{detail.description}</p>
                    <div>
                      <span>
                        <CalendarDays size={13} /> {date(detail.startDate)}
                      </span>
                      <span>{detail.attachments.length} arquivo(s)</span>
                    </div>
                    <footer>
                      <span
                        className="marketing-owner-chip"
                        data-collaborator-name={item.owner}
                      >
                        {item.owner || "Marketing"}
                      </span>
                      <ChevronRight size={16} />
                    </footer>
                  </article>
                ))}
            </PaginatedItems>
          </section>
        ))}
      </div>
      {creating && (
        <CampaignModal
          employees={employees}
          currentUser={currentUser.displayName}
          busy={busy}
          onClose={() => setCreating(false)}
          onSave={async ({ name, owner, detail }) => {
            const result = await operate(
              {
                action: "createWorkItem",
                module: "marketing",
                recordType: "Campanha",
                title: name,
                owner,
                team: "Marketing",
                status: "Planejada",
                priority: "P3",
                amountCents: 0,
                description: JSON.stringify(detail),
              },
              "Campanha criada em Planejada.",
            );
            if (result) setCreating(false);
          }}
        />
      )}
      {selected && selectedDetail && (
        <CampaignDrawer
          item={selected}
          detail={selectedDetail}
          employees={employees}
          currentUser={currentUser}
          canEdit={canEdit}
          busy={busy}
          onClose={() => setSelected(null)}
          onSave={updateSelected}
          onMove={(stage) => move(selected, stage)}
          onDelete={async () => {
            if (
              await operate(
                { action: "deleteWorkItem", id: selected.id },
                "Campanha excluída.",
              )
            )
              setSelected(null);
          }}
        />
      )}
    </section>
  );
}

function CampaignModal({
  employees,
  currentUser,
  busy,
  onClose,
  onSave,
}: {
  employees: Employee[];
  currentUser: string;
  busy: boolean;
  onClose: () => void;
  onSave: (payload: {
    name: string;
    owner: string;
    detail: CampaignDetail;
  }) => Promise<void>;
}) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") || "");
    void onSave({
      name,
      owner: String(form.get("owner") || currentUser),
      detail: {
        kind: "marketingCampaign",
        name,
        description: String(form.get("description") || ""),
        startDate: String(form.get("startDate") || ""),
        createdAt: new Date().toISOString(),
        comments: [],
        attachments: [],
      },
    });
  };
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
    >
      <section className="modal marketing-item-modal campaign-modal">
        <header className="modal-head">
          <div>
            <p className="eyebrow">GESTÃO DE CAMPANHAS</p>
            <h2>Nova campanha</h2>
            <p>Defina o planejamento inicial e quem será responsável.</p>
          </div>
          <button className="icon-button" onClick={onClose}>
            <X size={20} />
          </button>
        </header>
        <form className="form-grid" onSubmit={submit}>
          <label className="wide">
            Nome da campanha *<input name="name" required autoFocus />
          </label>
          <label>
            Data de início *<input name="startDate" type="date" required />
          </label>
          <label>
            Responsável *
            <SearchablePeopleSelect
              searchLabel="Responsável *"
              name="owner"
              defaultValue={currentUser}
              required
            >
              {employees
                .filter((entry) => entry.active)
                .map((entry) => (
                  <option key={entry.id}>{entry.displayName}</option>
                ))}
            </SearchablePeopleSelect>
          </label>
          <label className="wide">
            Descrição do que será feito *
            <textarea name="description" required rows={6} />
          </label>
          <div className="form-actions wide">
            <button type="button" onClick={onClose}>
              Cancelar
            </button>
            <button className="primary-button" disabled={busy}>
              <Save size={16} /> Criar campanha
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function CampaignDrawer({
  item,
  detail,
  employees,
  currentUser,
  canEdit,
  busy,
  onClose,
  onSave,
  onMove,
  onDelete,
}: {
  item: Item;
  detail: CampaignDetail;
  employees: Employee[];
  currentUser: CurrentUser;
  canEdit: boolean;
  busy: boolean;
  onClose: () => void;
  onSave: (
    detail: CampaignDetail,
    owner?: string,
    success?: string,
  ) => Promise<boolean>;
  onMove: (stage: CampaignStage) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const [comment, setComment] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState("");
  const upload = async (files: FileList | null) => {
    if (!files?.length || uploading) return;
    setUploading(true);
    setUploadError("");
    setUploadProgress(0);
    try {
      const created: Attachment[] = [];
      for (const file of Array.from(files)) {
        const saved = await uploadWorkspaceFile(file, {
          module: "marketing",
          sourceId: item.id,
          onProgress: setUploadProgress,
        });
        created.push({
          id: saved.id,
          name: saved.name,
          type: saved.type,
          dataUrl: saved.url,
          uploadedAt: new Date().toISOString(),
          uploadedBy: currentUser.displayName,
        });
      }
      await onSave({
        ...detail,
        attachments: [...detail.attachments, ...created],
      });
      if (fileRef.current) fileRef.current.value = "";
    } catch (error) {
      setUploadError(
        error instanceof Error
          ? error.message
          : "Não foi possível enviar os arquivos.",
      );
    } finally {
      setUploading(false);
    }
  };
  const addComment = async () => {
    if (!comment.trim()) return;
    const saved = await onSave(
      {
        ...detail,
        comments: [
          ...detail.comments,
          {
            id: crypto.randomUUID(),
            text: comment,
            at: new Date().toISOString(),
            by: currentUser.displayName,
            kind: "comment",
          },
        ],
      },
      undefined,
      "",
    );
    if (saved) setComment("");
  };
  return (
    <div
      className="drawer-backdrop"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
    >
      <aside
        className="journey-drawer marketing-drawer campaign-drawer"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header>
          <div>
            <p className="eyebrow">CAMPANHA · {item.status.toUpperCase()}</p>
            <h2>{detail.name}</h2>
            <span>Início em {date(detail.startDate)}</span>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Fechar">
            <X size={18} />
          </button>
        </header>
        <div className="journey-drawer-body">
          <section className="campaign-detail-summary">
            <p>{detail.description}</p>
            <label>
              Responsável
              <SearchablePeopleSelect
                searchLabel="Responsável"
                disabled={!canEdit || busy}
                value={item.owner}
                onChange={(event) => void onSave(detail, event.target.value)}
              >
                {employees
                  .filter((entry) => entry.active)
                  .map((entry) => (
                    <option key={entry.id}>{entry.displayName}</option>
                  ))}
              </SearchablePeopleSelect>
            </label>
          </section>
          {canEdit && (
            <section className="campaign-stage-actions">
              <span>Mover campanha</span>
              {CAMPAIGN_STAGES.map((stage) => (
                <button
                  className={item.status === stage ? "active" : ""}
                  disabled={busy || item.status === stage}
                  key={stage}
                  onClick={() => void onMove(stage)}
                >
                  {stage}
                </button>
              ))}
            </section>
          )}
          <section className="marketing-assets campaign-assets">
            <header>
              <div>
                <h3>
                  <Upload size={17} /> Arquivos da campanha
                </h3>
                <p>
                  Vídeos, imagens e documentos · sem limite de tamanho no
                  sistema.
                </p>
              </div>
              {canEdit && (
                <>
                  <input
                    ref={fileRef}
                    hidden
                    type="file"
                    multiple
                    onChange={(event) => void upload(event.target.files)}
                  />
                  <button
                    className="secondary-button"
                    disabled={busy || uploading}
                    onClick={() => fileRef.current?.click()}
                  >
                    <Upload size={15} />{" "}
                    {uploading
                      ? `Enviando… ${uploadProgress}%`
                      : "Adicionar arquivos"}
                  </button>
                </>
              )}
            </header>
            {uploadError && (
              <p className="form-error" role="alert">
                {uploadError}
              </p>
            )}
            {detail.attachments.length ? (
              <div className="campaign-file-list">
                {detail.attachments.map((file) => (
                  <article data-reminder-entity-id={file.id} key={file.id}>
                    {file.type.startsWith("image/") ? (
                      <img src={file.dataUrl} alt="" />
                    ) : (
                      <FileText size={22} />
                    )}
                    <a
                      href={file.dataUrl}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(event) => {
                        event.preventDefault();
                        openFile({
                          name: file.name,
                          type: file.type,
                          size: 0,
                          dataUrl: file.dataUrl,
                        });
                      }}
                    >
                      <strong>{file.name}</strong>
                      <small>
                        {file.uploadedBy} · {dt(file.uploadedAt)}
                      </small>
                    </a>
                    {canEdit && (
                      <button
                        className="delete"
                        onClick={() =>
                          void onSave({
                            ...detail,
                            attachments: detail.attachments.filter(
                              (entry) => entry.id !== file.id,
                            ),
                          })
                        }
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </article>
                ))}
              </div>
            ) : (
              <p className="empty-copy">Nenhum arquivo anexado.</p>
            )}
          </section>
          <section className="marketing-comments">
            <h3>Comentários e histórico</h3>
            {canEdit && (
              <div data-comment-composer="true">
                <CommentInput
                  disabled={busy}
                  data-comment-input="true"
                  rows={3}
                  value={comment}
                  onChange={(event) => setComment(event.target.value)}
                  placeholder="Adicione uma atualização da campanha..."
                />
                <button
                  className="primary-button"
                  disabled={busy || !comment.trim()}
                  onClick={() => void addComment()}
                >
                  Comentar
                </button>
              </div>
            )}
            <section>
              <CommentHistory>
                {detail.comments.length ? (
                  detail.comments
                    .slice()
                    .reverse()
                    .map((entry) => (
                      <article
                        data-reminder-entity-id={entry.id}
                        key={entry.id}
                      >
                        <strong>{entry.by}</strong>
                        <small>{dt(entry.at)}</small>
                        <p>
                          <CommentContent text={entry.text} />
                        </p>
                      </article>
                    ))
                ) : (
                  <p>Nenhum comentário registrado.</p>
                )}
              </CommentHistory>
            </section>
          </section>
        </div>
        <footer className="marketing-drawer-footer">
          {canEdit && (
            <button
              className="secondary-button compact danger-action"
              onClick={() => void onDelete()}
            >
              <Trash2 size={15} /> Excluir campanha
            </button>
          )}
        </footer>
      </aside>
    </div>
  );
}

function MarketingItemModal({
  item,
  initialType,
  employees,
  currentUser,
  busy,
  onClose,
  onSave,
}: {
  item?: Item;
  initialType: MarketingType;
  employees: Employee[];
  currentUser: string;
  busy: boolean;
  onClose: () => void;
  onSave: (payload: {
    title: string;
    owner: string;
    type: MarketingType;
    detail: Detail;
  }) => Promise<void>;
}) {
  const existing = item ? parse(item.description, item.record_type) : null;
  const [type, setType] = useState<MarketingType>(
    existing?.type ?? initialType,
  );
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const detail: Detail = {
      kind: "marketingRequest",
      type,
      campaign: String(form.get("campaign") || ""),
      channel: String(form.get("channel") || ""),
      dueDate: String(form.get("dueDate") || ""),
      summary: String(form.get("summary") || ""),
      createdAt: existing?.createdAt || new Date().toISOString(),
      comments: existing?.comments ?? [],
      attachments: existing?.attachments ?? [],
    };
    void onSave({
      title: String(form.get("title") || ""),
      owner: String(form.get("owner") || currentUser),
      type,
      detail,
    });
  };
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
    >
      <section className="modal marketing-item-modal">
        <header className="modal-head">
          <div>
            <p className="eyebrow">GESTÃO DE MARKETING</p>
            <h2>{item ? "Editar item" : "Novo item"}</h2>
            <p>
              Cadastre as informações com boa leitura e contexto operacional.
            </p>
          </div>
          <button className="icon-button" onClick={onClose}>
            <X size={20} />
          </button>
        </header>
        <form className="form-grid" onSubmit={submit}>
          <label>
            Tipo *
            <select
              value={type}
              onChange={(event) => setType(event.target.value as MarketingType)}
            >
              {TYPES.filter((entry) => entry.id !== "all").map((entry) => (
                <option key={entry.id}>{entry.id}</option>
              ))}
            </select>
          </label>
          <label>
            Responsável *
            <SearchablePeopleSelect
              searchLabel="Responsável *"
              name="owner"
              defaultValue={item?.owner || currentUser}
            >
              {employees
                .filter((e) => e.active)
                .map((e) => (
                  <option key={e.id}>{e.displayName}</option>
                ))}
            </SearchablePeopleSelect>
          </label>
          <label className="wide">
            Título *
            <input name="title" required autoFocus defaultValue={item?.title} />
          </label>
          <label>
            Campanha
            <input name="campaign" defaultValue={existing?.campaign} />
          </label>
          <label>
            Canal
            <select name="channel" defaultValue={existing?.channel}>
              <option value="">Selecionar</option>
              <option>Instagram</option>
              <option>YouTube</option>
              <option>WhatsApp</option>
              <option>E-mail</option>
              <option>Site</option>
              <option>Interno</option>
            </select>
          </label>
          <label>
            Prazo
            <input
              name="dueDate"
              type="date"
              defaultValue={existing?.dueDate}
            />
          </label>
          <label className="wide">
            Resumo *
            <textarea
              name="summary"
              required
              rows={5}
              defaultValue={existing?.summary}
            />
          </label>
          <div className="form-actions wide">
            <button type="button" onClick={onClose}>
              Cancelar
            </button>
            <button className="primary-button" disabled={busy}>
              <Save size={16} />
              {item ? "Salvar alterações" : "Criar item"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function MarketingDrawer({
  item,
  detail,
  employees,
  currentUser,
  agendaModule,
  canEdit,
  busy,
  operate,
  onClose,
  onEdit,
  onSave,
  onStage,
  onDelete,
}: {
  item: Item;
  detail: Detail;
  employees: Employee[];
  currentUser: CurrentUser;
  agendaModule?: AgendaModuleData | null;
  canEdit: boolean;
  busy: boolean;
  operate: Operation;
  onClose: () => void;
  onEdit: () => void;
  onSave: (
    detail: Detail,
    owner?: string,
    success?: string,
  ) => Promise<boolean>;
  onStage: (stage: string, versionOverride?: number) => Promise<boolean>;
  onDelete: () => Promise<void>;
}) {
  const [comment, setComment] = useState("");
  const [copied, setCopied] = useState(false);
  const [reviewReason, setReviewReason] = useState("");
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [preview, setPreview] = useState<Attachment | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const stage = marketingStage(item.status);
  const add = async (text = comment, kind: Comment["kind"] = "comment") => {
    if (!text.trim()) return false;
    const saved = await onSave(
      {
        ...detail,
        comments: [
          ...detail.comments,
          {
            id: crypto.randomUUID(),
            text: text.trim(),
            at: new Date().toISOString(),
            by: currentUser.displayName,
            kind,
          },
        ],
      },
      undefined,
      kind === "comment" ? "" : undefined,
    );
    if (saved) setComment("");
    return saved;
  };
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState("");
  const upload = async (files: FileList | File[] | null) => {
    if (!files?.length || uploading) return;
    setUploading(true);
    setUploadError("");
    setUploadProgress(0);
    try {
      const created: Attachment[] = [];
      for (const file of Array.from(files)) {
        const saved = await uploadWorkspaceFile(file, {
          module: "marketing",
          sourceId: item.id,
          onProgress: setUploadProgress,
        });
        created.push({
          id: saved.id,
          name: saved.name,
          type: saved.type,
          dataUrl: saved.url,
          uploadedAt: new Date().toISOString(),
          uploadedBy: currentUser.displayName,
        });
      }
      await onSave({
        ...detail,
        attachments: [...detail.attachments, ...created],
      });
      if (fileRef.current) fileRef.current.value = "";
    } catch (error) {
      setUploadError(
        error instanceof Error
          ? error.message
          : "Não foi possível enviar os arquivos.",
      );
    } finally {
      setUploading(false);
    }
  };
  const assume = async () => {
    if (item.owner === currentUser.displayName) return;
    await onSave(
      {
        ...detail,
        comments: [
          ...detail.comments,
          {
            id: crypto.randomUUID(),
            text: `Tarefa assumida por ${currentUser.displayName}.`,
            at: new Date().toISOString(),
            by: currentUser.displayName,
            kind: "comment",
          },
        ],
      },
      currentUser.displayName,
    );
  };
  const decide = async (approved: boolean) => {
    if (!approved && reviewReason.trim().length < 3) return;
    const text = approved
      ? "Card aprovado pela coordenação e concluído."
      : `Card reprovado pela coordenação. Motivo: ${reviewReason.trim()}`;
    if (await add(text, approved ? "approval" : "rejection"))
      await onStage(approved ? "Concluída" : "Em produção", item.version + 1);
  };
  return (
    <div
      className="drawer-backdrop marketing-reference-backdrop"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
    >
      <aside
        className="journey-drawer marketing-drawer marketing-reference-drawer"
        data-reminder-enhanced="true"
        role="dialog"
        aria-modal="true"
        aria-label={item.title}
        data-detail-enhancement="disabled"
        data-reminder-source-module="marketing"
        data-reminder-source-entity-id={item.id}
        data-reminder-source-title={item.title}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header
          className="marketing-reference-header"
          data-layout-owned="marketing"
        >
          <span className="marketing-header-icon">
            <Megaphone size={30} />
          </span>
          <div className="marketing-reference-heading">
            <p className="eyebrow">MARKETING · {detail.type.toUpperCase()}</p>
            <h2 title={item.title}>{item.title}</h2>
            <span>{detail.campaign || "Sem campanha"}</span>
          </div>
          <div className="marketing-drawer-head-actions">
            <button
              type="button"
              className="secondary-button card-copy-link"
              onClick={async () => {
                const url = new URL(window.location.href);
                url.searchParams.set("mod", "marketing");
                url.searchParams.set("card", item.id);
                await navigator.clipboard.writeText(url.toString());
                setCopied(true);
              }}
            >
              <Copy size={17} /> {copied ? "Link copiado" : "Copiar link"}
            </button>
            <select
              aria-label="Alterar etapa do marketing"
              value={stage}
              disabled={busy || !canEdit}
              onChange={(event) => void onStage(event.target.value)}
            >
              {STAGES.map((entry) => (
                <option key={entry}>{entry}</option>
              ))}
            </select>
            <RecordOptionsMenu name="Opções de marketing">
              <button
                type="button"
                disabled={busy || !canEdit}
                onClick={() => setScheduleOpen(true)}
              >
                <CalendarDays size={18} />
                Agendar
              </button>
              <button
                type="button"
                disabled={
                  busy || !canEdit || item.owner === currentUser.displayName
                }
                onClick={() => void assume()}
              >
                <UserCheck size={18} />
                Assumir tarefa
              </button>
              <button
                type="button"
                disabled={
                  busy ||
                  !canEdit ||
                  !employees.some(
                    (person) =>
                      person.active && person.displayName !== item.owner,
                  )
                }
                onClick={() => setTransferOpen(true)}
              >
                <UsersRound size={18} />
                Transferir responsável
              </button>
            </RecordOptionsMenu>

            <button
              className="icon-button marketing-reference-close"
              onClick={onClose}
              aria-label="Fechar"
            >
              <X size={18} />
            </button>
          </div>
        </header>
        <div className="journey-drawer-body">
          <section className="journey-summary-grid">
            <div>
              <UserRound size={26} />
              <small>Responsável</small>
              <strong>{item.owner || "Fila de Marketing"}</strong>
            </div>
            <div>
              <Layers size={26} />
              <small>Etapa</small>
              <strong>{stage}</strong>
            </div>
            <div>
              <Megaphone size={26} />
              <small>Canal</small>
              <strong>{detail.channel || "Não informado"}</strong>
            </div>
            <div>
              <CalendarDays size={26} />
              <small>Prazo</small>
              <strong>{date(detail.dueDate)}</strong>
            </div>
          </section>
          <section className="journey-action-card">
            <h3>
              <FileText size={22} /> Resumo
            </h3>
            <p>{detail.summary}</p>
          </section>
          {stage === "Em revisão" && currentUser.isCoordinator && canEdit && (
            <section className="marketing-review-panel">
              <header>
                <BadgeCheck size={19} />
                <div>
                  <h3>Revisão da coordenação</h3>
                  <p>
                    Aprove para concluir ou devolva à produção com o motivo
                    registrado.
                  </p>
                </div>
              </header>
              <textarea
                rows={3}
                value={reviewReason}
                onChange={(event) => setReviewReason(event.target.value)}
                placeholder="Motivo obrigatório para reprovar"
              />
              <div>
                <button
                  className="danger-button"
                  disabled={busy || reviewReason.trim().length < 3}
                  onClick={() => void decide(false)}
                >
                  <XCircle size={16} /> Reprovar
                </button>
                <button
                  className="primary-button"
                  disabled={busy}
                  onClick={() => void decide(true)}
                >
                  <BadgeCheck size={16} /> Aprovar e concluir
                </button>
              </div>
            </section>
          )}
          <section className="marketing-assets">
            <header>
              <div>
                <h3>
                  <ImageIcon size={17} /> Arquivos e criativos
                </h3>
                <p>
                  Imagens, vídeos, PDFs, Excel e outros formatos · sem limite de
                  tamanho no sistema.
                </p>
              </div>
              {canEdit && (
                <>
                  <input
                    ref={fileRef}
                    hidden
                    type="file"
                    multiple
                    onChange={(event) => void upload(event.target.files)}
                  />
                  <button
                    className="secondary-button"
                    disabled={busy || uploading}
                    onClick={() => fileRef.current?.click()}
                  >
                    <Upload size={15} />{" "}
                    {uploading
                      ? `Enviando… ${uploadProgress}%`
                      : "Adicionar arquivos"}
                  </button>
                </>
              )}
            </header>
            {uploadError && (
              <p className="form-error" role="alert">
                {uploadError}
              </p>
            )}
            {canEdit && (
              <button
                type="button"
                className="marketing-upload-dropzone"
                disabled={busy || uploading}
                onClick={() => fileRef.current?.click()}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  if (!busy) void upload(Array.from(event.dataTransfer.files));
                }}
              >
                <Upload size={30} />
                <span>
                  <strong>
                    Arraste e solte os arquivos aqui ou clique para selecionar
                  </strong>
                  <small>Formatos: PDF, MP4, PNG, JPG, XLSX, etc.</small>
                </span>
              </button>
            )}
            {detail.attachments.length ? (
              <div>
                {detail.attachments.map((file) => (
                  <article data-reminder-entity-id={file.id} key={file.id}>
                    <button
                      onClick={() =>
                        file.type.startsWith("image/")
                          ? setPreview(file)
                          : openFile({
                              name: file.name,
                              type: file.type,
                              size: 0,
                              dataUrl: file.dataUrl,
                            })
                      }
                    >
                      {file.type.startsWith("image/") ? (
                        <img src={file.dataUrl} alt={file.name} />
                      ) : (
                        <FileText size={28} />
                      )}
                    </button>
                    <span>
                      <strong>{file.name}</strong>
                      <small>
                        {file.uploadedBy} · {dt(file.uploadedAt)}
                      </small>
                    </span>
                    {canEdit && (
                      <button
                        className="delete"
                        onClick={() =>
                          void onSave({
                            ...detail,
                            attachments: detail.attachments.filter(
                              (entry) => entry.id !== file.id,
                            ),
                          })
                        }
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </article>
                ))}
              </div>
            ) : (
              !canEdit && (
                <p className="empty-copy">
                  Nenhuma imagem ou criativo anexado.
                </p>
              )
            )}
          </section>
          <section className="marketing-comments">
            <h3>
              <MessageCircle size={23} /> Comentários e histórico
            </h3>
            {canEdit && (
              <div data-comment-composer="true">
                <CommentInput
                  disabled={busy}
                  data-comment-input="true"
                  rows={3}
                  value={comment}
                  onChange={(event) => setComment(event.target.value)}
                  placeholder="Adicione uma atualização para o time..."
                />
                <button
                  className="primary-button"
                  disabled={busy || !comment.trim()}
                  onClick={() => void add()}
                >
                  <Send size={22} />
                  <span className="sr-only">Comentar</span>
                </button>
              </div>
            )}
            <section>
              <CommentHistory>
                {detail.comments.length ? (
                  detail.comments
                    .slice()
                    .reverse()
                    .map((entry) => (
                      <article
                        className={entry.kind || "comment"}
                        key={entry.id}
                      >
                        <strong>{entry.by}</strong>
                        <small>{dt(entry.at)}</small>
                        <p>
                          <CommentContent text={entry.text} />
                        </p>
                      </article>
                    ))
                ) : (
                  <p>Nenhum comentário registrado.</p>
                )}
              </CommentHistory>
            </section>
          </section>
        </div>
        <footer className="marketing-drawer-footer">
          {canEdit && (
            <>
              <button className="secondary-button compact" onClick={onEdit}>
                <Pencil size={15} /> Editar
              </button>
              <button
                className="secondary-button compact danger-action"
                onClick={() => void onDelete()}
              >
                <Trash2 size={15} /> Excluir
              </button>
            </>
          )}
        </footer>
      </aside>
      {transferOpen && canEdit && (
        <MarketingResponsibleModal
          employees={employees}
          owner={item.owner}
          busy={busy}
          onClose={() => setTransferOpen(false)}
          onConfirm={async (person) => {
            const saved = await onSave(
              {
                ...detail,
                comments: [
                  ...detail.comments,
                  {
                    id: crypto.randomUUID(),
                    text: `Responsável transferido de ${item.owner || "Fila de Marketing"} para ${person.displayName}.`,
                    at: new Date().toISOString(),
                    by: currentUser.displayName,
                    kind: "comment",
                  },
                ],
              },
              person.displayName,
            );
            if (saved) setTransferOpen(false);
            return saved;
          }}
        />
      )}
      {scheduleOpen && (
        <MarketingScheduleModal
          item={item}
          detail={detail}
          agendaModule={agendaModule}
          employees={employees}
          busy={busy}
          operate={operate}
          onClose={() => setScheduleOpen(false)}
          onSaved={async (text) => {
            await add(text, "schedule");
            setScheduleOpen(false);
          }}
        />
      )}
      {preview && (
        <div
          className="image-preview-backdrop"
          onClick={() => setPreview(null)}
        >
          <section onClick={(event) => event.stopPropagation()}>
            <button onClick={() => setPreview(null)}>
              <X />
            </button>
            <img src={preview.dataUrl} alt={preview.name} />
            <strong>{preview.name}</strong>
          </section>
        </div>
      )}
    </div>
  );
}

function MarketingResponsibleModal({
  employees,
  owner,
  busy,
  onClose,
  onConfirm,
}: {
  employees: Employee[];
  owner: string;
  busy: boolean;
  onClose: () => void;
  onConfirm: (person: Employee) => Promise<boolean>;
}) {
  const dialog = useRef<HTMLDivElement>(null);
  useDialogFocus(dialog, onClose);
  const [selectedId, setSelectedId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const inFlight = useRef(false);
  const choices = employees
    .filter((person) => person.active && person.displayName !== owner)
    .sort((a, b) => a.displayName.localeCompare(b.displayName, "pt-BR"));
  const selected = choices.find((person) => person.id === selectedId);
  return (
    <div
      className="modal-backdrop marketing-responsible-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialog}
        className="modal marketing-responsible-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Transferir responsável"
        tabIndex={-1}
        data-reminder-enhanced="true"
        data-detail-enhancement="disabled"
      >
        <header className="modal-head" data-layout-owned="marketing">
          <div>
            <span className="eyebrow">GESTÃO DE MARKETING</span>
            <h2>Transferir responsável</h2>
            <p>Selecione quem ficará responsável por este item.</p>
          </div>
          <button
            type="button"
            className="icon-button"
            aria-label="Fechar"
            disabled={submitting}
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </header>
        <form
          className="form-grid"
          onSubmit={async (event) => {
            event.preventDefault();
            if (!selected || busy || inFlight.current) return;
            inFlight.current = true;
            setSubmitting(true);
            try {
              await onConfirm(selected);
            } finally {
              inFlight.current = false;
              setSubmitting(false);
            }
          }}
        >
          <p className="wide">
            Responsável atual: <strong>{owner || "Fila de Marketing"}</strong>
          </p>
          <label className="wide">
            Novo responsável *
            <SearchablePeopleSelect
              searchLabel="Novo responsável do marketing"
              value={selectedId}
              disabled={busy || submitting}
              onChange={(event) => setSelectedId(event.target.value)}
            >
              <option value="">Selecione o responsável</option>
              {choices.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.displayName}
                </option>
              ))}
            </SearchablePeopleSelect>
          </label>
          {!choices.length && (
            <p className="wide" role="status">
              Nenhum outro responsável ativo disponível.
            </p>
          )}
          <div className="form-actions wide">
            <button
              type="button"
              className="secondary-button"
              disabled={submitting}
              onClick={onClose}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="primary-button"
              disabled={!selected || busy || submitting}
            >
              <UsersRound size={18} />
              {submitting ? "Transferindo…" : "Confirmar transferência"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function MarketingScheduleModal({
  item,
  detail,
  agendaModule,
  employees,
  busy,
  operate,
  onClose,
  onSaved,
}: {
  item: Item;
  detail: Detail;
  agendaModule?: AgendaModuleData | null;
  employees: Employee[];
  busy: boolean;
  operate: Operation;
  onClose: () => void;
  onSaved: (message: string) => Promise<void>;
}) {
  const [dateValue, setDateValue] = useState(
    detail.dueDate || new Date().toLocaleDateString("en-CA"),
  );
  const [time, setTime] = useState("09:00");
  const calendar =
    agendaModule?.calendars.find(
      (entry) =>
        entry.active &&
        /marketing/i.test(`${entry.name} ${entry.departmentName}`),
    ) ?? agendaModule?.calendars.find((entry) => entry.active);
  const type = agendaModule?.types.find((entry) => entry.active);
  const status = agendaModule?.statuses.find((entry) => entry.active);
  const responsible =
    agendaModule?.collaborators.find((entry) => entry.name === item.owner) ??
    agendaModule?.collaborators[0];
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!calendar || !type || !status || !responsible) return;
    const startsAt = new Date(`${dateValue}T${time}:00`).toISOString();
    const result = await operate(
      {
        action: "createAgendaCommitment",
        agendaId: calendar.id,
        agendaTypeId: type.id,
        agendaStatusId: status.id,
        responsibleUserId: responsible.id,
        title: `Marketing · ${item.title}`,
        description: detail.summary,
        startsAt,
        endsAt: new Date(new Date(startsAt).getTime() + 3600000).toISOString(),
        participantUserIds: [],
        recurrence: "none",
      },
      "Compromisso de Marketing incluído na agenda.",
    );
    if (result)
      await onSaved(`Compromisso agendado para ${date(dateValue)} às ${time}.`);
  };
  return (
    <div className="modal-backdrop marketing-nested-modal">
      <form className="modal marketing-schedule-modal" onSubmit={submit}>
        <header className="modal-head">
          <div>
            <span className="eyebrow">MARKETING · AGENDA</span>
            <h2>Agendar compromisso</h2>
            <p>{item.title}</p>
          </div>
          <button type="button" className="icon-button" onClick={onClose}>
            <X />
          </button>
        </header>
        <div className="form-grid">
          <label>
            Data *
            <input
              type="date"
              value={dateValue}
              onChange={(event) => setDateValue(event.target.value)}
              required
            />
          </label>
          <label>
            Horário *
            <input
              type="time"
              value={time}
              onChange={(event) => setTime(event.target.value)}
              required
            />
          </label>
          <label className="wide">
            Responsável
            <input
              readOnly
              value={
                employees.find((entry) => entry.displayName === item.owner)
                  ?.displayName ||
                item.owner ||
                "Fila de Marketing"
              }
            />
          </label>
        </div>
        {(!calendar || !type || !status || !responsible) && (
          <p className="form-error">
            Configure uma agenda, tipo, status e responsável ativos para
            realizar o agendamento.
          </p>
        )}
        <footer className="form-actions">
          <button type="button" onClick={onClose}>
            Cancelar
          </button>
          <button
            className="primary-button"
            disabled={busy || !calendar || !type || !status || !responsible}
          >
            <CalendarDays size={16} /> Agendar
          </button>
        </footer>
      </form>
    </div>
  );
}
