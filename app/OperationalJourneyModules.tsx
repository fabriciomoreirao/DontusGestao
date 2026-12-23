"use client";
import { cardMovedMessage } from "@/lib/task-quick-notice";
import PaginatedItems from "@/app/PaginatedItems";
import SaleObservation from "@/app/SaleObservation";
import RecordOptionsMenu, {
  RecordContextActions,
  RecordCopyLink,
} from "@/app/RecordOptionsMenu";
import LiaInteractionPanel from "@/app/LiaInteractionPanel";
import { formatMoney } from "@/lib/money";
import { commentTime } from "@/lib/comment-time";

import { AgendaTypeSelectionModal } from "@/app/AgendaModule";
import {
  LIA_FINAL_FOLLOWUP_DAYS,
  liaFinalFollowupDays,
} from "@/lib/lia-followup";
import { liaDateFilterError, matchesLiaDates } from "@/lib/lia-date-filter";
import PhoneLink from "@/app/PhoneLink";
import CommentInput from "@/app/CommentInput";

import { useReminderFilter } from "@/app/ReminderFilters";

import {
  Bot,
  CalendarDays,
  CircleDollarSign,
  CircleX,
  Layers,
  Phone,
  Target,
  Check,
  Copy,
  Columns3,
  Upload,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  List,
  Pencil,
  Plus,
  Search,
  Settings,
  Trash2,
  UserRound,
  Users,
  SquareCheckBig,
  RotateCcw,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import type { AgendaModuleData } from "@/app/AgendaModule";
import {
  LiaClientForms,
  LiaFormStatus,
  effectiveLiaFormRequests,
  useLiaFormRequests,
  type LiaFormRequest,
} from "@/app/LiaForms";
import LiaPromptAdjustmentsModule from "@/app/LiaPromptAdjustmentsModule";
import {
  activeLiaStages,
  liaStageForStatus,
  liaContractedPlan,
  liaCanReassign,
  liaKanbanMove,
  type LiaCatalog,
  type LiaStage,
} from "@/lib/lia-journey";
import {
  beginKanbanDrag,
  endKanbanDrag,
  readKanbanDrop,
  suppressKanbanClick,
} from "@/lib/kanban-drag";
import LiaClientEntryModal from "@/app/LiaClientEntryModal";
import LiaValidationCard from "@/app/LiaValidationCard";
import LiaValidationList from "@/app/LiaValidationList";
import LiaClientEditModal, {
  type LiaClientEdit,
} from "@/app/LiaClientEditModal";
import LiaResponsibleModal from "@/app/LiaResponsibleModal";
import LiaFinalConference from "@/app/LiaFinalConference";
import "./lia-journey.css";

type Item = {
  id: string;
  module: string;
  record_type: string;
  title: string;
  customer_id: string | null;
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
  departmentNames?: string[];
  photoDataUrl?: string;
  active: boolean;
};
type Catalog = LiaCatalog;
type Operation = (
  payload: Record<string, unknown>,
  success: string,
) => Promise<unknown>;
type CommonProps = {
  items: Item[];
  employees: Employee[];
  catalogs?: Catalog[];
  currentUser: string;
  canEdit: boolean;
  canCreate?: boolean;
  canCoordinate?: boolean;
  canViewValidation?: boolean;
  canValidate?: boolean;
  busy: boolean;
  operate: Operation;
  onOpenSettings?: () => void;
  agendaModule?: AgendaModuleData | null;
  onOpenCancellations?: () => void;
};
type Detail = {
  kind?: string;
  saleObservation?: string;
  liaPlan?: string;
  products?: Array<{ product?: string; plan?: string }>;
  validationConfirmedAt?: string;
  validationConfirmedBy?: string;
  clientId?: string;
  whatsapp?: string;
  crmUrl?: string;
  startDate?: string;
  finalFollowupStartedAt?: string;
  kickoffDate?: string;
  kickoffTime?: string;
  kickoffReadUrl?: string;
  checklist?: Array<{ id: string; label: string; done: boolean }>;
  testChecklist?: Array<{ id: string; label: string; done: boolean }>;
  issues?: Array<{ id: string; text: string; resolved: boolean }>;
  history?: Array<{
    id: string;
    text: string;
    at: string;
    author: string;
    type?: string;
  }>;
  requestType?: string;
  sector?: string;
};

function parseDetail(value: string): Detail {
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}
function daysSince(value?: string) {
  if (!value) return 0;
  return Math.max(
    0,
    Math.floor((Date.now() - new Date(value).getTime()) / 86400000),
  );
}
// Selo curto do formulário no card do kanban; o detalhe fica na ficha.
function liaCardFormState(requests: Array<{ submittedAt?: string | null }>) {
  if (!requests.length)
    return {
      tone: "neutral",
      label: "Sem form.",
      title: "Formulário não enviado",
    };
  const answered = requests.filter((entry) => entry.submittedAt).length;
  const suffix = requests.length > 1 ? ` · ${answered}/${requests.length}` : "";
  return answered === requests.length
    ? {
        tone: "positive",
        label: "Respondido",
        title: `Formulário respondido${suffix}`,
      }
    : {
        tone: "warning",
        label: "Pendente",
        title: `Formulário não respondido${suffix}`,
      };
}
function mergeDetail(item: Item, detail: Detail) {
  return {
    action: "updateWorkItem",
    id: item.id,
    title: item.title,
    owner: item.owner,
    customerName: item.customer_name,
    amountCents: item.amount_cents,
    version: item.version,
    description: JSON.stringify(detail),
  };
}

export function LiaJourneyModule(props: CommonProps) {
  const {
    items,
    employees,
    catalogs = [],
    currentUser,
    canEdit,
    canCreate = canEdit,
    canCoordinate = false,
    canViewValidation = false,
    canValidate = false,
    busy,
    operate,
    onOpenSettings,
    agendaModule,
    onOpenCancellations,
  } = props;
  const {
    requests: formRequests,
    refresh: refreshForms,
    error: formsError,
  } = useLiaFormRequests();
  // O formulário vale por card: o mesmo ID Dontus pode reunir várias clínicas.
  const requestsFor = useMemo(() => {
    const byItem = new Map<string, LiaFormRequest[]>();
    for (const entry of formRequests)
      byItem.set(entry.workItemId, [
        ...(byItem.get(entry.workItemId) ?? []),
        entry,
      ]);
    return (id: string): LiaFormRequest[] => byItem.get(id) ?? [];
  }, [formRequests]);
  const reminderFilter = useReminderFilter("lia");
  const records = useMemo(
    () =>
      items.filter(
        (i) =>
          i.module === "lia" &&
          i.record_type !== "Ajuste de Prompt" &&
          (i.status !== "Validacao" || canViewValidation),
      ),
    [items, canViewValidation],
  );
  const [dragging, setDragging] = useState<Item | null>(null);
  const [dropStage, setDropStage] = useState("");
  const [dragNotice, setDragNotice] = useState("");
  const [query, setQuery] = useState("");
  const [owner, setOwner] = useState("");
  const [planFilter, setPlanFilter] = useState("");
  const [stageFilter, setStageFilter] = useState("");
  const [selectedSnapshot, setSelected] = useState<Item | null>(null);
  const [comment, setComment] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [promptAdjustments, setPromptAdjustments] = useState(false);
  const [creating, setCreating] = useState(false);
  const [changingOwner, setChangingOwner] = useState(false);
  const [editingClient, setEditingClient] = useState(false);
  const [renamingId, setRenamingId] = useState("");
  const [nameDraft, setNameDraft] = useState("");
  const [allClients, setAllClients] = useState(false);
  const [view, setView] = useState<"board" | "list">("board");
  const [bulkOpen, setBulkOpen] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [copyError, setCopyError] = useState("");
  const freshSelected = selectedSnapshot
    ? records.find((item) => item.id === selectedSnapshot.id)
    : undefined;
  const selected =
    freshSelected && freshSelected.version >= selectedSnapshot!.version
      ? freshSelected
      : selectedSnapshot;
  const liaStages = activeLiaStages(catalogs).filter(
    (stage) => stage.key !== "validation" || canViewValidation,
  );
  const dateError = liaDateFilterError(startDate, endDate);
  const VALIDATION_TAB = "__validacao__";
  // Aba "Todos": lista enxuta, sem as colunas Formulário/WhatsApp/Origem/Atualização.
  const allTab = owner === "";
  const NO_PLAN = "__sem_plano__";
  // O período filtra pela data de início do cliente (a mesma exibida no card).
  const matchesStartDate = (item: Item) =>
    matchesLiaDates(item, startDate, endDate);
  // Filtros da barra; as abas (responsável/validação) entram depois para os contadores.
  const baseFiltered = records.filter(
    (i) =>
      matchesStartDate(i) &&
      (!planFilter ||
        (planFilter === NO_PLAN
          ? !liaContractedPlan(parseDetail(i.description))
          : liaContractedPlan(parseDetail(i.description)) === planFilter)) &&
      (!stageFilter ||
        liaStageForStatus(i.status, liaStages).key === stageFilter) &&
      reminderFilter.matches({
        entityId: i.id,
        clientId: parseDetail(i.description).clientId,
        title: i.customer_name || i.title,
      }) &&
      (!query ||
        `${i.title} ${parseDetail(i.description).clientId} ${i.customer_id} ${i.customer_name} ${i.owner}`
          .toLowerCase()
          .includes(query.toLowerCase())),
  );
  const isValidationItem = (i: Item) =>
    liaStageForStatus(i.status, liaStages).key === "validation";
  const filtered = baseFiltered.filter((i) =>
    !owner
      ? true
      : owner === VALIDATION_TAB
        ? isValidationItem(i)
        : i.owner === owner,
  );
  const planOptions = Array.from(
    new Set(
      records
        .map((i) => liaContractedPlan(parseDetail(i.description)))
        .filter(Boolean),
    ),
  ).sort((a, b) => a.localeCompare(b, "pt-BR"));
  const visible = filtered;
  const liaOwners = useMemo(
    () =>
      Array.from(
        new Set(
          employees
            .filter(
              (e) =>
                e.active &&
                [e.departmentName, ...(e.departmentNames ?? [])].some((name) =>
                  /\bLIA\b/i.test(name ?? ""),
                ),
            )
            .map((e) => e.displayName)
            // Por enquanto, somente Ana e Renato aparecem nas abas.
            .filter((name) => /^(ana|renato)\b/i.test(name.trim())),
        ),
      ).sort((a, b) => a.localeCompare(b, "pt-BR")),
    [employees],
  );
  const stageItems = (stageKey: string) =>
    visible.filter(
      (i) => liaStageForStatus(i.status, liaStages).key === stageKey,
    );
  async function update(item: Item, patch: Partial<Detail>, success: string) {
    const detail = { ...parseDetail(item.description), ...patch };
    const result = await operate(mergeDetail(item, detail), success);
    if (result)
      setSelected({
        ...item,
        description: JSON.stringify(detail),
        version: item.version + 1,
      });
    return Boolean(result);
  }
  async function status(
    item: Item,
    next: string,
    version = item.version,
    reason?: string,
  ) {
    const result = await operate(
      {
        action: "transitionWorkItem",
        id: item.id,
        nextStatus: next,
        boardMove: true,
        version,
        confirmed: true,
        reason,
      },
      cardMovedMessage(
        item.customer_name || item.title,
        liaStageForStatus(next, liaStages).label.replace(/^\d+\. /, ""),
      ),
    );
    if (result)
      setSelected((open) =>
        open?.id === item.id
          ? { ...open, status: next, version: version + 1 }
          : open,
      );
    return Boolean(result);
  }
  async function scheduleKickoff(item: Item, patch: Partial<Detail>) {
    const detail = { ...parseDetail(item.description), ...patch };
    const saved = await operate(
      { ...mergeDetail(item, detail), version: item.version },
      "Dados do Kick off registrados.",
    );
    if (!saved) return false;
    const moved = await operate(
      {
        action: "transitionWorkItem",
        id: item.id,
        nextStatus: "KickoffAgendado",
        version: item.version + 1,
        confirmed: true,
      },
      "Kick off agendado e etapa atualizada.",
    );
    if (moved)
      setSelected({
        ...item,
        status: "KickoffAgendado",
        description: JSON.stringify(detail),
        version: item.version + 2,
      });
    return Boolean(moved);
  }
  async function completeKickoff(item: Item, patch: Partial<Detail>) {
    const detail = { ...parseDetail(item.description), ...patch };
    const saved = await operate(
      { ...mergeDetail(item, detail), version: item.version },
      "Kick off realizado e histórico registrado.",
    );
    if (!saved) return false;
    const moved = await operate(
      {
        action: "transitionWorkItem",
        id: item.id,
        nextStatus: "ConfiguracaoInicial",
        version: item.version + 1,
        confirmed: true,
      },
      "Cliente encaminhado para configuração inicial.",
    );
    if (moved)
      setSelected({
        ...item,
        status: "ConfiguracaoInicial",
        description: JSON.stringify(detail),
        version: item.version + 2,
      });
    return Boolean(moved);
  }
  async function addComment() {
    if (!selected || !comment.trim()) return;
    const d = parseDetail(selected.description);
    const saved = await update(
      selected,
      {
        history: [
          ...(d.history ?? []),
          {
            type: "Comentário",
            id: crypto.randomUUID(),
            text: comment,
            at: new Date().toISOString(),
            author: currentUser,
          },
        ],
      },
      "",
    );
    if (saved) setComment("");
  }
  async function checkValidation(item: Item, liaPlan: string) {
    const detail = parseDetail(item.description);
    const at = new Date().toISOString();
    return update(
      item,
      {
        liaPlan,
        validationConfirmedAt: at,
        validationConfirmedBy: currentUser,
        history: [
          ...(detail.history ?? []),
          {
            id: crypto.randomUUID(),
            text: `Dados e plano conferidos por ${currentUser}.`,
            at,
            author: currentUser,
          },
        ],
      },
      "Dados conferidos. Selecione o responsável para encaminhar.",
    );
  }
  async function confirmValidation(item: Item, owner: string, liaPlan: string) {
    const detail = parseDetail(item.description);
    if (!detail.validationConfirmedAt || !requestsFor(item.id).length)
      return false;
    const next = {
      ...detail,
      liaPlan,
      history: [
        ...(detail.history ?? []),
        {
          id: crypto.randomUUID(),
          text: `Cliente direcionado para ${owner} após a conferência dos dados.`,
          at: new Date().toISOString(),
          author: currentUser,
        },
      ],
    };
    const saved = await operate(
      { ...mergeDetail(item, next), owner },
      "Responsável definido.",
    );
    if (!saved) return false;
    return status(
      {
        ...item,
        owner,
        description: JSON.stringify(next),
        version: item.version + 1,
      },
      detail.kickoffDate && detail.kickoffTime
        ? "KickoffAgendado"
        : "AguardandoKickoff",
    );
  }
  // Ação da listagem de Validação: confere os dados (se ainda não conferidos)
  // e direciona ao responsável, nas mesmas regras da ficha do cliente.
  async function directFromValidation(id: string, owner: string) {
    const item = records.find((entry) => entry.id === id);
    if (!item || !canValidate || item.status !== "Validacao") return false;
    const detail = parseDetail(item.description);
    const plan = liaContractedPlan(detail);
    if (!plan || !requestsFor(item.id).length) return false;
    if (detail.validationConfirmedAt)
      return confirmValidation(item, owner, plan);
    const at = new Date().toISOString();
    const checked = {
      ...detail,
      liaPlan: plan,
      validationConfirmedAt: at,
      validationConfirmedBy: currentUser,
      history: [
        ...(detail.history ?? []),
        {
          id: crypto.randomUUID(),
          text: `Dados e plano conferidos por ${currentUser}.`,
          at,
          author: currentUser,
        },
      ],
    };
    const saved = await operate(
      mergeDetail(item, checked),
      "Dados conferidos.",
    );
    if (!saved) return false;
    return confirmValidation(
      {
        ...item,
        description: JSON.stringify(checked),
        version: item.version + 1,
      },
      owner,
      plan,
    );
  }
  async function saveClient(data: LiaClientEdit) {
    if (!selected || !canEditClient) return false;
    const detail = parseDetail(selected.description);
    const next = {
      ...detail,
      whatsapp: data.whatsapp,
      liaPlan: data.liaPlan,
      sector: data.origin,
      history: [
        ...(detail.history ?? []),
        {
          id: crypto.randomUUID(),
          text: "Dados cadastrais do acompanhamento atualizados.",
          at: new Date().toISOString(),
          author: currentUser,
        },
      ],
    };
    const result = await operate(
      {
        ...mergeDetail(selected, next),
        requireConfirmation: true,
        title: data.name,
        customerName: data.name,
        owner: data.owner,
      },
      "Dados do cliente atualizados.",
    );
    if (result)
      setSelected({
        ...selected,
        title: data.name,
        customer_name: data.name,
        owner: data.owner,
        description: JSON.stringify(next),
        version: selected.version + 1,
      });
    return Boolean(result);
  }
  async function renameClient() {
    if (!selected) return;
    const name = nameDraft.trim();
    const current = selected.customer_name || selected.title;
    setRenamingId("");
    if (!name || name === current) return;
    const detail = parseDetail(selected.description);
    const next = {
      ...detail,
      history: [
        ...(detail.history ?? []),
        {
          id: crypto.randomUUID(),
          text: `Nome do cliente alterado de "${current}" para "${name}".`,
          at: new Date().toISOString(),
          author: currentUser,
        },
      ],
    };
    const result = await operate(
      {
        ...mergeDetail(selected, next),
        title: name,
        customerName: name,
      },
      "Nome do cliente atualizado.",
    );
    if (result)
      setSelected({
        ...selected,
        title: name,
        customer_name: name,
        description: JSON.stringify(next),
        version: selected.version + 1,
      });
  }
  async function copyPhone(value: string) {
    try {
      await navigator.clipboard.writeText(value.replace(/\D/g, ""));
      setCopiedPhone(true);
      setCopyError("");
      window.setTimeout(() => setCopiedPhone(false), 1800);
    } catch {
      setCopyError(
        "Não foi possível copiar o número. Selecione o WhatsApp para copiar manualmente.",
      );
    }
  }
  const nextStatus: Record<string, string> = {
    KickoffAgendado: "ConfiguracaoInicial",
    ConfiguracaoInicial: "EmTesteCliente",
    EmTesteCliente: "AguardandoAprovacao",
    EmAjustes: "AguardandoAprovacao",
    AguardandoAprovacao: "ConfigurandoCRC",
    ConfigurandoCRC: "AcompanhamentoFinal",
    EmProducaoAssistida: "AcompanhamentoFinal",
    ImplantacaoPrincipalConcluida: "AcompanhamentoFinal",
    AcompanhamentoFinal: "ConferenciaFinal",
  };
  const finalDays = liaFinalFollowupDays(
    selected
      ? parseDetail(selected.description).finalFollowupStartedAt
      : undefined,
  );
  const selectedDetail = selected ? parseDetail(selected.description) : null;
  const deleteLocked = Boolean(
    selected &&
    !canCoordinate &&
    requestsFor(selected.id).some((entry) => entry.submittedAt),
  );
  const closeSelected = () => {
    setSelected(null);
    setEditingClient(false);
    setChangingOwner(false);
  };
  const canReviewConference =
    canEdit && canCoordinate && selected?.status === "ConferenciaFinal";
  const selectedCanEdit =
    selected?.status === "Validacao" ? canValidate : canEdit;
  const canEditClientItem = (item: Item) =>
    (item.status === "Validacao" ? canValidate : canEdit) &&
    (item.status === "Validacao" || liaCanReassign(item.owner, currentUser));
  const canEditClient = Boolean(selected && canEditClientItem(selected));
  const canReassign = Boolean(
    canEditClient &&
    (selected?.status !== "Validacao" ||
      parseDetail(selected.description).validationConfirmedAt),
  );
  const canAssignValidation = Boolean(
    canValidate && selected?.status === "Validacao",
  );
  const canDrag = (item: Item) =>
    item.status === "Validacao" ? canValidate : canEdit;
  async function moveDropped(item: Item, target: LiaStage) {
    setDropStage("");
    if (!canDrag(item)) return;
    const move = liaKanbanMove(item.status, target);
    setDragNotice(move.reason ?? "");
    if (move.status) await status(item, move.status);
  }
  async function changeOwner(owner: string) {
    if (!selected || !canReassign) return false;
    const detail = parseDetail(selected.description);
    const next = {
      ...detail,
      history: [
        ...(detail.history ?? []),
        {
          id: crypto.randomUUID(),
          text: `Responsável alterado de ${selected.owner} para ${owner}.`,
          at: new Date().toISOString(),
          author: currentUser,
        },
      ],
    };
    const result = await operate(
      { ...mergeDetail(selected, next), owner },
      "Responsável atualizado.",
    );
    if (result)
      setSelected({
        ...selected,
        owner,
        description: JSON.stringify(next),
        version: selected.version + 1,
      });
    return Boolean(result);
  }
  if (promptAdjustments)
    return (
      <LiaPromptAdjustmentsModule
        items={items}
        employees={employees}
        catalogs={catalogs}
        currentUser={currentUser}
        canEdit={canEdit}
        busy={busy}
        operate={operate}
        onBack={() => setPromptAdjustments(false)}
        onOpenSettings={onOpenSettings}
      />
    );
  return (
    <section className="journey-module task-visual-standard lia-journey-module">
      <header className="journey-page-head module-page-header">
        <div className="module-page-title">
          <span className="module-page-title-icon">
            <ClipboardCheck size={21} />
          </span>
          <span className="module-page-copy">
            <p className="eyebrow">OPERAÇÃO · LIA</p>
            <h1>Acompanhamento LIA</h1>
            <p>
              Onboarding, configuração, testes e ativação em uma jornada
              auditável.
            </p>
          </span>
        </div>
        <div className="button-row module-page-actions">
          <button
            type="button"
            className="secondary-button lia-clients-button"
            aria-pressed={allClients}
            onClick={() => {
              setAllClients((value) => !value);
              setView("list");
            }}
          >
            <List size={16} />
            {allClients ? "Voltar às etapas" : "Clientes"}
          </button>
          <button
            className="secondary-button lia-prompt-button"
            onClick={() => setPromptAdjustments(true)}
          >
            <List size={16} /> Ajustes Prompt
          </button>
          {canCreate && (
            <button
              className="primary-button"
              onClick={() => setCreating(true)}
            >
              <Plus size={16} /> Inserir cliente
            </button>
          )}
          {onOpenSettings && (
            <button
              className="icon-button"
              onClick={onOpenSettings}
              title="Configurações da LIA"
            >
              <Settings size={18} />
            </button>
          )}
        </div>
      </header>
      <div className="lia-toolbar">
        <div className="lia-tabs-row">
          <nav
            className="lia-owner-tabs"
            aria-label="Responsáveis do acompanhamento LIA"
          >
            {liaStages.some((stage) => stage.key === "validation") && (
              <button
                type="button"
                aria-pressed={owner === VALIDATION_TAB}
                className={owner === VALIDATION_TAB ? "active" : ""}
                onClick={() => setOwner(VALIDATION_TAB)}
              >
                <SquareCheckBig size={18} aria-hidden="true" />
                Validação
                <b>{baseFiltered.filter(isValidationItem).length}</b>
              </button>
            )}
            <button
              type="button"
              aria-pressed={!owner}
              className={!owner ? "active" : ""}
              onClick={() => setOwner("")}
            >
              <Users size={18} aria-hidden="true" />
              Todos
              <b>{baseFiltered.length}</b>
            </button>
            {liaOwners.map((name) => (
              <button
                type="button"
                key={name}
                aria-pressed={owner === name}
                className={owner === name ? "active" : ""}
                title={name}
                onClick={() => setOwner(name)}
              >
                <UserRound size={18} aria-hidden="true" />
                {name.split(" ")[0]}
                <b>{baseFiltered.filter((i) => i.owner === name).length}</b>
              </button>
            ))}
          </nav>
          <div className="lia-tabs-summary">
            <span className="lia-result-count" aria-live="polite">
              <b>{visible.length}</b> cliente(s)
            </span>
            {owner !== VALIDATION_TAB && (
              <span
                className="lia-view-switch"
                role="group"
                aria-label="Visualização dos clientes LIA"
              >
                <button
                  type="button"
                  aria-label="Visualizar em cards"
                  aria-pressed={view === "board"}
                  className={view === "board" ? "active" : ""}
                  onClick={() => {
                    setAllClients(false);
                    setView("board");
                  }}
                >
                  <Columns3 size={15} /> Cards
                </button>
                <button
                  type="button"
                  aria-label="Visualizar em lista"
                  aria-pressed={view === "list"}
                  className={view === "list" ? "active" : ""}
                  onClick={() => setView("list")}
                >
                  <List size={15} /> Lista
                </button>
              </span>
            )}
          </div>
        </div>
        <section
          className="lia-filter-bar"
          aria-label="Filtros do acompanhamento LIA"
        >
          <label className="lia-filter-search">
            <span>Buscar</span>
            <span className="lia-filter-search-control">
              <Search size={16} aria-hidden="true" />
              <input
                type="search"
                placeholder="Cliente, ID ou responsável..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </span>
          </label>
          <label>
            <span>Plano</span>
            <select
              value={planFilter}
              onChange={(e) => setPlanFilter(e.target.value)}
            >
              <option value="">Todos</option>
              {planOptions.map((plan) => (
                <option key={plan}>{plan}</option>
              ))}
              <option value={NO_PLAN}>Não informado</option>
            </select>
          </label>
          <label>
            <span>Status</span>
            <select
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
            >
              <option value="">Todos os status</option>
              {liaStages.map((stage) => (
                <option key={stage.key} value={stage.key}>
                  {stage.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Início no cliente</span>
            <input
              type="date"
              aria-label="Início no cliente a partir de"
              aria-invalid={Boolean(dateError)}
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </label>
          <label>
            <span>Até</span>
            <input
              type="date"
              aria-label="Início no cliente até"
              aria-invalid={Boolean(dateError)}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </label>
          <button
            type="button"
            className="lia-filter-clear"
            onClick={() => {
              setQuery("");
              setOwner("");
              setPlanFilter("");
              setStageFilter("");
              setStartDate("");
              setEndDate("");
              reminderFilter.setMode("all");
            }}
          >
            <RotateCcw size={16} aria-hidden="true" />
            Limpar filtros
          </button>
        </section>
      </div>
      {dateError && (
        <p id="lia-date-error" className="form-error" role="alert">
          {dateError}
        </p>
      )}
      {formsError && (
        <p className="form-error" role="alert">
          Não foi possível atualizar os formulários: {formsError}{" "}
          <button type="button" onClick={() => void refreshForms()}>
            Tentar novamente
          </button>
        </p>
      )}
      {owner === VALIDATION_TAB ? (
        <LiaValidationList
          rows={visible.map((item) => {
            const detail = parseDetail(item.description);
            return {
              id: item.id,
              name: item.customer_name || item.title,
              clientId: detail.clientId || item.customer_id || "",
              plan: liaContractedPlan(detail),
              valueCents: item.amount_cents,
              whatsapp: detail.whatsapp || "",
              enteredAt: detail.startDate || item.created_at,
              owner: item.owner,
              requests: requestsFor(item.id),
            };
          })}
          owners={liaOwners}
          ownerCounts={Object.fromEntries(
            liaOwners.map((name) => [
              name,
              records.filter(
                (entry) => entry.owner === name && !isValidationItem(entry),
              ).length,
            ]),
          )}
          busy={busy}
          canValidate={canValidate}
          onOpen={(id) => {
            const item = records.find((entry) => entry.id === id);
            if (item) setSelected(item);
          }}
          onDirect={directFromValidation}
        />
      ) : view === "list" ? (
        <div className="lia-client-table">
          <table>
            <thead>
              <tr>
                <th>Cliente / ID</th>
                <th>Plano LIA</th>
                <th>Responsável</th>
                <th>Etapa</th>
                <th>Início</th>
                <th>Valor</th>
                {!allTab && (
                  <>
                    <th>Formulário</th>
                    <th>WhatsApp</th>
                    <th>Origem</th>
                    <th>Atualização</th>
                  </>
                )}
                <th>Dados e histórico</th>
              </tr>
            </thead>
            <tbody>
              <PaginatedItems table label="clientes LIA">
                {visible.map((item) => {
                  const detail = parseDetail(item.description);
                  return (
                    <tr key={item.id}>
                      <td>
                        <div className="lia-client-name">
                          <button
                            type="button"
                            onClick={() => setSelected(item)}
                          >
                            <strong>{item.customer_name || item.title}</strong>
                            <small>
                              ID{" "}
                              {detail.clientId ||
                                item.customer_id ||
                                item.id.slice(0, 6)}
                            </small>
                          </button>
                        </div>
                      </td>
                      <td>{liaContractedPlan(detail) || "Não informado"}</td>
                      <td>{item.owner || "Fila compartilhada"}</td>
                      <td>
                        {liaStageForStatus(
                          item.status,
                          liaStages,
                        ).label.replace(/^\d+\. /, "")}
                      </td>
                      <td>
                        {(detail.startDate || item.created_at)
                          .slice(0, 10)
                          .split("-")
                          .reverse()
                          .join("/")}
                      </td>
                      <td>
                        {(item.amount_cents / 100).toLocaleString("pt-BR", {
                          style: "currency",
                          currency: "BRL",
                        })}
                      </td>
                      {!allTab && (
                        <>
                          <td>
                            <LiaFormStatus requests={requestsFor(item.id)} />
                          </td>
                          <td>
                            <PhoneLink
                              phone={detail.whatsapp || "Não informado"}
                            />
                          </td>
                          <td>
                            {detail.sector || item.team || "Não informado"}
                          </td>
                          <td>
                            {new Date(item.updated_at).toLocaleString("pt-BR", {
                              timeZone: "America/Sao_Paulo",
                            })}
                          </td>
                        </>
                      )}
                      <td>
                        <details className="lia-row-details">
                          <summary>Ver todos os dados</summary>
                          <dl>
                            <dt>Kick off</dt>
                            <dd>
                              {detail.kickoffDate || "Não agendado"}{" "}
                              {detail.kickoffTime || ""}
                            </dd>
                            <dt>Conferência dos dados</dt>
                            <dd>
                              {detail.validationConfirmedAt
                                ? new Date(
                                    detail.validationConfirmedAt,
                                  ).toLocaleString("pt-BR", {
                                    timeZone: "America/Sao_Paulo",
                                  })
                                : "Pendente"}{" "}
                              {detail.validationConfirmedBy || ""}
                            </dd>
                            <dt>Início do acompanhamento final</dt>
                            <dd>
                              {detail.finalFollowupStartedAt || "Não iniciado"}
                            </dd>
                            <dt>CRM</dt>
                            <dd>{detail.crmUrl || "Não informado"}</dd>
                            <dt>Read do Kick off</dt>
                            <dd>{detail.kickoffReadUrl || "Não informado"}</dd>
                            <dt>Checklist de configuração</dt>
                            <dd>
                              {(detail.checklist ?? []).map((e) => (
                                <p key={e.id}>
                                  {e.done ? "Concluído" : "Pendente"} ·{" "}
                                  {e.label}
                                </p>
                              ))}
                            </dd>
                            <dt>Checklist de testes</dt>
                            <dd>
                              {(detail.testChecklist ?? []).map((e) => (
                                <p key={e.id}>
                                  {e.done ? "Concluído" : "Pendente"} ·{" "}
                                  {e.label}
                                </p>
                              ))}
                            </dd>
                            <dt>Pendências</dt>
                            <dd>
                              {(detail.issues ?? []).map((e) => (
                                <p key={e.id}>
                                  {e.resolved ? "Resolvida" : "Aberta"} ·{" "}
                                  {e.text}
                                </p>
                              ))}
                            </dd>
                            <dt>Histórico</dt>
                            <dd>
                              {(detail.history ?? []).map((e) => (
                                <p key={e.id}>
                                  {new Date(e.at).toLocaleString("pt-BR", {
                                    timeZone: "America/Sao_Paulo",
                                  })}{" "}
                                  · {e.author}: {e.text}
                                </p>
                              ))}
                            </dd>
                          </dl>
                          <button
                            type="button"
                            className="secondary-button compact"
                            onClick={() => setSelected(item)}
                          >
                            Abrir cliente
                          </button>
                        </details>
                      </td>
                    </tr>
                  );
                })}
              </PaginatedItems>
            </tbody>
          </table>
          {!visible.length && (
            <p className="empty-state">Nenhum cliente encontrado.</p>
          )}
        </div>
      ) : (
        <>
          {dragNotice && (
            <p className="lia-kanban-notice" role="status">
              {dragNotice}
              <button
                type="button"
                aria-label="Fechar aviso"
                onClick={() => setDragNotice("")}
              >
                <X size={14} />
              </button>
            </p>
          )}
          <div
            className="standard-kanban lia-kanban"
            aria-label="Kanban do acompanhamento LIA"
          >
            {/* Validação não é coluna do kanban: tem a aba própria em lista. */}
            {liaStages
              .filter((column) => column.key !== "validation")
              .map((column) => {
                const columnItems = stageItems(column.key);
                return (
                  <section
                    key={column.key}
                    className={`standard-kanban-column lia-kanban-column${dropStage === column.key ? " drag-target" : ""}`}
                    aria-label={column.label}
                    style={
                      column.color
                        ? ({
                            "--stage-color": column.color,
                          } as React.CSSProperties)
                        : undefined
                    }
                    onDragOver={(event) => {
                      if (!dragging || !canDrag(dragging)) return;
                      event.preventDefault();
                      setDropStage(column.key);
                    }}
                    onDragLeave={(event) => {
                      if (
                        !event.currentTarget.contains(
                          event.relatedTarget as Node,
                        )
                      )
                        setDropStage((current) =>
                          current === column.key ? "" : current,
                        );
                    }}
                    onDrop={(event) => {
                      const id = readKanbanDrop(event, "lia");
                      const item = records.find((entry) => entry.id === id);
                      if (item) void moveDropped(item, column);
                      else setDropStage("");
                    }}
                  >
                    <header>
                      <strong>{column.label}</strong>
                      <span>{columnItems.length}</span>
                    </header>
                    {column.key === "completed" && canCreate && (
                      <button
                        type="button"
                        className="secondary-button compact lia-upload-completed"
                        onClick={() => setBulkOpen(true)}
                      >
                        <Upload size={15} /> Subir clientes
                      </button>
                    )}
                    <div className="lia-kanban-cards">
                      <PaginatedItems mode="kanban" label="cards">
                        {columnItems.map((item) => {
                          const d = parseDetail(item.description);
                          const responsible = employees.find(
                            (employee) => employee.displayName === item.owner,
                          );
                          const lastInteraction =
                            (d.history ?? []).at(-1)?.at ||
                            d.startDate ||
                            item.created_at;
                          const formState = liaCardFormState(
                            effectiveLiaFormRequests(requestsFor(item.id)),
                          );
                          return (
                            <article
                              data-reminder-entity-id={item.id}
                              className={`journey-card lia-card${dragging?.id === item.id ? " dragging" : ""}`}
                              key={item.id}
                              role="button"
                              tabIndex={0}
                              draggable={canDrag(item)}
                              onDragStart={(event) => {
                                setDragNotice("");
                                setDragging(item);
                                beginKanbanDrag(event, "lia", item.id);
                              }}
                              onDragEnd={() => {
                                endKanbanDrag();
                                setDragging(null);
                                setDropStage("");
                              }}
                              onKeyDown={(event) => {
                                if (event.target !== event.currentTarget)
                                  return;
                                if (
                                  event.key === "Enter" ||
                                  event.key === " "
                                ) {
                                  event.preventDefault();
                                  setSelected(item);
                                }
                              }}
                              onClick={() => {
                                if (!suppressKanbanClick()) setSelected(item);
                              }}
                            >
                              <div className="lia-card-heading">
                                <strong className="lia-card-title">
                                  {item.customer_name || item.title}
                                </strong>
                                <span
                                  className={`lia-card-form ${formState.tone}`}
                                  title={formState.title}
                                >
                                  {formState.label}
                                </span>
                              </div>
                              <div className="lia-card-labels">
                                <span className="lia-card-plan">
                                  {liaContractedPlan(d) ||
                                    "Plano não informado"}
                                </span>
                              </div>
                              <div className="lia-card-meta">
                                <span className="lia-card-id">
                                  ID{" "}
                                  {d.clientId ||
                                    item.customer_id ||
                                    item.id.slice(0, 6)}
                                </span>
                                <span
                                  className={`lia-card-idle${daysSince(lastInteraction) >= 5 ? " alert" : ""}`}
                                  title="Dias sem interação"
                                >
                                  <Clock3 size={12} />
                                  {daysSince(lastInteraction)} dia(s) sem
                                  interação
                                </span>
                              </div>
                              <footer>
                                <div className="lia-card-sector-value">
                                  <span className="lia-card-origin">
                                    {d.sector || "Origem não informada"}
                                  </span>
                                  <b title="Valor final da venda">
                                    {formatMoney(item.amount_cents)}
                                  </b>
                                </div>
                                <span
                                  className="lia-card-owner"
                                  data-collaborator-name={item.owner}
                                >
                                  <i
                                    style={
                                      responsible?.photoDataUrl
                                        ? {
                                            backgroundImage: `url("${responsible.photoDataUrl}")`,
                                          }
                                        : undefined
                                    }
                                  >
                                    {!responsible?.photoDataUrl && (
                                      <UserRound size={12} />
                                    )}
                                  </i>
                                  <span>
                                    <small>Responsável</small>
                                    <b>{item.owner || "Fila compartilhada"}</b>
                                  </span>
                                  <ChevronRight size={17} />
                                </span>
                              </footer>
                            </article>
                          );
                        })}
                      </PaginatedItems>
                      {!columnItems.length && (
                        <p className="lia-kanban-empty">
                          Nenhum cliente nesta etapa.
                        </p>
                      )}
                    </div>
                  </section>
                );
              })}
          </div>
        </>
      )}
      {selected && selectedDetail && (
        <div
          className="task-overlay task-side-overlay task-detail-overlay task-reference-overlay task-detail-workspace task-modern-reference"
          onMouseDown={(event) =>
            event.currentTarget === event.target && closeSelected()
          }
        >
          <div
            className="task-modal wide task-side-panel lia-task-panel"
            role="dialog"
            aria-modal="true"
            aria-label={`Acompanhamento LIA de ${selected.customer_name || selected.title}`}
            data-reminder-enhanced="true"
            data-detail-enhancement="disabled"
            data-reminder-source-module="lia"
            data-reminder-source-entity-id={selected.id}
            data-reminder-source-client-id={selectedDetail.clientId}
          >
            <header className="task-ideal-header" data-layout-owned="task">
              <div className="task-ideal-title">
                <span className="task-reference-title-icon">
                  <Bot size={24} />
                </span>
                <div>
                  <span className="eyebrow">ACOMPANHAMENTO LIA</span>
                  {renamingId === selected.id ? (
                    <input
                      className="lia-name-edit"
                      aria-label="Nome do cliente"
                      autoFocus
                      maxLength={120}
                      value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value)}
                      onBlur={() => void renameClient()}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          e.currentTarget.blur();
                        }
                        if (e.key === "Escape") {
                          e.stopPropagation();
                          setNameDraft("");
                          setRenamingId("");
                        }
                      }}
                    />
                  ) : (
                    <h2
                      title={
                        canEditClient
                          ? "Clique duas vezes para editar o nome"
                          : undefined
                      }
                      style={canEditClient ? { cursor: "text" } : undefined}
                      onDoubleClick={() => {
                        if (!canEditClient || busy) return;
                        setNameDraft(selected.customer_name || selected.title);
                        setRenamingId(selected.id);
                      }}
                    >
                      {selected.customer_name || selected.title}
                    </h2>
                  )}

                  <div className="task-header-meta-line">
                    <span className="task-title-accessories">
                      <span className="task-current-status">
                        <i />
                        {liaStageForStatus(selected.status, liaStages).label}
                      </span>
                    </span>
                    <p className="task-detail-subtitle">
                      ID{" "}
                      {selectedDetail.clientId ||
                        selected.customer_id ||
                        selected.id.slice(0, 6)}{" "}
                      ·{" "}
                      {daysSince(
                        selectedDetail.startDate || selected.created_at,
                      )}{" "}
                      dias
                    </p>
                  </div>
                </div>
              </div>
              <RecordCopyLink
                key={selected.id}
                module="lia"
                id={selected.id}
                className="copy-task-link card-copy-link"
              />
              <button
                type="button"
                className="task-ideal-close"
                aria-label="Fechar"
                onClick={closeSelected}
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
                      aria-label="Resumo do acompanhamento"
                    >
                      <div>
                        <dt>
                          <CircleDollarSign size={18} /> Valor final da venda
                        </dt>
                        <dd>{formatMoney(selected.amount_cents)}</dd>
                      </div>
                      <div>
                        <dt>
                          <Layers size={18} /> Plano LIA
                        </dt>
                        <dd>
                          {liaContractedPlan(selectedDetail) || "Não informado"}
                        </dd>
                      </div>
                      <div>
                        <dt>
                          <Target size={18} /> Origem
                        </dt>
                        <dd>{selectedDetail.sector || "Inserção manual"}</dd>
                      </div>
                      <div>
                        <dt>
                          <Phone size={18} /> WhatsApp
                        </dt>
                        <dd>
                          <div className="lia-whatsapp-copy">
                            <PhoneLink
                              phone={
                                parseDetail(selected.description).whatsapp ||
                                "Não informado"
                              }
                            />
                            {parseDetail(selected.description).whatsapp && (
                              <button
                                type="button"
                                className="icon-button"
                                aria-label={
                                  copiedPhone
                                    ? "Número copiado"
                                    : "Copiar número do WhatsApp"
                                }
                                onClick={() =>
                                  void copyPhone(
                                    parseDetail(selected.description).whatsapp!,
                                  )
                                }
                              >
                                {copiedPhone ? (
                                  <Check size={16} />
                                ) : (
                                  <Copy size={16} />
                                )}
                              </button>
                            )}
                          </div>
                        </dd>
                      </div>
                    </dl>
                  </div>
                  {copyError && (
                    <p className="form-error" role="alert">
                      {copyError}
                    </p>
                  )}
                  <SaleObservation text={selectedDetail.saleObservation} />
                  <LiaClientForms
                    key={`forms-${selected.id}`}
                    workItemId={selected.id}
                    clientName={selected.customer_name || selected.title}
                    requests={requestsFor(selected.id)}
                    canEdit={selectedCanEdit}
                    onRefresh={refreshForms}
                  />
                  {canViewValidation && selected.status === "Validacao" && (
                    <LiaValidationCard
                      key={`${selected.id}:${selected.owner}:${liaContractedPlan(parseDetail(selected.description))}:${Boolean(parseDetail(selected.description).validationConfirmedAt)}`}
                      owner={selected.owner}
                      plan={liaContractedPlan(
                        parseDetail(selected.description),
                      )}
                      employees={employees}
                      catalogs={catalogs}
                      busy={busy}
                      canAssign={canAssignValidation}
                      hasForm={requestsFor(selected.id).length > 0}
                      checked={Boolean(
                        parseDetail(selected.description).validationConfirmedAt,
                      )}
                      onCheck={(plan) => checkValidation(selected, plan)}
                      onAssign={(owner, plan) =>
                        confirmValidation(selected, owner, plan)
                      }
                    />
                  )}
                  {selectedCanEdit &&
                  (selected.status === "AguardandoKickoff" ||
                    selected.status === "KickoffAgendado" ||
                    liaStageForStatus(selected.status, liaStages).target ===
                      "KickoffAgendado") ? (
                    <LiaKickoff
                      item={selected}
                      detail={parseDetail(selected.description)}
                      agendaModule={agendaModule}
                      operate={operate}
                      onScheduled={(p) => scheduleKickoff(selected, p)}
                      onCompleted={(p) => completeKickoff(selected, p)}
                    />
                  ) : null}
                  {selectedCanEdit &&
                  selected.status === "ConfiguracaoInicial" ? (
                    <LiaChecklist
                      item={selected}
                      detail={parseDetail(selected.description)}
                      configuredItems={catalogs
                        .filter(
                          (entry) =>
                            entry.active &&
                            entry.catalog === "liaChecklistItem",
                        )
                        .map((entry) => entry.name)}
                      onUpdate={(p) =>
                        update(selected, p, "Checklist atualizado.")
                      }
                    />
                  ) : null}
                  {selectedCanEdit &&
                  ["EmTesteCliente", "EmAjustes"].includes(selected.status) ? (
                    <>
                      <LiaTestChecklist
                        detail={parseDetail(selected.description)}
                        configuredItems={catalogs
                          .filter(
                            (entry) =>
                              entry.active &&
                              [
                                "liaTestChecklistItem",
                                "liaChecklistItem",
                              ].includes(entry.catalog),
                          )
                          .map((entry) => entry.name)}
                        onUpdate={(p) =>
                          update(selected, p, "Checklist de testes atualizado.")
                        }
                      />
                      <LiaIssues
                        item={selected}
                        detail={parseDetail(selected.description)}
                        onUpdate={(p) =>
                          update(selected, p, "Teste atualizado.")
                        }
                      />
                    </>
                  ) : null}
                  {selected.status === "AguardandoAprovacao" && canEdit && (
                    <section className="journey-action-card lia-approval-actions">
                      <h3>Validação da LIA</h3>
                      <p>
                        A coordenação pode aprovar o avanço ou reprovar,
                        devolvendo para ajustes com o motivo registrado.
                      </p>
                      <div className="button-row">
                        <button
                          className="danger-button"
                          disabled={busy}
                          onClick={async () => {
                            const reason = prompt(
                              "Informe o motivo da reprovação",
                            );
                            if (!reason?.trim()) return;
                            const detail = parseDetail(selected.description);
                            const saved = await update(
                              selected,
                              {
                                history: [
                                  ...(detail.history ?? []),
                                  {
                                    id: crypto.randomUUID(),
                                    text: `Reprovado pela coordenação: ${reason.trim()}`,
                                    at: new Date().toISOString(),
                                    author: currentUser,
                                  },
                                ],
                              },
                              "Reprovação registrada.",
                            );
                            if (saved)
                              await status(
                                { ...selected, version: selected.version + 1 },
                                "EmAjustes",
                                selected.version + 1,
                              );
                          }}
                        >
                          <X size={15} /> Reprovar
                        </button>
                        <button
                          className="primary-button"
                          disabled={busy}
                          onClick={() =>
                            void status(selected, "ConfigurandoCRC")
                          }
                        >
                          <Check size={15} /> Aprovar
                        </button>
                      </div>
                    </section>
                  )}
                  {selected.status === "AcompanhamentoFinal" && (
                    <section className="journey-action-card">
                      <h3>Acompanhamento Final</h3>
                      <p>
                        {finalDays} de {LIA_FINAL_FOLLOWUP_DAYS} dias de
                        observação.
                      </p>
                    </section>
                  )}
                  {selected.status === "ConferenciaFinal" && (
                    <LiaFinalConference
                      key={`conference-${selected.id}`}
                      busy={busy}
                      canReview={canReviewConference}
                      onDecision={(approved, reason) =>
                        status(
                          selected,
                          approved ? "Concluida" : "AcompanhamentoFinal",
                          selected.version,
                          reason,
                        )
                      }
                    />
                  )}

                  <LiaInteractionPanel
                    key={selected.id}
                    entries={selectedDetail.history ?? []}
                    currentUserName={currentUser}
                    comment={comment}
                    onCommentChange={setComment}
                    onPublish={() => void addComment()}
                    canComment={selectedCanEdit}
                    disabled={busy}
                  />
                </main>
                <aside className="task-detail-side-column">
                  <section className="task-actions-panel">
                    <header>
                      <h3>
                        <Settings size={19} /> Gestão do acompanhamento
                      </h3>
                      <RecordOptionsMenu
                        label=""
                        name="Opções do acompanhamento LIA"
                      >
                        <RecordContextActions
                          context={{
                            module: "lia",
                            entityId: selected.id,
                            clientId: parseDetail(selected.description)
                              .clientId,
                            customerName:
                              selected.customer_name || selected.title,
                            title: selected.title,
                          }}
                        />
                        {onOpenCancellations && (
                          <button type="button" onClick={onOpenCancellations}>
                            <CircleX size={18} />
                            Cancelamento
                          </button>
                        )}

                        {canEditClient && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setEditingClient(true)}
                          >
                            <Pencil size={18} />
                            Editar
                          </button>
                        )}
                        {canEdit && selectedCanEdit && (
                          <button
                            type="button"
                            className="danger-action"
                            disabled={busy || deleteLocked}
                            title={
                              deleteLocked
                                ? "Somente coordenadores podem excluir cards com formulário preenchido"
                                : undefined
                            }
                            onClick={() =>
                              operate(
                                { action: "deleteWorkItem", id: selected.id },
                                "Acompanhamento excluído.",
                              ).then((result) => {
                                if (result) closeSelected();
                              })
                            }
                          >
                            <Trash2 size={18} />
                            Excluir
                          </button>
                        )}
                      </RecordOptionsMenu>
                    </header>
                    <div className="task-action-fields">
                      <label>
                        <span>Etapa</span>
                        <select
                          aria-label="Alterar etapa LIA"
                          value={
                            liaStageForStatus(selected.status, liaStages).key
                          }
                          disabled={
                            busy ||
                            !selectedCanEdit ||
                            selected.status === "Validacao"
                          }
                          onChange={(event) => {
                            const target = liaStages.find(
                              (entry) => entry.key === event.target.value,
                            );
                            if (target) void status(selected, target.target);
                          }}
                        >
                          {liaStages.map((entry) => (
                            <option value={entry.key} key={entry.key}>
                              {entry.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                    {selectedCanEdit && nextStatus[selected.status] && (
                      <button
                        type="button"
                        disabled={busy}
                        className="primary-button lia-advance-button"
                        onClick={() =>
                          status(selected, nextStatus[selected.status])
                        }
                      >
                        <Check size={16} />
                        {selected.status === "AcompanhamentoFinal"
                          ? "Enviar para conferência"
                          : "Avançar etapa"}
                      </button>
                    )}
                    <div className="lia-side-owner">
                      <span>Responsável</span>
                      <div>
                        <strong
                          data-collaborator-name={selected.owner}
                          title={selected.owner}
                        >
                          {selected.owner || "Fila compartilhada"}
                        </strong>
                        {canReassign && (
                          <button
                            type="button"
                            className="icon-button"
                            aria-label="Alterar responsável LIA"
                            title="Alterar responsável"
                            onClick={() => setChangingOwner(true)}
                          >
                            <Pencil size={15} />
                          </button>
                        )}
                      </div>
                    </div>
                    {selectedDetail.validationConfirmedAt && (
                      <p className="lia-side-stamp">
                        Conferido por {selectedDetail.validationConfirmedBy} ·{" "}
                        {commentTime(selectedDetail.validationConfirmedAt)}
                      </p>
                    )}
                  </section>
                </aside>
              </div>
            </div>
          </div>
        </div>
      )}
      {editingClient && selected && canEditClient && (
        <LiaClientEditModal
          key={selected.id}
          initial={{
            name: selected.customer_name || selected.title,
            owner: selected.owner,
            whatsapp: parseDetail(selected.description).whatsapp || "",
            liaPlan: liaContractedPlan(parseDetail(selected.description)),
            origin: parseDetail(selected.description).sector || "",
          }}
          employees={employees}
          catalogs={catalogs}
          busy={busy}
          canChangeOwner={canReassign}
          onClose={() => setEditingClient(false)}
          onSave={saveClient}
        />
      )}
      {changingOwner && selected && canReassign && (
        <LiaResponsibleModal
          owner={selected.owner}
          employees={employees}
          busy={busy}
          onClose={() => setChangingOwner(false)}
          onSave={changeOwner}
        />
      )}
      {(creating || bulkOpen) && (
        <LiaClientEntryModal
          employees={employees}
          catalogs={catalogs}
          currentUser={currentUser}
          busy={busy}
          completed={bulkOpen}
          onClose={() => {
            setCreating(false);
            setBulkOpen(false);
          }}
          onSave={(payload) =>
            operate(
              payload,
              bulkOpen
                ? "Cliente concluído importado."
                : "Cliente inserido para validação.",
            )
          }
        />
      )}
    </section>
  );
}

function LiaKickoff({
  item,
  detail,
  agendaModule,
  operate,
  onScheduled,
  onCompleted,
}: {
  item: Item;
  detail: Detail;
  agendaModule?: AgendaModuleData | null;
  operate: Operation;
  onScheduled: (p: Partial<Detail>) => Promise<boolean>;
  onCompleted: (p: Partial<Detail>) => Promise<boolean>;
}) {
  const [date, setDate] = useState(detail.kickoffDate || "");
  const [time, setTime] = useState(detail.kickoffTime || "");
  const [link, setLink] = useState(detail.kickoffReadUrl || "");
  const [scheduleOpen, setScheduleOpen] = useState(false);
  async function schedule(typeId: string) {
    if (!date || !time) return;
    const normalize = (v: string) =>
      v
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
    const calendar =
      agendaModule?.calendars.find(
        (v) =>
          v.active &&
          /lia|ativacao/.test(normalize(`${v.name} ${v.departmentName}`)),
      ) ?? agendaModule?.calendars.find((v) => v.active);
    const type = agendaModule?.types.find(
      (type) => type.active && type.id === typeId,
    );
    const statusValue =
      agendaModule?.statuses.find(
        (v) => v.active && /agend|pendente/.test(normalize(v.name)),
      ) ?? agendaModule?.statuses.find((v) => v.active);
    const responsible =
      agendaModule?.collaborators.find(
        (v) =>
          v.name === item.owner &&
          Boolean(calendar && v.agendaIds?.includes(calendar.id)),
      ) ??
      agendaModule?.collaborators.find((v) =>
        Boolean(calendar && v.agendaIds?.includes(calendar.id)),
      );
    if (!calendar || !type || !statusValue || !responsible) {
      alert(
        "Configure uma agenda, tipo, status e responsável ativos para a LIA.",
      );
      return;
    }
    const startsAt = new Date(`${date}T${time}:00`).toISOString();
    const endsAt = new Date(
      new Date(startsAt).getTime() + 60 * 60 * 1000,
    ).toISOString();
    const created = await operate(
      {
        action: "createAgendaCommitment",
        agendaId: calendar.id,
        agendaTypeId: type.id,
        agendaStatusId: statusValue.id,
        responsibleUserId: responsible.id,
        title: `Kick Off LIA - ID: ${detail.clientId || item.customer_id || item.id.slice(0, 6)}`,
        description: `Kick off do acompanhamento LIA de ${item.customer_name || item.title}`,
        startsAt,
        endsAt,
        participantUserIds: [],
        recurrence: "none",
      },
      "Kick off agendado e incluído na agenda.",
    );
    if (created) {
      const saved = await onScheduled({ kickoffDate: date, kickoffTime: time });
      if (saved) setScheduleOpen(false);
    }
  }
  async function complete() {
    await onCompleted({
      kickoffDate: date,
      kickoffTime: time,
      kickoffReadUrl: link,
      history: [
        ...(detail.history ?? []),
        {
          id: crypto.randomUUID(),
          text: `Kick off realizado${link ? `. Read: ${link}` : ""}.`,
          at: new Date().toISOString(),
          author: item.owner || "Responsável",
        },
      ],
    });
  }
  return (
    <>
      <section className="journey-action-card">
        <h3>Kick off</h3>
        <p>
          Registre o agendamento e, após a reunião, preserve o link do Read.
        </p>
        <div className="field-grid">
          <label>
            Data
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <label>
            Horário
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
            />
          </label>
        </div>
        <label>
          Link do Read (opcional)
          <input
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="https://app.read.ai/..."
          />
        </label>
        <div className="button-row">
          <button
            className="secondary-button compact"
            disabled={!date || !time}
            onClick={() => setScheduleOpen(true)}
          >
            Agendar na agenda
          </button>
          <button
            className="primary-button compact"
            disabled={!date || !time}
            onClick={() => void complete()}
          >
            Marcar realizado
          </button>
        </div>
      </section>
      {scheduleOpen && (
        <AgendaTypeSelectionModal
          types={agendaModule?.types ?? []}
          busy={false}
          onClose={() => setScheduleOpen(false)}
          onSave={schedule}
        />
      )}
    </>
  );
}
function LiaChecklist({
  detail,
  configuredItems,
  onUpdate,
}: {
  item: Item;
  detail: Detail;
  configuredItems?: string[];
  onUpdate: (p: Partial<Detail>) => void;
}) {
  const [manual, setManual] = useState("");
  const base = detail.checklist?.length
    ? detail.checklist
    : (configuredItems ?? []).map((label, i) => ({
        id: String(i),
        label,
        done: false,
      }));
  const add = () => {
    if (!manual.trim()) return;
    onUpdate({
      checklist: [
        ...base,
        { id: crypto.randomUUID(), label: manual.trim(), done: false },
      ],
    });
    setManual("");
  };
  return (
    <section className="journey-action-card">
      <h3>Checklist de configuração inicial</h3>
      <p>
        Use os modelos cadastrados nas configurações ou inclua itens manuais
        para este cliente.
      </p>
      <div className="inline-add">
        <input
          value={manual}
          onChange={(e) => setManual(e.target.value)}
          placeholder="Adicionar item manualmente"
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              add();
            }
          }}
        />
        <button type="button" onClick={add} disabled={!manual.trim()}>
          <Plus size={16} />
        </button>
      </div>
      <div className="check-list">
        {base.map((x, i) => (
          <label key={x.id}>
            <input
              type="checkbox"
              checked={x.done}
              onChange={() =>
                onUpdate({
                  checklist: base.map((v, j) =>
                    j === i ? { ...v, done: !v.done } : v,
                  ),
                })
              }
            />
            <span>{x.label}</span>
          </label>
        ))}
      </div>
    </section>
  );
}
function LiaTestChecklist({
  detail,
  configuredItems,
  onUpdate,
}: {
  detail: Detail;
  configuredItems?: string[];
  onUpdate: (p: Partial<Detail>) => void;
}) {
  const [manual, setManual] = useState("");
  const entries = detail.testChecklist?.length
    ? detail.testChecklist
    : [...new Set(configuredItems ?? [])].map((label, index) => ({
        id: `test-${index}`,
        label,
        done: false,
      }));
  const add = () => {
    const label = manual.trim();
    if (!label) return;
    onUpdate({
      testChecklist: [
        ...entries,
        { id: crypto.randomUUID(), label, done: false },
      ],
    });
    setManual("");
  };
  return (
    <section className="journey-action-card lia-test-checklist">
      <header>
        <div>
          <span className="eyebrow">VALIDAÇÃO DE TESTES</span>
          <h3>Checklist de conclusão</h3>
          <p>
            Confirme os cenários de teste antes de encaminhar a implantação.
          </p>
        </div>
        <b>
          {entries.filter((entry) => entry.done).length}/{entries.length}
        </b>
      </header>
      <div className="inline-add">
        <input
          value={manual}
          onChange={(event) => setManual(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              add();
            }
          }}
          placeholder="Adicionar cenário de teste"
        />
        <button type="button" onClick={add} disabled={!manual.trim()}>
          <Plus size={16} /> Adicionar
        </button>
      </div>
      <div className="check-list">
        {entries.map((entry, index) => (
          <label className={entry.done ? "done" : ""} key={entry.id}>
            <input
              type="checkbox"
              checked={entry.done}
              onChange={() =>
                onUpdate({
                  testChecklist: entries.map((current, currentIndex) =>
                    currentIndex === index
                      ? { ...current, done: !current.done }
                      : current,
                  ),
                })
              }
            />
            <span>{entry.label}</span>
            <button
              type="button"
              aria-label={`Excluir ${entry.label}`}
              onClick={(event) => {
                event.preventDefault();
                onUpdate({
                  testChecklist: entries.filter(
                    (current) => current.id !== entry.id,
                  ),
                });
              }}
            >
              <Trash2 size={14} />
            </button>
          </label>
        ))}
      </div>
    </section>
  );
}
function LiaIssues({
  detail,
  onUpdate,
}: {
  item: Item;
  detail: Detail;
  onUpdate: (p: Partial<Detail>) => void;
}) {
  const [text, setText] = useState("");
  const issues = detail.issues ?? [];
  return (
    <section className="journey-action-card">
      <h3>Testes do cliente · 7 dias</h3>
      <div className="inline-add">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Descreva um erro ou validação"
        />
        <button
          onClick={() => {
            if (text.trim()) {
              onUpdate({
                issues: [
                  ...issues,
                  {
                    id: crypto.randomUUID(),
                    text: text.trim(),
                    resolved: false,
                  },
                ],
              });
              setText("");
            }
          }}
        >
          <Plus />
        </button>
      </div>
      {issues.map((x, i) => (
        <label className="issue-row" key={x.id}>
          <input
            type="checkbox"
            checked={x.resolved}
            onChange={() =>
              onUpdate({
                issues: issues.map((v, j) =>
                  j === i ? { ...v, resolved: !v.resolved } : v,
                ),
              })
            }
          />
          <span className={x.resolved ? "done" : ""}>{x.text}</span>
          <b>{x.resolved ? "Ajustado" : "Em aberto"}</b>
        </label>
      ))}
    </section>
  );
}

export function MarketingManagementModule({
  items,
  employees,
  currentUser,
  canEdit,
  busy,
  operate,
  onOpenSettings,
}: CommonProps) {
  const stages = [
    "Recebida",
    "Em planejamento",
    "Em produção",
    "Em revisão",
    "Concluída",
  ];
  const records = items.filter((i) => i.module === "marketing");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Item | null>(null);
  const [create, setCreate] = useState(false);
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [comment, setComment] = useState("");
  async function saveDetail(item: Item, d: Detail, msg: string) {
    await operate(mergeDetail(item, d), msg);
    setSelected({ ...item, description: JSON.stringify(d) });
  }
  return (
    <section className="journey-module task-visual-standard">
      <header className="journey-page-head module-page-header">
        <div className="module-page-title">
          <span className="module-page-title-icon">
            <CalendarDays size={21} />
          </span>
          <span className="module-page-copy">
            <p className="eyebrow">OPERAÇÃO · MARKETING</p>
            <h1>Gestão de Marketing</h1>
            <p>Solicitações dos setores organizadas em um fluxo visual.</p>
          </span>
        </div>
        <div className="button-row module-page-actions">
          <button className="icon-button" onClick={onOpenSettings}>
            <Settings size={18} />
          </button>
          <button className="primary-button" onClick={() => setCreate(true)}>
            <Plus size={17} />
            Nova solicitação
          </button>
        </div>
      </header>
      <div className="journey-filterbar">
        <label>
          <Search />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Pesquisar solicitação ou setor"
          />
        </label>
        <strong>{records.length} solicitação(ões)</strong>
      </div>
      <div className="standard-kanban">
        {stages.map((stage) => (
          <section className="standard-kanban-column" key={stage}>
            <header>
              <strong>{stage}</strong>
              <span>{records.filter((i) => i.status === stage).length}</span>
            </header>
            <PaginatedItems mode="kanban" label="cards">
              {records
                .filter(
                  (i) =>
                    i.status === stage &&
                    (!query ||
                      `${i.title} ${i.team}`
                        .toLowerCase()
                        .includes(query.toLowerCase())),
                )
                .map((i) => (
                  <article
                    data-reminder-entity-id={i.id}
                    className="standard-card"
                    onClick={() => setSelected(i)}
                    key={i.id}
                  >
                    <small>{i.record_type}</small>
                    <h3>{i.title}</h3>
                    <p>{parseDetail(i.description).sector || i.team}</p>
                    <footer>
                      <span>{i.owner || "Fila compartilhada"}</span>
                      <ChevronRight />
                    </footer>
                  </article>
                ))}
            </PaginatedItems>
          </section>
        ))}
      </div>
      {create && (
        <div className="modal-backdrop">
          <form
            className="standard-modal"
            onSubmit={async (e) => {
              e.preventDefault();
              await operate(
                {
                  action: "createWorkItem",
                  module: "marketing",
                  recordType: "Solicitação",
                  title,
                  owner: currentUser,
                  team: "Marketing",
                  priority: "P3",
                  amountCents: 0,
                  description: JSON.stringify({
                    kind: "marketingRequest",
                    startDate: new Date().toISOString(),
                    history: [],
                    checklist: [],
                    summary,
                  }),
                },
                "Solicitação criada.",
              );
              setCreate(false);
              setTitle("");
              setSummary("");
            }}
          >
            <header>
              <div>
                <p className="eyebrow">MARKETING</p>
                <h2>Nova solicitação</h2>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={() => setCreate(false)}
              >
                <X />
              </button>
            </header>
            <label>
              Título
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>
            <label>
              Resumo
              <textarea
                required
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
              />
            </label>
            <footer>
              <button
                type="button"
                className="secondary-button"
                onClick={() => setCreate(false)}
              >
                Cancelar
              </button>
              <button className="primary-button">Criar solicitação</button>
            </footer>
          </form>
        </div>
      )}
      {selected && (
        <div className="drawer-backdrop" onMouseDown={() => setSelected(null)}>
          <aside
            className="journey-drawer"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <header>
              <div>
                <p className="eyebrow">GESTÃO DE MARKETING</p>
                <h2>{selected.title}</h2>
              </div>
              <button className="icon-button" onClick={() => setSelected(null)}>
                <X />
              </button>
            </header>
            <div className="journey-drawer-body">
              <section className="journey-action-card">
                <label>
                  Etapa
                  <select
                    value={selected.status}
                    onChange={(e) =>
                      operate(
                        {
                          action: "moveWorkItem",
                          id: selected.id,
                          status: e.target.value,
                        },
                        "Etapa atualizada.",
                      ).then(() =>
                        setSelected({ ...selected, status: e.target.value }),
                      )
                    }
                  >
                    {stages.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
              </section>
              <LiaChecklist
                item={selected}
                detail={parseDetail(selected.description)}
                onUpdate={(p) =>
                  saveDetail(
                    selected,
                    { ...parseDetail(selected.description), ...p },
                    "Checklist atualizado.",
                  )
                }
              />
              <section
                data-comment-composer="true"
                className="journey-comments"
              >
                <h3>Comentários</h3>
                <CommentInput
                  disabled={busy}
                  data-comment-input="true"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                />
                <button
                  className="primary-button compact"
                  disabled={busy || !comment.trim()}
                  onClick={() => {
                    const d = parseDetail(selected.description);
                    saveDetail(
                      selected,
                      {
                        ...d,
                        history: [
                          ...(d.history ?? []),
                          {
                            type: "Comentário",
                            id: crypto.randomUUID(),
                            text: comment,
                            at: new Date().toISOString(),
                            author: currentUser,
                          },
                        ],
                      },
                      "",
                    );
                    setComment("");
                  }}
                >
                  Comentar
                </button>
              </section>
            </div>
            <footer>
              {canEdit && (
                <>
                  <button
                    className="secondary-button compact"
                    onClick={() => {
                      const nextTitle = prompt(
                        "Título da solicitação",
                        selected.title,
                      );
                      if (!nextTitle?.trim()) return;
                      const current = parseDetail(selected.description);
                      const nextSummary =
                        prompt(
                          "Resumo da solicitação",
                          String(
                            (current as Detail & { summary?: string })
                              .summary ?? "",
                          ),
                        ) ??
                        String(
                          (current as Detail & { summary?: string }).summary ??
                            "",
                        );
                      operate(
                        {
                          action: "updateWorkItem",
                          requireConfirmation: true,
                          id: selected.id,
                          title: nextTitle.trim(),
                          owner: selected.owner,
                          customerName: selected.customer_name,
                          amountCents: selected.amount_cents,
                          version: selected.version,
                          description: JSON.stringify({
                            ...current,
                            summary: nextSummary,
                          }),
                        },
                        "Solicitação atualizada.",
                      ).then((result) => {
                        if (result)
                          setSelected({
                            ...selected,
                            title: nextTitle.trim(),
                            description: JSON.stringify({
                              ...current,
                              summary: nextSummary,
                            }),
                          });
                      });
                    }}
                  >
                    <Pencil size={15} />
                    Editar
                  </button>
                  <button
                    className="danger-button compact"
                    onClick={() =>
                      operate(
                        { action: "deleteWorkItem", id: selected.id },
                        "Solicitação excluída.",
                      ).then((result) => {
                        if (result) setSelected(null);
                      })
                    }
                  >
                    <Trash2 size={15} />
                    Excluir
                  </button>
                </>
              )}
            </footer>
          </aside>
        </div>
      )}
    </section>
  );
}
