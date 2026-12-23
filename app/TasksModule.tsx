"use client";
import { cardMovedMessage } from "@/lib/task-quick-notice";
import DateRangeFilter from "@/app/DateRangeFilter";
import { taskVisibleInPeriod } from "@/lib/task-visibility";
import PaginatedItems from "@/app/PaginatedItems";
import { DEFAULT_PAGE_SIZE } from "@/lib/pagination";
import { fetchRecordPage } from "@/lib/record-pages";
import FilePreview from "@/app/FilePreview";
import RecordOptionsMenu from "@/app/RecordOptionsMenu";

import "./task-search-filters.css";
import "./task-detail-workspace.css";
import "./task-detail-compact.css";
import {
  taskDeliveryDate,
  taskPriorityRequest,
  canRequestTaskPriority,
} from "@/lib/task-details";
import { canInteractWithTask } from "@/lib/task-interaction";
import { LinkedDevelopmentDrawer } from "@/app/DevelopmentModule";
import { desktopWhatsappUrl } from "@/lib/whatsapp";
import PhoneLink, { PhoneInput } from "@/app/PhoneLink";
import CommentInput, { CommentContent } from "@/app/CommentInput";
import CommentEditor from "@/app/CommentEditor";
import FormattedText from "@/app/FormattedText";
import { openAgendaComposer, openReminderComposer } from "@/app/ReminderAction";
import { BaseAccessButton } from "@/app/BaseAccess";
import DepartmentApproverFields from "@/app/DepartmentApproverFields";

import { beginKanbanDrag, readKanbanDrop } from "@/lib/kanban-drag";
import {
  canDragTask,
  canMoveTask,
  isTaskApprovalStatus,
} from "@/lib/task-movement";
import { taskAssignmentAccess } from "@/lib/task-assignment";

import SearchablePeopleSelect from "@/app/SearchablePeopleSelect";

import { useReminderFilter } from "@/app/ReminderFilters";

import {
  ClipboardList,
  Info,
  FileSpreadsheet,
  Layers,
  Flag,
  Network,
  Send,
  ChevronDown,
  Bell,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleDot,
  Clipboard,
  Clock3,
  Columns3,
  Code2,
  FileText,
  History,
  List,
  MessageSquareText,
  Paperclip,
  Pencil,
  Plus,
  Search,
  Power,
  RotateCcw,
  Rocket,
  Settings,
  Tag,
  Smile,
  UploadCloud,
  Trash2,
  UserRound,
  UsersRound,
  X,
} from "lucide-react";
import { createPortal } from "react-dom";
import {
  createContext,
  FormEvent,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import MediaUploadField from "@/app/MediaUploadField";
import CheckboxMultiSelect from "@/app/CheckboxMultiSelect";
import TaskClientNoticeModal from "@/app/TaskClientNoticeModal";
import TaskTransferModal from "@/app/TaskTransferModal";
import {
  availableTaskDepartments,
  taskAssigneesForDepartment,
  taskViewingDepartments,
  initialTaskStatuses,
  taskInitialSelection,
  taskTypesForDepartment,
} from "@/lib/task-catalogs";
import { taskUploadBatches } from "@/lib/task-upload";

export type TaskModuleData = {
  tasks: CorporateTask[];
  departments: Department[];
  types: TaskType[];
  priorities: Priority[];
  statuses: Status[];
  slaPolicies: Sla[];
  collaborators: Collaborator[];
  notifications: Notification[];
  canManageDevelopment?: boolean;
  canEditDevelopment?: boolean;
  isBoardIndex?: boolean;
};
export type CatalogSection =
  | "departments"
  | "types"
  | "priorities"
  | "statuses"
  | "kanban"
  | "sla"
  | "people";

const TaskCatalogActions = createContext<{
  remove: (catalog: string, id: string, label: string) => Promise<void>;
  toggle: (catalog: string, id: string, label: string) => Promise<void>;
} | null>(null);

const developmentStageLabel = (task: { developmentStage?: string }) =>
  `Desenvolvimento · ${task.developmentStage}`;

// Versões cadastradas em Desenvolvimento (itens de TI marcados como developmentRelease).
// As concluídas não recebem mais tarefas.
const developmentReleasesOf = (items: LinkedDevelopmentItem[]) =>
  items.filter((item) => {
    try {
      const detail = JSON.parse(item.description || "{}");
      return (
        detail?.kind === "developmentRelease" && detail.status !== "Concluída"
      );
    } catch {
      return false;
    }
  });

const mergeSelectedFiles = (current: File[], incoming: File[]) => {
  const files = [...current];
  for (const file of incoming)
    if (
      !files.some(
        (entry) =>
          entry.name === file.name &&
          entry.size === file.size &&
          entry.lastModified === file.lastModified,
      )
    )
      files.push(file);
  return files;
};

type CorporateTask = {
  id: string;
  number: number;
  protocol: string;
  title: string;
  description: string;
  typeId: string;
  typeName: string;
  priorityId: string;
  priorityName: string;
  priorityColor: string;
  statusId: string;
  statusName: string;
  slaPolicyId: string | null;
  sourceDepartmentId: string;
  currentDepartmentId: string;
  departmentName: string;
  creatorUserId: string;
  creatorName: string;
  assigneeUserId: string | null;
  assigneeName: string;
  customerId: string | null;
  customerCode: string;
  customerName: string;
  clientWhatsApp: string;
  clientNotificationState: string;
  clientNotificationRequestedAt: string | null;
  clientNotifiedAt: string | null;
  externalLink: string;
  internalNotes: string;
  dueAt: string | null;
  slaDueAt: string | null;
  slaState: string;
  completedAt: string | null;
  cancelled: boolean;
  cancellationRequest: boolean;
  version: number;
  canModify: boolean;
  createdAt: string;
  updatedAt: string;
  comments: TaskComment[];
  history: TaskHistory[];
  attachments: Array<{
    id: string;
    fileName: string;
    url: string;
    sizeBytes?: number;
    uploadedByUserId?: string;
    createdAt: string;
  }>;
  participantUserIds: string[];
  approverUserId?: string | null;
  isDevelopment?: boolean;
  developmentStage?: string;
  developmentVersionId?: string | null;
};
type Department = {
  approverUserId?: string | null;
  id: string;
  name: string;
  description: string;
  active: boolean;
  requiresAssigneeOnTransfer: boolean;
  coordinatorUserIds: string[];
};
type Priority = {
  id: string;
  name: string;
  severityOrder: number;
  color: string;
  defaultDueMinutes: number | null;
  active: boolean;
};
type Status = {
  id: string;
  name: string;
  departmentId: string | null;
  displayOrder: number;
  kanbanColumn: string;
  isInitial: boolean;
  isFinal: boolean;
  acceptsNewTasks: boolean;
  manualMovement: boolean;
  requiresJustification: boolean;
  active: boolean;
};
type TaskType = {
  id: string;
  name: string;
  description: string;
  defaultPriorityId: string | null;
  defaultSlaPolicyId: string | null;
  initialStatusId: string;
  departmentIds: string[];
  allowedStatusIds: string[];
  active: boolean;
};
type Sla = {
  id: string;
  name: string;
  departmentId: string;
  taskTypeId: string | null;
  priorityId: string | null;
  firstResponseMinutes: number;
  serviceStartMinutes: number;
  completionMinutes: number;
  businessDays: number[];
  businessStart: string;
  businessEnd: string;
  alertBeforeMinutes: number;
  escalationMinutes: number;
  recalculateOnTransfer: boolean;
  pauseStatusIds: string[];
  active: boolean;
};
type Collaborator = {
  id: string;
  name: string;
  email: string;
  phone: string;
  jobTitle: string;
  photoDataUrl: string;
  active: boolean;
  departmentIds: string[];
  coordinatorDepartmentIds: string[];
};
type Notification = {
  id: string;
  taskId: string;
  taskNumber: number;
  eventType: string;
  message: string;
  read: boolean;
  createdAt: string;
};
type TaskComment = {
  id: string;
  authorUserId: string;
  authorName: string;
  body: string;
  internal: boolean;
  createdAt: string;
  attachments: Array<{
    id: string;
    commentId: string | null;
    fileName: string;
    url: string;
    sizeBytes?: number;
    uploadedByUserId?: string;
    createdAt: string;
  }>;
};
type TaskHistory = {
  id: string;
  eventType: string;
  summary: string;
  actorName: string;
  previousValue: string;
  newValue: string;
  source: string;
  justification: string;
  createdAt: string;
};

export type CustomerOption = {
  id: string;
  trade_name: string;
  legal_name?: string;
  document_masked?: string;
};

const publicCustomerCode = (customer?: CustomerOption) => {
  const digits = customer?.document_masked?.replace(/\D/g, "") ?? "";
  return digits.length === 6 ? digits : "";
};

type LinkedDevelopmentItem = {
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
  created_at: string;
  updated_at: string;
};
type Props = {
  linkedDevelopmentItems?: LinkedDevelopmentItem[];
  module: TaskModuleData;
  customers: CustomerOption[];
  user: {
    email: string;
    displayName: string;
    role: string;
    department: string;
    isCoordinator: boolean;
  };
  canCreate: boolean;
  canEdit: boolean;
  canManage: boolean;
  canRemind?: boolean;
  canSchedule?: boolean;
  capabilities: string[];
  busy: boolean;
  month: string;
  onMonthChange: (month: string) => void;
  onClearPeriod: () => void;
  operate: (
    payload: Record<string, unknown>,
    success: string,
  ) => Promise<{ id?: string; createdProtocol?: string } | false>;
  onSendToDevelopment: (
    task: CorporateTask,
    options: { versionId: string; assigneeUserId?: string },
  ) => Promise<{ id?: string; createdProtocol?: string } | false>;
  uploadAttachments: (
    taskId: string,
    files: File[],
    commentId?: string,
    onUploaded?: (files: File[]) => void,
  ) => Promise<boolean>;
  deleteAttachment: (attachmentId: string) => Promise<boolean>;
  onOpenSettings: () => void;
};

const dt = (value?: string | null) =>
  value
    ? new Intl.DateTimeFormat("pt-BR", {
        dateStyle: "short",
        timeStyle: "short",
      }).format(new Date(value))
    : "—";

function TaskDeliveryDeadline({
  task,
  compact = false,
}: {
  task: Pick<CorporateTask, "dueAt" | "slaDueAt">;
  compact?: boolean;
}) {
  const value = taskDeliveryDate(task);
  const date = value ? new Date(value) : null;
  const valid = date !== null && Number.isFinite(date.getTime());
  const full = valid ? dt(value) : "Não definido";
  const label =
    valid && compact
      ? new Intl.DateTimeFormat("pt-BR", {
          day: "2-digit",
          month: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
        }).format(date)
      : full;
  return (
    <span
      className={`task-delivery-deadline${compact ? " compact" : ""}`}
      title={`Prazo de entrega: ${full}`}
      aria-label={`Prazo de entrega: ${full}`}
    >
      <CalendarDays size={14} />
      <span>
        {compact ? "Entrega: " : "Prazo de entrega: "}
        {valid ? <time dateTime={value!}>{label}</time> : "Não definido"}
      </span>
    </span>
  );
}

export default function TasksModule({
  linkedDevelopmentItems = [],
  module,
  customers,
  user,
  canCreate,
  canEdit,
  canManage,
  canRemind = false,
  canSchedule = false,
  capabilities,
  busy,
  month,
  onMonthChange,
  onClearPeriod,
  operate,
  onSendToDevelopment,
  uploadAttachments,
  deleteAttachment,
  onOpenSettings,
}: Props) {
  const [view, setView] = useState<"kanban" | "list">("kanban");
  const [query, setQuery] = useState("");
  const [department, setDepartment] = useState<string>();
  const [priority, setPriority] = useState("");
  const [taskType, setTaskType] = useState("");
  const [assignee, setAssignee] = useState<string>();
  const [onlyMine, setOnlyMine] = useState(false);
  const [onlyPriority, setOnlyPriority] = useState(false);
  const [approvalFilter, setApprovalFilter] = useState("");
  const [clientNotice, setClientNotice] = useState("Todos");
  const filterResultsRef = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<CorporateTask | null>(null);
  const [movingTask, setMovingTask] = useState<CorporateTask | null>(null);
  const [lastMovedTaskId, setLastMovedTaskId] = useState("");
  const [editRequested, setEditRequested] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createdTaskPendingUpload, setCreatedTaskPendingUpload] = useState<{
    id?: string;
    createdProtocol?: string;
  } | null>(null);
  const [createdProtocol, setCreatedProtocol] = useState("");
  const reminderFilter = useReminderFilter("tasks");
  const has = (capability: string) =>
    canManage || capabilities.includes(capability);
  const currentCollaborator = module.collaborators.find(
    (item) => item.email.toLowerCase() === user.email.toLowerCase(),
  );
  const movementAccessFor = (task: CorporateTask) => ({
    directComplete:
      task.assigneeUserId === currentCollaborator?.id &&
      Boolean(
        currentCollaborator &&
        (task.approverUserId === currentCollaborator.id ||
          currentCollaborator.coordinatorDepartmentIds.some(
            (id) =>
              id === task.currentDepartmentId || id === task.sourceDepartmentId,
          )),
      ),
    userId: currentCollaborator?.id,
    canEdit,
    canManage,
    changeStatus: has("changeStatus"),
    cancel: has("cancel"),
    canApprove:
      canManage ||
      Boolean(
        currentCollaborator && task.approverUserId === currentCollaborator.id,
      ),
    canInteract: canInteractWithTask(task, currentCollaborator, canManage),
  });
  const canMoveTo = (task: CorporateTask, statusId: string) => {
    const status = module.statuses.find((entry) => entry.id === statusId);
    return (
      !busy &&
      Boolean(
        status &&
        canMoveTask(task, status, module.types, movementAccessFor(task)),
      )
    );
  };
  const creationDepartments = availableTaskDepartments(
    module.departments,
    currentCollaborator,
    has("viewOtherDepartments"),
  );
  const availableDepartments = taskViewingDepartments(
    module.departments,
    currentCollaborator,
    has("viewOtherDepartments"),
    module.tasks
      .filter(
        (task) =>
          task.assigneeUserId === currentCollaborator?.id ||
          task.approverUserId === currentCollaborator?.id,
      )
      .map((task) => task.currentDepartmentId),
  );
  // Only the assignee comes pre-selected: a default sector hid the user's tasks from other sectors.
  const selectedDepartment = department ?? "";
  const departmentFilter = availableDepartments.some(
    (item) => item.id === selectedDepartment,
  )
    ? selectedDepartment
    : "";
  const priorityFilter = module.priorities.some(
    (item) => item.id === priority && item.active,
  )
    ? priority
    : "";
  // Tarefas transferidas mantêm o tipo do setor de origem, que também precisa aparecer.
  const typeOptions = module.types.filter(
    (type) =>
      type.active &&
      (!departmentFilter ||
        type.departmentIds.includes(departmentFilter) ||
        module.tasks.some(
          (task) =>
            task.typeId === type.id &&
            task.currentDepartmentId === departmentFilter,
        )),
  );
  const typeFilter = typeOptions.some((type) => type.id === taskType)
    ? taskType
    : "";
  const assignees = taskAssigneesForDepartment(
    module.collaborators,
    departmentFilter,
  );
  const selectedAssignee = assignee ?? currentCollaborator?.id ?? "";
  const assigneeFilter = assignees.some(
    (person) => person.id === selectedAssignee,
  )
    ? selectedAssignee
    : "";

  const periodTasks = useMemo(() => {
    const statuses = new Map(
      module.statuses.map((status) => [status.id, status]),
    );
    const tasks = movingTask
      ? [
          movingTask,
          ...module.tasks.filter((task) => task.id !== movingTask.id),
        ]
      : module.tasks;
    return tasks.filter((task) =>
      taskVisibleInPeriod(task, month, statuses.get(task.statusId)),
    );
  }, [module.tasks, module.statuses, month, movingTask]);
  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("pt-BR");
    return periodTasks.filter((task) => {
      const text =
        `#${task.number} ${task.protocol} ${task.title} ${task.description} ${task.customerName}`.toLocaleLowerCase(
          "pt-BR",
        );
      return (
        reminderFilter.matches({
          entityId: task.id,
          clientId: task.customerCode,
          title: task.title,
        }) &&
        (!needle || text.includes(needle)) &&
        (!departmentFilter || task.currentDepartmentId === departmentFilter) &&
        (!approvalFilter ||
          (isTaskApprovalStatus(
            module.statuses.find((status) => status.id === task.statusId) || {
              name: task.statusName,
            },
          ) &&
            (approvalFilter === "all" ||
              task.approverUserId === approvalFilter))) &&
        (!onlyPriority || Boolean(taskPriorityRequest(task.history))) &&
        (!priorityFilter || task.priorityId === priorityFilter) &&
        (!typeFilter || task.typeId === typeFilter) &&
        (!assigneeFilter || task.assigneeUserId === assigneeFilter) &&
        (clientNotice === "Todos" ||
          task.clientNotificationState === clientNotice) &&
        (!onlyMine ||
          (currentCollaborator
            ? task.assigneeUserId === currentCollaborator.id
            : task.assigneeName === user.displayName))
      );
    });
  }, [
    periodTasks,
    module.statuses,
    approvalFilter,
    query,
    departmentFilter,
    priorityFilter,
    typeFilter,
    assigneeFilter,
    clientNotice,
    onlyMine,
    onlyPriority,
    currentCollaborator,
    user.displayName,
    reminderFilter.matches,
  ]);

  useEffect(() => {
    const taskId = new URLSearchParams(window.location.search).get("task");
    const direct = module.tasks.find(
      (task) => task.id === taskId || task.protocol === taskId,
    );
    if (direct) setSelected(direct);
  }, [module.tasks]);

  const openTask = (task: CorporateTask, edit = false) => {
    setEditRequested(edit);
    setSelected(task);
    const url = new URL(window.location.href);
    url.searchParams.set("mod", "tasks");
    url.searchParams.set("task", task.id);
    window.history.replaceState({}, "", url);
  };
  const closeTask = () => {
    setSelected(null);
    setEditRequested(false);
    const url = new URL(window.location.href);
    url.searchParams.delete("task");
    window.history.replaceState({}, "", url);
  };

  const move = async (task: CorporateTask, statusId: string) => {
    if (
      busy ||
      movingTask ||
      !canMoveTo(task, statusId) ||
      task.statusId === statusId
    )
      return;
    const target = module.statuses.find((status) => status.id === statusId);
    if (!target) return;
    const justification = target.requiresJustification
      ? window.prompt("Justificativa obrigatória:")
      : "";
    if (target.requiresJustification && !justification) return;
    setMovingTask({
      ...task,
      statusId,
      statusName: target.name,
      completedAt: target.isFinal
        ? task.completedAt || new Date().toISOString()
        : null,
      cancelled: target.name.toLocaleLowerCase("pt-BR").includes("cancel"),
    });
    try {
      const result = await operate(
        {
          action: "changeTaskStatus",
          taskBoardMove: true,
          taskId: task.id,
          statusId,
          justification,
          version: task.version,
        },
        cardMovedMessage(task.title, target.name),
      );
      if (result) setLastMovedTaskId(task.id);
    } finally {
      setMovingTask(null);
    }
  };

  return (
    <div className="tasks-module">
      <section className="operation-board-panel" aria-label="Painel de tarefas">
        <header className="tasks-heading module-page-header">
          <div className="module-page-title">
            <span className="module-page-title-icon">
              <Clipboard size={21} />
            </span>
            <span className="module-page-copy">
              <h1>Tarefas</h1>
            </span>
          </div>
          <div className="tasks-heading-actions module-page-actions">
            <button
              type="button"
              className="task-settings-button icon-only"
              onClick={onOpenSettings}
              aria-label="Configurar opções de tarefas"
              title="Configurar tipos, prioridades, SLA, status e Kanban"
            >
              <Settings size={17} />
            </button>
            {canCreate && (
              <button
                className="primary-button"
                onClick={() => setCreating(true)}
              >
                <Plus size={17} /> Nova tarefa
              </button>
            )}
          </div>
        </header>
        <form
          className="tasks-toolbar task-search-filters operation-filter-panel"
          role="group"
          aria-label="Filtros de tarefas"
          onSubmit={(event) => {
            event.preventDefault();
            filterResultsRef.current?.focus();
          }}
        >
          <div className="task-filter-controls">
            <label className="task-query-control">
              <span>
                <Search size={17} aria-hidden="true" />
                Pesquisar
              </span>
              <div className="task-search">
                <input
                  aria-label="Buscar tarefas"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Buscar por protocolo, título ou cliente"
                />
              </div>
            </label>
            <label className="task-sector-control">
              <span>
                <Network size={17} aria-hidden="true" />
                Setor
              </span>
              <select
                aria-label="Filtrar tarefas por setor"
                value={departmentFilter}
                onChange={(event) => {
                  const nextDepartment = event.target.value;
                  setDepartment(nextDepartment);
                  if (
                    !taskAssigneesForDepartment(
                      module.collaborators,
                      nextDepartment,
                    ).some((person) => person.id === assigneeFilter)
                  ) {
                    setAssignee("");
                  }
                }}
              >
                <option value="">Todos os setores</option>
                {availableDepartments.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="task-type-control">
              <span>
                <Tag size={17} aria-hidden="true" />
                Tipo de tarefa
              </span>
              <select
                aria-label="Filtrar por tipo de tarefa"
                value={typeFilter}
                onChange={(event) => setTaskType(event.target.value)}
              >
                <option value="">Todos os tipos</option>
                {typeOptions.map((type) => (
                  <option value={type.id} key={type.id}>
                    {type.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>
                <UsersRound size={17} aria-hidden="true" />
                Responsável
              </span>
              <SearchablePeopleSelect
                searchLabel="Responsável"
                value={assigneeFilter}
                onChange={(event) => setAssignee(event.target.value)}
                aria-label="Filtrar responsável"
              >
                <option value="">Todos os responsáveis</option>
                {assignees.map((collaborator) => (
                  <option value={collaborator.id} key={collaborator.id}>
                    {collaborator.name}
                  </option>
                ))}
              </SearchablePeopleSelect>
            </label>
            <label>
              <span>
                <Flag size={17} aria-hidden="true" />
                Prioridade
              </span>
              <select
                value={priorityFilter}
                onChange={(event) => setPriority(event.target.value)}
                aria-label="Filtrar prioridade"
              >
                <option value="">Todas as prioridades</option>
                {module.priorities
                  .filter((priority) => priority.active)
                  .map((priority) => (
                    <option value={priority.id} key={priority.id}>
                      {priority.name}
                    </option>
                  ))}
              </select>
            </label>
            <label className="task-approver-control">
              <span>
                <CheckCircle2 size={17} aria-hidden="true" />
                Aprovação / aprovador
              </span>
              <SearchablePeopleSelect
                searchLabel="Filtrar por aprovador do setor"
                value={approvalFilter}
                onChange={(event) => setApprovalFilter(event.target.value)}
              >
                <option value="">Todas as tarefas</option>
                <option value="all">Todas para aprovação</option>
                {currentCollaborator && (
                  <option value={currentCollaborator.id}>
                    Aguardando minha aprovação
                  </option>
                )}
                {module.collaborators
                  .filter(
                    (person) =>
                      person.active &&
                      person.id !== currentCollaborator?.id &&
                      module.departments.some(
                        (dept) => dept.approverUserId === person.id,
                      ),
                  )
                  .map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.name}
                    </option>
                  ))}
              </SearchablePeopleSelect>
            </label>
            <div className="task-reminder-control">
              <Bell size={17} aria-hidden="true" />
              {reminderFilter.control}
            </div>
            <label className="task-client-notice-filter">
              <span>
                <MessageSquareText size={17} aria-hidden="true" />
                Comunicação com o cliente
              </span>
              <select
                aria-label="Filtrar comunicação com o cliente"
                value={clientNotice}
                onChange={(event) => setClientNotice(event.target.value)}
              >
                {[
                  "Todos",
                  "Avisar Cliente",
                  "Sem Necessidade",
                  "Cliente Informado",
                  "Pendente",
                ].map((state) => (
                  <option value={state} key={state}>
                    {state === "Todos" ? "Todos os estados" : state} (
                    {state === "Todos"
                      ? periodTasks.length
                      : periodTasks.filter(
                          (task) => task.clientNotificationState === state,
                        ).length}
                    )
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="operation-filter-bottom">
            <DateRangeFilter
              value={month}
              onChange={onMonthChange}
              label="Datas de criação das tarefas resolvidas"
              showClear={false}
            />
            <button
              type="button"
              className="secondary-button operation-filter-clear"
              aria-label="Limpar todos os filtros"
              onClick={() => {
                setQuery("");
                setDepartment("");
                setPriority("");
                setTaskType("");
                setAssignee("");
                setClientNotice("Todos");
                setOnlyMine(false);
                setOnlyPriority(false);
                setApprovalFilter("");
                reminderFilter.setMode("all");
                onClearPeriod();
              }}
            >
              Limpar
            </button>
            <footer className="operation-board-footer filter-row-summary">
              <div className="task-board-summary">
                <span>
                  <b>{filtered.length}</b>{" "}
                  {filtered.length === 1 ? "tarefa" : "tarefas"}
                </span>
              </div>
              <div className="task-board-view-controls">
                <div className="task-board-quick-filters">
                  <label>
                    <input
                      type="checkbox"
                      checked={onlyMine}
                      onChange={(event) => setOnlyMine(event.target.checked)}
                    />
                    Somente minhas
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={onlyPriority}
                      onChange={(event) =>
                        setOnlyPriority(event.target.checked)
                      }
                    />
                    Prioridade sinalizada
                  </label>
                </div>
                <div
                  className="commercial-view-switch segmented"
                  role="group"
                  aria-label="Visualização das tarefas"
                >
                  <button
                    type="button"
                    className={view === "list" ? "active" : ""}
                    aria-pressed={view === "list"}
                    onClick={() => setView("list")}
                  >
                    <List size={15} /> Lista
                  </button>
                  <button
                    type="button"
                    className={view === "kanban" ? "active" : ""}
                    aria-pressed={view === "kanban"}
                    onClick={() => setView("kanban")}
                  >
                    <Columns3 size={15} /> Kanban
                  </button>
                </div>
              </div>
            </footer>
          </div>
        </form>
      </section>
      <div
        className="task-workspace-content"
        ref={filterResultsRef}
        tabIndex={-1}
        role="region"
        aria-label="Resultados das tarefas"
      >
        {view === "kanban" && (
          <Kanban
            key={JSON.stringify([
              month,
              query,
              departmentFilter,
              assigneeFilter,
              priorityFilter,
              typeFilter,
              onlyMine,
              onlyPriority,
              clientNotice,
              approvalFilter,
              reminderFilter.mode,
            ])}
            tasks={filtered}
            movingTaskId={movingTask?.id}
            lastMovedTaskId={lastMovedTaskId}
            statuses={module.statuses}
            collaborators={module.collaborators}
            departmentId={departmentFilter}
            canDrag={(task) => canDragTask(task, movementAccessFor(task))}
            canMoveTo={canMoveTo}
            busy={busy}
            onOpen={openTask}
            onMove={move}
          />
        )}
        {view === "list" && (
          <TaskList
            tasks={filtered}
            collaborators={module.collaborators}
            onOpen={openTask}
          />
        )}
      </div>

      {creating && (
        <CreateTaskModal
          module={module}
          customers={customers}
          user={user}
          departmentIds={creationDepartments.map((item) => item.id)}
          initialDepartmentId={departmentFilter}
          busy={busy}
          attachmentsOnly={!!createdTaskPendingUpload}
          onClose={() => {
            setCreating(false);
            setCreatedTaskPendingUpload(null);
          }}
          onSubmit={async (payload, files, onUploaded) => {
            const result =
              createdTaskPendingUpload ??
              (await operate(
                { action: "createTask", ...payload },
                "Tarefa criada, protocolo e SLA calculados.",
              ));
            if (!result) return;
            if (
              result.id &&
              files.length > 0 &&
              !(await uploadAttachments(
                result.id,
                files,
                undefined,
                onUploaded,
              ))
            ) {
              setCreatedTaskPendingUpload(result);
              return;
            }
            setCreating(false);
            setCreatedTaskPendingUpload(null);
            setCreatedProtocol(result.createdProtocol ?? "");
          }}
        />
      )}
      {selected && (
        <PagedTaskDetail
          needsDetails={Boolean(module.isBoardIndex)}
          linkedDevelopmentItems={linkedDevelopmentItems}
          task={module.tasks.find((t) => t.id === selected.id) ?? selected}
          module={module}
          customers={customers}
          user={user}
          canManage={canManage}
          canEdit={canEdit}
          canRemind={canRemind}
          canSchedule={canSchedule}
          startEditing={editRequested}
          has={has}
          busy={busy}
          onClose={closeTask}
          operate={operate}
          onSendToDevelopment={onSendToDevelopment}
          uploadAttachments={uploadAttachments}
          deleteAttachment={deleteAttachment}
        />
      )}
      {createdProtocol && (
        <TaskCreatedModal
          protocol={createdProtocol}
          onClose={() => setCreatedProtocol("")}
        />
      )}
    </div>
  );
}

const taskRecordPath = ["taskModule", "tasks"];
const taskCardPath = ["taskModule", "cards"];
const taskPageKey = (task: CorporateTask) => task.id + ":" + task.version;

function PagedTaskDetail({
  needsDetails,
  ...props
}: ComponentProps<typeof TaskDetail> & { needsDetails: boolean }) {
  const { task, onClose } = props;
  const [detail, setDetail] = useState<CorporateTask | null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!needsDetails) return;
    const controller = new AbortController();
    setError("");
    fetchRecordPage(
      taskRecordPath,
      [task.id],
      1,
      DEFAULT_PAGE_SIZE,
      controller.signal,
    )
      .then(({ rows }) => {
        if (controller.signal.aborted) return;
        const [loaded] = rows as CorporateTask[];
        setDetail(loaded ?? null);
        if (!loaded) setError("A tarefa não está disponível.");
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError("Não foi possível carregar os detalhes da tarefa.");
      });
    return () => controller.abort();
  }, [needsDetails, task, retry]);

  if (!needsDetails) return <TaskDetail {...props} />;
  if (detail?.id === task.id && !error)
    return <TaskDetail {...props} task={detail} />;

  return (
    <Overlay title={task.title} onClose={onClose} side detail>
      <p className="task-column-empty" role={error ? "alert" : "status"}>
        {error || "Carregando detalhes da tarefa…"}
        {error && (
          <button
            className="outline-button"
            type="button"
            onClick={() => setRetry((value) => value + 1)}
          >
            Tentar novamente
          </button>
        )}
      </p>
    </Overlay>
  );
}

function TaskColumnPage({
  tasks,
  movingTaskId,
  lastMovedTaskId,
  render,
}: {
  tasks: CorporateTask[];
  movingTaskId?: string;
  lastMovedTaskId: string;
  render: (task: CorporateTask) => ReactNode;
}) {
  const [limit, setLimit] = useState(DEFAULT_PAGE_SIZE);
  const [loaded, setLoaded] = useState(
    () => new Map<string, CorporateTask | null>(),
  );
  const [error, setError] = useState("");
  const visible = tasks.slice(0, limit);
  const request = JSON.stringify(
    visible
      .filter(
        (task) => task.id !== movingTaskId && !loaded.has(taskPageKey(task)),
      )
      .slice(0, DEFAULT_PAGE_SIZE)
      .map((task) => [task.id, taskPageKey(task)]),
  );

  useEffect(() => {
    const pending = JSON.parse(request) as [string, string][];
    if (!pending.length || error) return;
    const controller = new AbortController();
    fetchRecordPage(
      taskCardPath,
      pending.map(([id]) => id),
      1,
      DEFAULT_PAGE_SIZE,
      controller.signal,
    )
      .then(({ rows }) => {
        if (controller.signal.aborted) return;
        const byId = new Map(
          (rows as CorporateTask[]).map((task) => [task.id, task]),
        );
        setLoaded((current) => {
          const next = new Map(current);
          for (const [id, key] of pending) next.set(key, byId.get(id) ?? null);
          return next;
        });
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError("Não foi possível carregar os cards.");
      });
    return () => controller.abort();
  }, [request, error]);

  const loading = request !== "[]";
  const remaining = tasks.length - visible.length;

  return (
    <>
      {visible.map((task) => {
        if (task.id === movingTaskId) return render(task);
        const card = loaded.get(taskPageKey(task));
        if (card)
          return render(
            card.version === task.version
              ? { ...card, history: task.history }
              : task,
          );
        return task.id === lastMovedTaskId && !loaded.has(taskPageKey(task))
          ? render(task)
          : null;
      })}
      {loading &&
        (error ? (
          <button
            type="button"
            className="commercial-column-more kanban-column-more"
            onClick={() => setError("")}
          >
            {error} Tentar novamente
          </button>
        ) : (
          <p className="task-column-empty" role="status">
            Carregando cards…
          </p>
        ))}
      {!loading && remaining > 0 && (
        <button
          type="button"
          className="commercial-column-more kanban-column-more"
          aria-label={"Ver mais cards (" + remaining + " restantes)"}
          onClick={() => setLimit((value) => value + DEFAULT_PAGE_SIZE)}
        >
          Ver mais ({remaining})
        </button>
      )}
    </>
  );
}

function Kanban({
  tasks,
  movingTaskId,
  lastMovedTaskId,
  statuses,
  collaborators,
  departmentId,
  canDrag,
  canMoveTo,
  busy,
  onOpen,
  onMove,
}: {
  tasks: CorporateTask[];
  movingTaskId?: string;
  lastMovedTaskId: string;
  statuses: Status[];
  collaborators: Collaborator[];
  departmentId: string;
  canDrag: (task: CorporateTask) => boolean;
  canMoveTo: (task: CorporateTask, statusId: string) => boolean;
  busy: boolean;
  onOpen: (task: CorporateTask) => void;
  onMove: (task: CorporateTask, statusId: string) => void;
}) {
  const [draggedId, setDraggedId] = useState("");
  const visibleStatuses = statuses
    .filter(
      (status) =>
        status.active &&
        (!departmentId ||
          !status.departmentId ||
          status.departmentId === departmentId),
    )
    .sort((a, b) => a.displayOrder - b.displayOrder);
  return (
    <div className="task-board">
      {visibleStatuses.map((status) => {
        const column = tasks.filter((task) => task.statusId === status.id);
        return (
          <section
            className="task-column"
            key={status.id}
            onDragOver={(e) => {
              const task = tasks.find((entry) => entry.id === draggedId);
              if (task && canMoveTo(task, status.id)) {
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                e.currentTarget.classList.add("drag-over");
              }
            }}
            onDragLeave={(event) =>
              event.currentTarget.classList.remove("drag-over")
            }
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              e.currentTarget.classList.remove("drag-over");
              setDraggedId("");
              const task = tasks.find(
                (entry) => entry.id === readKanbanDrop(e, "taskId"),
              );
              if (task && canMoveTo(task, status.id))
                void onMove(task, status.id);
            }}
          >
            <header>
              <span>
                <CircleDot size={14} />
                {status.kanbanColumn || status.name}
              </span>
              <b>{column.length}</b>
            </header>
            <div>
              {column.length === 0 && (
                <p className="task-column-empty">Nenhuma tarefa nesta etapa.</p>
              )}
              <TaskColumnPage
                tasks={column}
                movingTaskId={movingTaskId}
                lastMovedTaskId={lastMovedTaskId}
                render={(task) => (
                  <article
                    draggable={!busy && canDrag(task)}
                    tabIndex={0}
                    role="button"
                    className={`task-card ${task.completedAt ? "completed" : task.slaState === "Vencido" ? "overdue" : ""}`}
                    data-reminder-entity-id={task.id}
                    data-reminder-client-id={task.customerCode}
                    data-reminder-customer-name={task.customerName}
                    key={task.id}
                    onDragStart={(e) => {
                      beginKanbanDrag(e, "taskId", task.id);
                      setDraggedId(task.id);
                    }}
                    onDragEnd={() => {
                      setDraggedId("");
                      document
                        .querySelectorAll(".task-column.drag-over")
                        .forEach((column) =>
                          column.classList.remove("drag-over"),
                        );
                    }}
                    onClick={() => onOpen(task)}
                    onKeyDown={(event) => {
                      if (
                        event.target === event.currentTarget &&
                        (event.key === "Enter" || event.key === " ")
                      ) {
                        event.preventDefault();
                        onOpen(task);
                      }
                    }}
                  >
                    <div className="task-card-heading">
                      <strong
                        className={
                          "task-card-title" +
                          (task.completedAt && !task.cancelled
                            ? " is-done"
                            : "")
                        }
                      >
                        {task.title}
                      </strong>
                      <TaskClientStateBadge
                        state={task.clientNotificationState}
                      />
                    </div>
                    <div className="task-card-labels">
                      <span className="task-card-type">
                        <CircleDot size={13} />
                        <span>{task.typeName}</span>
                      </span>
                      {task.isDevelopment && task.developmentStage && (
                        <span
                          className="task-card-type task-card-development"
                          title="Tarefa no fluxo de Desenvolvimento"
                        >
                          <Code2 size={13} />
                          <span>{developmentStageLabel(task)}</span>
                        </span>
                      )}
                      {taskPriorityRequest(task.history) && (
                        <Flag
                          className="task-priority-flag"
                          size={15}
                          aria-label="Prioridade solicitada"
                        />
                      )}
                    </div>
                    <div className="task-card-meta">
                      <span className="task-card-priority">
                        <i style={{ background: task.priorityColor }} />
                        {task.priorityName}
                      </span>
                      <span
                        className={`sla-chip ${task.completedAt ? "completed" : task.slaState.toLowerCase().replaceAll(" ", "-")}`}
                      >
                        <Clock3 size={12} />{" "}
                        {task.completedAt
                          ? "Concluída"
                          : `${task.slaState} · ${dt(task.slaDueAt)}`}
                      </span>
                    </div>
                    <footer>
                      <div className="task-card-sector-deadline">
                        <span className="task-card-department">
                          <UsersRound size={14} /> {task.departmentName}
                        </span>
                        <TaskDeliveryDeadline task={task} compact />
                      </div>
                      <span className="task-card-owner">
                        <CollaboratorAvatar
                          collaborator={collaborators.find(
                            (item) => item.id === task.assigneeUserId,
                          )}
                        />
                        <span>
                          <small>Responsável</small>
                          <b>{task.assigneeName}</b>
                        </span>
                        <ChevronRight
                          size={17}
                          className="task-card-open-icon"
                        />
                      </span>
                    </footer>
                  </article>
                )}
              />
            </div>
          </section>
        );
      })}
    </div>
  );
}

function TaskProtocolChip({ protocol }: { protocol: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="task-protocol-chip"
      aria-label={`Copiar protocolo ${protocol}`}
      title={copied ? "Protocolo copiado" : "Copiar protocolo"}
      onClick={async (event) => {
        event.preventDefault();
        event.stopPropagation();
        await navigator.clipboard.writeText(protocol);
        setCopied(true);
      }}
    >
      <Clipboard size={15} />
      <span>
        <small>Protocolo:</small>
        <strong>{protocol}</strong>
      </span>
      {copied ? <Check size={15} /> : <Clipboard size={15} />}
    </button>
  );
}

function TaskList({
  tasks,
  collaborators,
  onOpen,
}: {
  tasks: CorporateTask[];
  collaborators: Collaborator[];
  onOpen: (task: CorporateTask) => void;
}) {
  return (
    <div className="task-table">
      <div className="task-table-row head">
        <span>Código / tarefa</span>
        <span>Tipo</span>
        <span>Setor</span>
        <span>Prioridade</span>
        <span>Status</span>
        <span>Responsável</span>
        <span>Prazo / SLA</span>
        <span>Atualização</span>
      </div>
      {tasks.length === 0 ? (
        <div className="task-empty">
          Nenhuma tarefa encontrada com estes filtros.
        </div>
      ) : (
        <PaginatedItems label="tarefas">
          {tasks.map((task) => (
            <button
              className="task-table-row"
              data-reminder-entity-id={task.id}
              data-reminder-client-id={task.customerCode}
              data-reminder-customer-name={task.customerName}
              onClick={() => onOpen(task)}
              key={task.id}
            >
              <span>
                <b>
                  #{task.number} · {task.title}
                </b>
                <small>
                  {task.protocol || task.customerName || "Sem protocolo"}
                </small>
              </span>
              <span>{task.typeName}</span>
              <span>{task.departmentName}</span>
              <span>
                <i
                  className="priority-dot"
                  style={{ background: task.priorityColor }}
                />
                {task.priorityName}
              </span>
              <span>
                <b>{task.statusName}</b>
                <small className="task-list-client-state">
                  {task.clientNotificationState}
                </small>
              </span>
              <span className="task-assignee">
                <CollaboratorAvatar
                  collaborator={collaborators.find(
                    (item) => item.id === task.assigneeUserId,
                  )}
                />
                <em>{task.assigneeName}</em>
              </span>
              <span>
                <b className={task.slaState === "Vencido" ? "danger-text" : ""}>
                  {task.slaState}
                </b>
                <small>{dt(task.slaDueAt)}</small>
              </span>
              <span>
                {dt(task.updatedAt)}
                <ChevronRight size={15} />
              </span>
            </button>
          ))}
        </PaginatedItems>
      )}
    </div>
  );
}

function CollaboratorAvatar({ collaborator }: { collaborator?: Collaborator }) {
  if (!collaborator)
    return (
      <span className="task-assignee-avatar">
        <UserRound size={12} />
      </span>
    );
  const initials = collaborator.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  return (
    <span
      className={`task-assignee-avatar ${collaborator.photoDataUrl ? "has-photo" : ""}`}
      style={
        collaborator.photoDataUrl
          ? { backgroundImage: `url("${collaborator.photoDataUrl}")` }
          : undefined
      }
    >
      {!collaborator.photoDataUrl && initials}
    </span>
  );
}

function TaskClientStateBadge({ state }: { state: string }) {
  const normalized = state || "Pendente";
  const tone =
    normalized === "Cliente Informado"
      ? "informed"
      : normalized === "Sem Necessidade"
        ? "no-need"
        : normalized === "Avisar Cliente"
          ? "notify"
          : "pending";
  return (
    <span className={`task-client-state ${tone}`}>
      {normalized === "Cliente Informado" ? (
        <CheckCircle2 size={12} />
      ) : normalized === "Sem Necessidade" ? (
        <Check size={12} />
      ) : (
        <Bell size={12} />
      )}{" "}
      {normalized}
    </span>
  );
}

export function CreateTaskModal({
  module,
  customers,
  user,
  departmentIds,
  initialDepartmentId,
  busy,
  initial,
  attachmentsOnly = false,
  customerLocked = false,
  onClose,
  onSubmit,
}: {
  module: TaskModuleData;
  customers: CustomerOption[];
  user: Props["user"];
  departmentIds: string[];
  initialDepartmentId?: string;
  busy: boolean;
  attachmentsOnly?: boolean;
  customerLocked?: boolean;
  initial?: {
    title?: string;
    description?: string;
    customerId?: string;
    customerCode?: string;
    clientWhatsApp?: string;
  };
  onClose: () => void;
  onSubmit: (
    payload: Record<string, unknown>,
    files: File[],
    onUploaded: (files: File[]) => void,
  ) => void;
}) {
  const originDepartment =
    module.departments.find(
      (department) =>
        department.active &&
        departmentIds.includes(department.id) &&
        department.id === initialDepartmentId,
    ) ??
    module.departments.find(
      (department) =>
        department.active &&
        departmentIds.includes(department.id) &&
        department.name.toLocaleLowerCase("pt-BR") ===
          user.department.toLocaleLowerCase("pt-BR"),
    ) ??
    module.departments.find(
      (department) =>
        department.active && departmentIds.includes(department.id),
    );
  const [departmentId, setDepartmentId] = useState(originDepartment?.id ?? "");
  const [requestedTypeId, setRequestedTypeId] = useState("");
  const validTypes = taskTypesForDepartment(module.types, departmentId);
  const selectedType = validTypes.find((type) => type.id === requestedTypeId);
  const initialStatus = module.statuses.find(
    (status) =>
      status.id === selectedType?.initialStatusId &&
      status.active &&
      status.acceptsNewTasks &&
      !status.isFinal &&
      (!status.departmentId || status.departmentId === departmentId),
  );
  const [customerId, setCustomerId] = useState(initial?.customerId ?? "");
  const [customerCode, setCustomerCode] = useState(
    initial?.customerCode ??
      publicCustomerCode(
        customers.find((customer) => customer.id === initial?.customerId),
      ),
  );
  const [files, setFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState("");
  const resolveCustomerCode = (value: string) => {
    setCustomerCode(value);
    const digits = value.replace(/\D/g, "");
    const customer = customers.find(
      (item) => digits.length === 6 && publicCustomerCode(item) === digits,
    );
    setCustomerId(customer?.id ?? "");
  };
  // O WhatsApp só faz sentido quando a tarefa está ligada a um cliente.
  const showClientWhatsApp =
    customerCode.replace(/\D/g, "").length > 0 || Boolean(customerId);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      taskUploadBatches(files);
    } catch (error) {
      setFileError(
        error instanceof Error
          ? error.message
          : "Confira os arquivos selecionados.",
      );
      return;
    }
    setFileError("");
    const f = new FormData(e.currentTarget);
    onSubmit(
      {
        title: f.get("title"),
        description: f.get("description"),
        typeId: f.get("typeId"),
        priorityId: null,
        statusId: null,
        sourceDepartmentId: departmentId,
        currentDepartmentId: departmentId,
        assigneeUserId:
          module.collaborators.find(
            (person) => person.email.toLowerCase() === user.email.toLowerCase(),
          )?.id ?? null,
        customerId: customerId || null,
        customerCode,
        customerName:
          customers.find((customer) => customer.id === customerId)
            ?.trade_name ?? "",
        clientWhatsApp: showClientWhatsApp ? f.get("clientWhatsApp") : "",
        internalNotes: "",
        dueAt: null,
        slaPolicyId: null,
        cancellationRequest: false,
        participantUserIds: f.getAll("participantUserIds"),
      },
      files,
      (sent) =>
        setFiles((current) => current.filter((file) => !sent.includes(file))),
    );
  };
  const attachmentsBlock = (
    <details
      className="task-create-more wide"
      open={attachmentsOnly || files.length > 0 || undefined}
    >
      <summary>
        <Paperclip size={17} aria-hidden="true" />
        <span>
          <b>Anexos</b> · imagens, vídeos e documentos
          {files.length ? ` (${files.length})` : ""}
        </span>
        <ChevronDown size={16} aria-hidden="true" />
      </summary>
      <div className="task-create-more-body">
        <MediaUploadField
          className="wide"
          label="Imagens, vídeos e documentos"
          name="files"
          disabled={busy}
          multiple
          selectedFiles={files}
          onRemoveFile={(index) =>
            setFiles((current) => current.filter((_, i) => i !== index))
          }
          selectedText={
            files.length
              ? `${files.length} arquivo(s) selecionado(s)`
              : undefined
          }
          hint="Selecione vários arquivos de uma vez ou adicione outros depois. Até 10 arquivos."
          onChange={(event) => {
            const selectedFiles = Array.from(event.currentTarget.files ?? []);
            setFiles((current) => mergeSelectedFiles(current, selectedFiles));
          }}
        />
      </div>
    </details>
  );
  return (
    <Overlay
      title={attachmentsOnly ? "Enviar anexos da tarefa" : "Nova tarefa"}
      eyebrow="TAREFAS"
      subtitle="Informe a solicitação. A coordenação fará a classificação após o cadastro."
      onClose={onClose}
    >
      <form
        className="task-form task-create-form"
        onSubmit={submit}
        onInvalidCapture={(event) =>
          event.target instanceof Element &&
          event.target.closest("details")?.setAttribute("open", "")
        }
      >
        {attachmentsOnly && (
          <p className="wide" role="alert">
            A tarefa foi criada, mas os anexos não foram enviados. Reenvie os
            arquivos para concluir.
          </p>
        )}
        <div className="task-form-section-grid task-create-flat wide">
          {!attachmentsOnly && (
            <>
              <label className="wide">
                Título *
                <input
                  name="title"
                  required
                  defaultValue={initial?.title}
                  placeholder="Resuma a demanda em uma frase"
                />
              </label>
              <label>
                Setor responsável *
                <select
                  name="departmentId"
                  required
                  value={departmentId}
                  onChange={(event) => {
                    setDepartmentId(event.target.value);
                    setRequestedTypeId("");
                  }}
                >
                  <option value="">Selecione o setor</option>
                  {module.departments
                    .filter(
                      (department) =>
                        department.active &&
                        departmentIds.includes(department.id),
                    )
                    .map((department) => (
                      <option key={department.id} value={department.id}>
                        {department.name}
                      </option>
                    ))}
                </select>
                {!departmentIds.length && (
                  <small>
                    Nenhum setor ativo disponível para seu usuário. Confira os
                    vínculos ou as permissões de Tarefas.
                  </small>
                )}
              </label>
              <label>
                Tipo de tarefa *
                <select
                  name="typeId"
                  required
                  value={selectedType?.id ?? ""}
                  onChange={(event) => setRequestedTypeId(event.target.value)}
                >
                  <option value="">Selecionar...</option>
                  {validTypes.map((t) => (
                    <option value={t.id} key={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
                {departmentId && !validTypes.length && (
                  <small>
                    Nenhum tipo ativo vinculado a este setor. Configure o
                    vínculo em Cadastros → Tipos de tarefa.
                  </small>
                )}
                {selectedType && !initialStatus && (
                  <small className="task-stage-hint is-warning" role="alert">
                    Este tipo precisa de uma etapa inicial ativa. Revise o
                    cadastro do tipo.
                  </small>
                )}
              </label>
              <div className="wide task-customer-row">
                <label className="task-customer-code-field">
                  ID do cliente
                  <input
                    name="customerCode"
                    readOnly={customerLocked}
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={6}
                    pattern="\d{6}"
                    title="Informe os 6 dígitos do ID Dontus do cliente"
                    value={customerCode}
                    onChange={(event) =>
                      resolveCustomerCode(
                        event.target.value.replace(/\D/g, "").slice(0, 6),
                      )
                    }
                    placeholder="000000"
                  />
                </label>
                {showClientWhatsApp && (
                  <label className="task-customer-whatsapp-field">
                    WhatsApp do cliente
                    <PhoneInput
                      name="clientWhatsApp"
                      type="tel"
                      minLength={10}
                      defaultValue={initial?.clientWhatsApp}
                      placeholder="(11) 99999-9999"
                    />
                  </label>
                )}
              </div>
              <label className="wide">
                Resumo detalhado *
                <textarea
                  name="description"
                  required
                  rows={6}
                  defaultValue={initial?.description}
                  placeholder="Explique o problema, o resultado esperado e as informações necessárias para a análise."
                />
              </label>
              {attachmentsBlock}
              <details className="task-create-more wide">
                <summary>
                  <UsersRound size={17} aria-hidden="true" />
                  <span>
                    <b>Participantes</b> · acompanham a execução
                  </span>
                  <ChevronDown size={16} aria-hidden="true" />
                </summary>
                <div className="task-create-more-body">
                  <CheckboxMultiSelect
                    label="Colaboradores participantes"
                    name="participantUserIds"
                    options={module.collaborators
                      .filter((item) => item.active)
                      .map((item) => ({ id: item.id, label: item.name }))}
                    disabled={busy}
                    hint="Todos os colaboradores do setor podem consultar a tarefa."
                  />
                </div>
              </details>
            </>
          )}
          {attachmentsOnly && attachmentsBlock}
        </div>
        {fileError && (
          <p className="wide" role="alert">
            {fileError}
          </p>
        )}
        <div className="task-form-actions wide">
          <button type="button" onClick={onClose}>
            Cancelar
          </button>
          <button
            className="primary-button"
            disabled={
              busy ||
              (!attachmentsOnly &&
                (!departmentId || !selectedType || !initialStatus))
            }
          >
            {busy
              ? "Salvando..."
              : attachmentsOnly
                ? "Reenviar anexos"
                : "Criar tarefa"}
          </button>
        </div>
      </form>
    </Overlay>
  );
}

function SendToDevelopmentModal({
  task,
  module,
  releases,
  busy,
  changeVersion = false,
  initialVersionId = "",
  onClose,
  onSend,
}: {
  task: CorporateTask;
  module: TaskModuleData;
  releases: LinkedDevelopmentItem[];
  busy: boolean;
  changeVersion?: boolean;
  initialVersionId?: string;
  onClose: () => void;
  onSend: (options: {
    versionId: string;
    assigneeUserId?: string;
  }) => Promise<void>;
}) {
  const [versionId, setVersionId] = useState(initialVersionId);
  const [assigneeUserId, setAssigneeUserId] = useState("");
  const developmentDepartment = module.departments.find(
    (department) =>
      department.active &&
      department.name.toLocaleLowerCase("pt-BR") === "desenvolvimento",
  );
  const developers = module.collaborators.filter(
    (person) =>
      person.active &&
      (!developmentDepartment ||
        person.departmentIds.includes(developmentDepartment.id)),
  );
  return (
    <TaskEditPortal>
      <Overlay
        title={changeVersion ? "Trocar versão" : "Enviar para Desenvolvimento"}
        eyebrow={`TAREFA ${task.protocol}`}
        subtitle={
          changeVersion
            ? "A tarefa continua na mesma coluna e passa para o dev board da versão escolhida."
            : "A tarefa entra na primeira coluna do dev board da versão e continua em Tarefas."
        }
        onClose={onClose}
      >
        <form
          className="task-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (!versionId) return;
            void onSend({
              versionId,
              assigneeUserId: assigneeUserId || undefined,
            });
          }}
        >
          <label className="wide">
            Versão *
            <select
              required
              value={versionId}
              onChange={(event) => setVersionId(event.target.value)}
            >
              <option value="">Selecione a versão</option>
              {releases.map((release) => (
                <option key={release.id} value={release.id}>
                  {release.title}
                </option>
              ))}
            </select>
            {releases.length === 0 && (
              <small>
                Nenhuma versão cadastrada. Crie uma versão em Desenvolvimento
                antes de enviar.
              </small>
            )}
          </label>
          {!changeVersion && (
            <label className="wide">
              Responsável do desenvolvimento (opcional)
              <SearchablePeopleSelect
                searchLabel="Responsável do desenvolvimento"
                value={assigneeUserId}
                onChange={(event) => setAssigneeUserId(event.target.value)}
              >
                <option value="">Definir depois</option>
                {developers.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name}
                  </option>
                ))}
              </SearchablePeopleSelect>
            </label>
          )}
          <div className="task-form-actions wide">
            <button type="button" onClick={onClose}>
              Cancelar
            </button>
            <button className="primary-button" disabled={busy || !versionId}>
              {busy
                ? changeVersion
                  ? "Salvando..."
                  : "Enviando..."
                : changeVersion
                  ? "Trocar versão"
                  : "Enviar"}
            </button>
          </div>
        </form>
      </Overlay>
    </TaskEditPortal>
  );
}

function TaskEditPortal({ children }: { children: React.ReactNode }) {
  const [host, setHost] = useState<Element | null>(null);
  useEffect(() => {
    setHost(document.querySelector(".app-shell") || document.body);
  }, []);
  return host ? createPortal(children, host) : null;
}

function EditTaskModal({
  task,
  module,
  customers,
  busy,
  onClose,
  onSubmit,
}: {
  task: CorporateTask;
  module: TaskModuleData;
  customers: CustomerOption[];
  busy: boolean;
  onClose: () => void;
  onSubmit: (payload: Record<string, unknown>) => void;
}) {
  const validTypes = module.types.filter(
    (type) =>
      type.active && type.departmentIds.includes(task.currentDepartmentId),
  );
  const [customerId, setCustomerId] = useState(task.customerId ?? "");
  const [customerCode, setCustomerCode] = useState(task.customerCode);
  const resolveCustomerCode = (value: string) => {
    setCustomerCode(value);
    const digits = value.replace(/\D/g, "");
    const customer = customers.find(
      (item) => digits.length === 6 && publicCustomerCode(item) === digits,
    );
    setCustomerId(customer?.id ?? "");
  };
  const showClientWhatsApp =
    customerCode.replace(/\D/g, "").length > 0 || Boolean(customerId);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    onSubmit({
      title: form.get("title"),
      description: form.get("description"),
      typeId: form.get("typeId"),
      customerId: customerId || null,
      customerCode,
      customerName:
        customers.find((customer) => customer.id === customerId)?.trade_name ??
        "",
      clientWhatsApp: showClientWhatsApp ? form.get("clientWhatsApp") : "",
      cancellationRequest: false,
      participantUserIds: form.getAll("participantUserIds"),
      version: task.version,
    });
  };
  return (
    <Overlay
      title="Editar tarefa"
      eyebrow={task.protocol}
      subtitle="Atualize somente as informações da solicitação."
      onClose={onClose}
    >
      <form className="task-form task-edit-form" onSubmit={submit}>
        <label className="wide">
          Título *<input name="title" required defaultValue={task.title} />
        </label>
        <label>
          ID do cliente
          <input
            name="customerCode"
            inputMode="numeric"
            autoComplete="off"
            maxLength={6}
            pattern="\d{6}"
            title="Informe os 6 dígitos do ID Dontus do cliente"
            value={customerCode}
            onChange={(event) =>
              resolveCustomerCode(
                event.target.value.replace(/\D/g, "").slice(0, 6),
              )
            }
            placeholder="000000"
          />
        </label>
        {showClientWhatsApp && (
          <label>
            WhatsApp do cliente
            <PhoneInput
              name="clientWhatsApp"
              minLength={10}
              defaultValue={task.clientWhatsApp}
              placeholder="(11) 99999-9999"
            />
          </label>
        )}
        <label>
          Tipo *
          <select name="typeId" required defaultValue={task.typeId}>
            {validTypes.map((type) => (
              <option value={type.id} key={type.id}>
                {type.name}
              </option>
            ))}
          </select>
        </label>
        <label className="wide">
          Resumo detalhado *
          <textarea
            name="description"
            required
            rows={10}
            defaultValue={task.description}
          />
        </label>
        <CheckboxMultiSelect
          label="Colaboradores participantes"
          name="participantUserIds"
          options={module.collaborators
            .filter((item) => item.active)
            .map((item) => ({ id: item.id, label: item.name }))}
          defaultValue={task.participantUserIds}
          disabled={busy}
        />
        <div className="task-form-actions wide">
          <button type="button" onClick={onClose}>
            Cancelar
          </button>
          <button className="primary-button" disabled={busy}>
            {busy ? "Salvando..." : "Salvar alterações"}
          </button>
        </div>
      </form>
    </Overlay>
  );
}

function TaskDirectEdit({
  value,
  label,
  multiline = false,
  disabled,
  onSave,
}: {
  value: string;
  label: string;
  multiline?: boolean;
  disabled: boolean;
  onSave: (draft: string) => Promise<boolean>;
}) {
  const [draft, setDraft] = useState(value);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const dirty = useRef(false);
  const saved = useRef(value);
  const area = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const element = area.current;
    if (!element) return;
    element.style.height = "auto";
    element.style.height = element.scrollHeight + 2 + "px";
  }, [draft]);
  useEffect(() => {
    saved.current = value;
    if (!dirty.current) setDraft(value);
  }, [value]);
  const save = async () => {
    if (saving || disabled || draft === saved.current) return;
    if (multiline && !draft.trim()) {
      setError("A descrição é obrigatória.");
      return;
    }
    if (!multiline && draft && !Number.isFinite(Date.parse(draft))) {
      setError("Informe uma data válida.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      if (await onSave(draft)) {
        dirty.current = false;
        saved.current = draft;
      } else
        setError(
          "Não foi possível salvar. Edite o campo e saia dele para tentar novamente.",
        );
    } catch {
      setError(
        "Não foi possível salvar. Seu texto foi mantido para tentar novamente.",
      );
    } finally {
      setSaving(false);
    }
  };
  const props = {
    value: draft,
    "aria-label": label,
    "aria-invalid": Boolean(error),
    disabled: disabled || saving,
    onChange: (
      event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
    ) => {
      dirty.current = true;
      setDraft(event.target.value);
      setError("");
    },
    onBlur: () => {
      void save();
    },
  };
  return (
    <div className="task-direct-edit">
      {multiline ? (
        <textarea {...props} ref={area} rows={1} />
      ) : (
        <input {...props} type="datetime-local" />
      )}
      {saving && <small role="status">Salvando…</small>}
      {error && <small role="alert">{error}</small>}
    </div>
  );
}

export function TaskDetail({
  linkedDevelopmentItems = [],
  task,
  module,
  customers,
  user,
  canManage,
  canEdit: moduleCanEdit,
  canRemind,
  canSchedule,
  startEditing,
  has,
  busy,
  onClose,
  operate,
  onSendToDevelopment,
  uploadAttachments,
  deleteAttachment,
}: {
  linkedDevelopmentItems?: LinkedDevelopmentItem[];
  task: CorporateTask;
  module: TaskModuleData;
  customers: CustomerOption[];
  user: Props["user"];
  canManage: boolean;
  canEdit: boolean;
  canRemind: boolean;
  canSchedule: boolean;
  startEditing: boolean;
  has: (cap: string) => boolean;
  busy: boolean;
  onClose: () => void;
  operate: Props["operate"];
  onSendToDevelopment: Props["onSendToDevelopment"];
  uploadAttachments: Props["uploadAttachments"];
  deleteAttachment: Props["deleteAttachment"];
}) {
  const canInteract = canInteractWithTask(
    task,
    module.collaborators.find(
      (person) => person.email.toLowerCase() === user.email.toLowerCase(),
    ),
    canManage,
  );
  const canEdit = moduleCanEdit && canInteract;
  const [commentLimit, setCommentLimit] = useState(5);
  const [historyLimit, setHistoryLimit] = useState(5);
  const [historyOpen, setHistoryOpen] = useState(false);
  const commentsByDate = useMemo(
    () =>
      [...task.comments].sort(
        (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt),
      ),
    [task.comments],
  );
  const historyByDate = useMemo(
    () =>
      [...task.history].sort(
        (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
      ),
    [task.history],
  );
  useEffect(() => {
    setCommentLimit(5);
    setHistoryLimit(5);
    setHistoryOpen(false);
  }, [task.id]);
  const [transferOpen, setTransferOpen] = useState(false);
  const [attachmentFiles, setAttachmentFiles] = useState<File[]>([]);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [attachmentsExpanded, setAttachmentsExpanded] = useState(false);
  const [clientNoticeOpen, setClientNoticeOpen] = useState(false);
  const [attachmentPreview, setAttachmentPreview] = useState<{
    url: string;
    name: string;
    video: boolean;
    temporary?: boolean;
  } | null>(null);
  const [editingCommentId, setEditingCommentId] = useState("");
  const [editingCommentBody, setEditingCommentBody] = useState("");
  const [clientNoticeMessage, setClientNoticeMessage] = useState(
    `Avisar o cliente sobre a tarefa ${task.protocol}.`,
  );
  const [editing, setEditing] = useState(
    startEditing && canEdit && task.canModify,
  );
  const [sentToDevelopment, setSentToDevelopment] = useState(false);
  const [sendDevelopmentOpen, setSendDevelopmentOpen] = useState(false);
  const [changeVersionOpen, setChangeVersionOpen] = useState(false);
  const [linkedDrawer, setLinkedDrawer] = useState(false);
  const linkedDevelopment = linkedDevelopmentItems.find((item) => {
    try {
      return JSON.parse(item.description).sourceTaskId === task.id;
    } catch {
      return false;
    }
  });
  const [developmentSubtaskId] = useState(
    () =>
      task.comments
        .map((entry) => entry.body.match(/\[TI:([^\]]+)\]/)?.[1])
        .find(Boolean) ?? "",
  );
  const [responsibleUserId, setResponsibleUserId] = useState(
    task.assigneeUserId ?? "",
  );
  const attachmentInput = useRef<HTMLInputElement>(null);
  const availableAssignees = module.collaborators.filter(
    (collaborator) => collaborator.active,
  );
  const currentCollaborator = module.collaborators.find(
    (collaborator) =>
      collaborator.email.toLocaleLowerCase() === user.email.toLocaleLowerCase(),
  );
  const currentUserId = currentCollaborator?.id;
  const canEditDetails = Boolean(
    currentUserId && task.creatorUserId === currentUserId,
  );
  const localDeadline = (() => {
    const deadline = taskDeliveryDate(task);
    if (!deadline) return "";
    const date = new Date(deadline);
    date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
    return date.toISOString().slice(0, 16);
  })();
  const saveDetail = async (field: "description" | "dueAt", draft: string) => {
    if (!canEditDetails || busy) return false;
    const result = await operate(
      {
        action: "updateTaskDetails",
        taskId: task.id,
        version: task.version,
        taskDetailField: field,
        ...(field === "description"
          ? { description: draft.trim() }
          : { dueAt: draft ? new Date(draft).toISOString() : null }),
      },
      field === "description"
        ? "Descrição atualizada."
        : "Prazo de entrega atualizado.",
    );
    return Boolean(result);
  };
  const canRequestPriority = canRequestTaskPriority(
    canEdit,
    user.isCoordinator,
    currentCollaborator,
  );
  const { canClaim, canTransfer: canTransferResponsible } =
    taskAssignmentAccess(task, currentCollaborator);
  const responsibleChoices = canClaim
    ? availableAssignees.filter(
        (collaborator) => collaborator.id === currentUserId,
      )
    : availableAssignees;
  useEffect(() => {
    setResponsibleUserId(task.assigneeUserId ?? "");
  }, [task.id, task.assigneeUserId]);
  const isAssignee = Boolean(
    currentUserId && task.assigneeUserId === currentUserId,
  );
  const canApprove =
    canManage ||
    Boolean(
      currentCollaborator && task.approverUserId === currentCollaborator.id,
    );
  const directComplete =
    isAssignee &&
    Boolean(
      currentCollaborator &&
      (task.approverUserId === currentCollaborator.id ||
        currentCollaborator.coordinatorDepartmentIds.some(
          (id) =>
            id === task.currentDepartmentId || id === task.sourceDepartmentId,
        )),
    );
  const canRunWorkflow =
    isAssignee || canApprove || (canEdit && has("changeStatus"));
  const canForwardTask =
    isAssignee ||
    (canEdit && has("forward") && (canManage || user.isCoordinator));
  const taskType = module.types.find((type) => type.id === task.typeId);
  const movementAccess = {
    directComplete,
    userId: currentUserId,
    canEdit,
    canManage,
    canApprove,
    changeStatus: has("changeStatus"),
    cancel: has("cancel"),
  };
  const availableStatuses = module.statuses.filter(
    (status) =>
      status.id === task.statusId ||
      canMoveTask(task, status, module.types, movementAccess),
  );
  const finalStatus = module.statuses.find(
    (status) =>
      status.isFinal &&
      !/cancel/i.test(status.name) &&
      canMoveTask(task, status, module.types, movementAccess),
  );
  const approvalStatus = module.statuses.find((status) =>
    canMoveTask(task, status, module.types, movementAccess, "requestApproval"),
  );
  const awaitingApproval = isTaskApprovalStatus(
    module.statuses.find((status) => status.id === task.statusId) || {
      name: task.statusName,
    },
  );
  const approverUserId = task.approverUserId ?? "";
  const approver = module.collaborators.find(
    (item) => item.id === approverUserId,
  );
  const resumeStatus =
    availableStatuses.find((status) => !status.isFinal && status.isInitial) ??
    availableStatuses.find((status) => !status.isFinal);
  const selectAndUploadAttachments = async (files: File[]) => {
    setAttachmentFiles(files);
    if (files.length === 0) return;
    if (
      await uploadAttachments(task.id, files, undefined, (sent) =>
        setAttachmentFiles((current) =>
          current.filter((file) => !sent.includes(file)),
        ),
      )
    ) {
      setAttachmentFiles([]);
      setFileInputKey((value) => value + 1);
    }
  };
  return (
    <Overlay
      className="task-detail-workspace task-modern-reference"
      title={task.title}
      titleAccessory={
        <span className="task-title-accessories">
          <span className="task-current-status">
            <i />
            {task.statusName}
          </span>
          <TaskProtocolChip protocol={task.protocol} />
        </span>
      }
      headerTools={
        <button
          type="button"
          className="copy-task-link card-copy-link"
          title="Copiar link da tarefa"
          aria-label="Copiar link da tarefa"
          onClick={async () => {
            const url = new URL(window.location.href);
            url.searchParams.set("mod", "tasks");
            url.searchParams.set("task", task.id);
            await navigator.clipboard.writeText(url.toString());
          }}
        >
          <Clipboard size={16} /> Copiar link
        </button>
      }

      eyebrow="Detalhes da tarefa"
      subtitle={`${task.departmentName || "Setor não informado"} · criada em ${dt(task.createdAt)}`}
      onClose={onClose}
      wide
      side
      detail
    >
      <div className="task-detail-layout">
        <main className="task-detail-main-column">
          {" "}
          <div className="task-content-card">
            <dl className="task-overview-strip" aria-label="Resumo da tarefa">
              <div>
                <dt>
                  <UserRound size={18} /> ID do cliente
                </dt>
                <dd>{task.customerCode || "Não vinculado"}</dd>
              </div>
              <div
                className={
                  "task-overview-priority " +
                  (/alta|urgente|cr[ií]tica/i.test(task.priorityName)
                    ? "high"
                    : "")
                }
              >
                <dt>
                  <Flag size={18} /> Prioridade
                </dt>
                <dd>{task.priorityName}</dd>
              </div>
              <div>
                <dt>
                  <CalendarDays size={18} /> Entrega
                </dt>
                <dd>
                  {canEditDetails ? (
                    <TaskDirectEdit
                      key={task.id + "-due"}
                      label="Prazo de entrega"
                      value={localDeadline}
                      disabled={busy}
                      onSave={(draft) => saveDetail("dueAt", draft)}
                    />
                  ) : (
                    <span>
                      {taskDeliveryDate(task)
                        ? dt(taskDeliveryDate(task))
                        : "Não definida"}
                    </span>
                  )}
                </dd>
              </div>
            </dl>
            <section className="task-description-card">
              <div className="task-description-surface">
                <div className="task-description-heading">
                  <h3>
                    <FileText size={19} /> Descrição
                  </h3>
                </div>
                {canEditDetails ? (
                  <TaskDirectEdit
                    key={task.id + "-description"}
                    multiline
                    label="Descrição da tarefa"
                    value={task.description}
                    disabled={busy}
                    onSave={(draft) => saveDetail("description", draft)}
                  />
                ) : (
                  <p>
                    <FormattedText text={task.description} />
                  </p>
                )}
              </div>
            </section>
            <section className="task-files-panel">
              <header>
                <h3>
                  <Paperclip size={18} /> Anexos
                </h3>
                <span>
                  {task.attachments?.length ?? 0}{" "}
                  {(task.attachments?.length ?? 0) === 1
                    ? "arquivo"
                    : "arquivos"}
                </span>
                {canEdit && (
                  <button
                    type="button"
                    className="task-attachment-trigger"
                    disabled={!canEdit || busy}
                    onClick={() => attachmentInput.current?.click()}
                    title={
                      canEdit
                        ? "Adicionar imagens, vídeos ou documentos"
                        : "Anexos da tarefa"
                    }
                  >
                    <Plus size={15} />
                    Adicionar
                  </button>
                )}
              </header>
              <input
                key={fileInputKey}
                ref={attachmentInput}
                type="file"
                hidden
                multiple
                disabled={!canEdit || busy}
                onChange={(event) =>
                  void selectAndUploadAttachments(
                    Array.from(event.currentTarget.files ?? []),
                  )
                }
              />
              {task.attachments?.length ? (
                <div
                  className={`task-attachment-grid ${task.attachments.length > 1 ? "multiple" : "single"}`}
                >
                  {task.attachments
                    .slice(0, attachmentsExpanded ? undefined : 4)
                    .map((attachment) => (
                      <TaskAttachmentPreview
                        key={attachment.id}
                        attachment={attachment}
                        canDelete={
                          canEdit &&
                          Boolean(currentUserId) &&
                          attachment.uploadedByUserId === currentUserId
                        }
                        busy={busy}
                        onDelete={deleteAttachment}
                        onPreview={setAttachmentPreview}
                      />
                    ))}
                  {task.attachments.length > 4 && (
                    <button
                      type="button"
                      className="task-attachments-more"
                      onClick={() => setAttachmentsExpanded((value) => !value)}
                    >
                      {attachmentsExpanded
                        ? "Mostrar menos"
                        : `+${task.attachments.length - 4} arquivo(s)`}
                    </button>
                  )}
                </div>
              ) : canEdit ? (
                <button
                  type="button"
                  className="task-attachment-dropzone"
                  disabled={busy}
                  onClick={() => attachmentInput.current?.click()}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.preventDefault();
                    if (!busy)
                      void selectAndUploadAttachments(
                        Array.from(event.dataTransfer.files),
                      );
                  }}
                >
                  <UploadCloud size={30} />
                  <span>
                    <strong>
                      Arraste e solte arquivos aqui ou clique para anexar
                    </strong>
                    <small>Imagens, vídeos e documentos</small>
                  </span>
                </button>
              ) : (
                <p className="task-attachment-empty">Nenhum arquivo anexado.</p>
              )}
              {attachmentFiles.length > 0 && (
                <div className="task-upload-pending" role="status">
                  <span>
                    {attachmentFiles.length} arquivo(s){" "}
                    {busy ? "em envio" : "pendente(s)"}
                  </span>
                  {!busy && (
                    <button
                      type="button"
                      onClick={() =>
                        void selectAndUploadAttachments(attachmentFiles)
                      }
                    >
                      Reenviar
                    </button>
                  )}
                </div>
              )}
            </section>
          </div>
          <section className="task-conversation-card">
            <div
              className="task-activity-tabs"
              role="tablist"
              aria-label="Atividade da tarefa"
              onKeyDown={(event) => {
                if (
                  !["ArrowLeft", "ArrowRight", "Home", "End"].includes(
                    event.key,
                  )
                )
                  return;
                event.preventDefault();
                const next =
                  event.key === "Home"
                    ? false
                    : event.key === "End"
                      ? true
                      : !historyOpen;
                setHistoryOpen(next);
                event.currentTarget
                  .querySelectorAll<HTMLButtonElement>('[role="tab"]')
                  [next ? 1 : 0]?.focus();
              }}
            >
              <button
                type="button"
                role="tab"
                id={"task-comments-tab-" + task.id}
                aria-selected={!historyOpen}
                aria-controls={"task-comments-panel-" + task.id}
                tabIndex={historyOpen ? -1 : 0}
                onClick={() => setHistoryOpen(false)}
              >
                <MessageSquareText size={18} /> Comentários{" "}
                <span>{task.comments.length}</span>
              </button>
              <button
                type="button"
                role="tab"
                id={"task-history-tab-" + task.id}
                aria-selected={historyOpen}
                aria-controls={"task-history-" + task.id}
                tabIndex={historyOpen ? 0 : -1}
                onClick={() => setHistoryOpen(true)}
              >
                <History size={18} /> Histórico
              </button>
            </div>
            <div
              className="task-activity-panel"
              role="tabpanel"
              id={"task-comments-panel-" + task.id}
              aria-labelledby={"task-comments-tab-" + task.id}
              hidden={historyOpen}
            >
              <div className="task-comments">
                {task.comments.length > commentLimit && (
                  <button
                    type="button"
                    className="task-older-messages"
                    onClick={() => setCommentLimit((value) => value + 10)}
                  >
                    <History size={15} />
                    Ver mensagens anteriores (
                    {task.comments.length - commentLimit})
                  </button>
                )}
                {task.comments.length === 0 ? (
                  <div className="task-empty-message">
                    <MessageSquareText size={48} />
                    <strong>Nenhum comentário registrado.</strong>
                    <span>
                      Registre o primeiro comentário para iniciar o
                      acompanhamento.
                    </span>
                  </div>
                ) : (
                  commentsByDate.slice(-commentLimit).map((c) => (
                    <article
                      key={c.id}
                      className={`task-comment-entry${currentUserId === c.authorUserId ? " own" : ""}`}
                    >
                      <CollaboratorAvatar
                        collaborator={module.collaborators.find(
                          (item) => item.id === c.authorUserId,
                        )}
                      />
                      <div>
                        <header className="task-comment-head">
                          <b>{c.authorName}</b>
                          <time>{dt(c.createdAt)}</time>
                          {moduleCanEdit &&
                            currentUserId === c.authorUserId &&
                            editingCommentId !== c.id && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingCommentId(c.id);
                                  setEditingCommentBody(c.body);
                                }}
                                aria-label="Editar comentário"
                              >
                                <Pencil size={13} />
                              </button>
                            )}
                        </header>
                        {moduleCanEdit && editingCommentId === c.id ? (
                          <div
                            data-comment-composer="true"
                            className="task-comment-editor"
                          >
                            <CommentInput
                              data-comment-input="true"
                              value={editingCommentBody}
                              onChange={(event) =>
                                setEditingCommentBody(event.target.value)
                              }
                              rows={3}
                            />
                            <span>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingCommentId("");
                                  setEditingCommentBody("");
                                }}
                              >
                                Cancelar
                              </button>
                              <button
                                type="button"
                                className="primary-button"
                                disabled={busy || !editingCommentBody.trim()}
                                onClick={async () => {
                                  const result = await operate(
                                    {
                                      action: "updateTaskComment",
                                      taskId: task.id,
                                      id: c.id,
                                      body: editingCommentBody,
                                    },
                                    "Comentário atualizado.",
                                  );
                                  if (result) {
                                    setEditingCommentId("");
                                    setEditingCommentBody("");
                                  }
                                }}
                              >
                                Salvar
                              </button>
                            </span>
                          </div>
                        ) : (
                          c.body && (
                            <p>
                              <CommentContent text={c.body} />
                            </p>
                          )
                        )}
                        {c.attachments?.length > 0 && (
                          <div className="comment-attachments">
                            {c.attachments.map((file) => (
                              <div key={file.id} className="task-comment-file">
                                {isImageFile(file.fileName) ||
                                isVideoFile(file.fileName) ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setAttachmentPreview({
                                        url: file.url,
                                        name: file.fileName,
                                        video: isVideoFile(file.fileName),
                                      })
                                    }
                                  >
                                    <Paperclip size={13} /> Visualizar{" "}
                                    {file.fileName}
                                  </button>
                                ) : (
                                  <a
                                    href={file.url}
                                    target="_blank"
                                    rel="noreferrer"
                                  >
                                    <Paperclip size={13} /> {file.fileName}
                                  </a>
                                )}
                                {moduleCanEdit &&
                                  Boolean(currentUserId) &&
                                  file.uploadedByUserId === currentUserId && (
                                    <button
                                      type="button"
                                      className="task-comment-file-delete"
                                      disabled={busy}
                                      aria-label={
                                        "Excluir anexo " + file.fileName
                                      }
                                      title="Excluir anexo"
                                      onClick={() =>
                                        void deleteAttachment(file.id)
                                      }
                                    >
                                      <Trash2 size={14} />
                                    </button>
                                  )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </article>
                  ))
                )}
              </div>
              {moduleCanEdit && (
                <TaskCommentComposer
                  key={task.id}
                  taskId={task.id}
                  busy={busy}
                  operate={operate}
                  uploadAttachments={uploadAttachments}
                  onPreview={setAttachmentPreview}
                />
              )}
            </div>
            <section
              className="task-history-card task-activity-panel"
              role="tabpanel"
              id={"task-history-" + task.id}
              aria-labelledby={"task-history-tab-" + task.id}
              hidden={!historyOpen}
            >
              <div className="task-history-content" hidden={!historyOpen}>
                <div className="task-history">
                  {historyByDate.slice(0, historyLimit).map((h) => (
                    <article key={h.id}>
                      <i />
                      <div>
                        <b>{h.summary}</b>
                        <small>
                          {h.actorName} · {dt(h.createdAt)}
                        </small>
                        {h.justification && (
                          <p>
                            {h.eventType === "client_communication"
                              ? "Orientação"
                              : "Justificativa"}
                            : {h.justification}
                          </p>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
                {task.history.length > historyLimit && (
                  <button
                    type="button"
                    className="task-see-more"
                    onClick={() => setHistoryLimit((value) => value + 5)}
                  >
                    <ChevronDown size={15} />
                    Ver mais histórico ({task.history.length - historyLimit})
                  </button>
                )}
              </div>
            </section>
          </section>
        </main>
        <aside className="task-detail-side-column">
          <section className="task-actions-panel">
            <header>
              <h3>
                <Settings size={19} /> Gestão da tarefa
              </h3>
              <RecordOptionsMenu label="" name="Ações da tarefa">
                {canEdit && task.canModify && (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={(event) => {
                        event.currentTarget
                          .closest("details")
                          ?.removeAttribute("open");
                        setEditing(true);
                      }}
                    >
                      <Pencil size={15} /> Editar tarefa
                    </button>
                  </>
                )}
                {canForwardTask &&
                  module.departments.some(
                    (department) =>
                      department.active &&
                      department.id !== task.currentDepartmentId,
                  ) && (
                    <button
                      type="button"
                      aria-haspopup="dialog"
                      aria-expanded={transferOpen}
                      onClick={() => setTransferOpen(true)}
                    >
                      <Send size={15} /> Encaminhar
                    </button>
                  )}
                {task.isDevelopment && task.developmentStage ? (
                  <>
                    <button
                      className="task-dev-detail-action"
                      type="button"
                      title="Esta tarefa já está no fluxo de Desenvolvimento"
                      onClick={() => {
                        window.location.href = "/?mod=ti";
                      }}
                    >
                      <Code2 size={15} /> {developmentStageLabel(task)}
                    </button>
                    {module.canEditDevelopment && (
                      <>
                        <button
                          className="task-dev-detail-action"
                          type="button"
                          disabled={busy}
                          onClick={(event) => {
                            event.currentTarget
                              .closest("details")
                              ?.removeAttribute("open");
                            setChangeVersionOpen(true);
                          }}
                        >
                          <Rocket size={15} /> Trocar versão
                        </button>
                        <button
                          className="task-dev-detail-action"
                          type="button"
                          disabled={busy}
                          onClick={(event) => {
                            event.currentTarget
                              .closest("details")
                              ?.removeAttribute("open");
                            if (
                              window.confirm(
                                "Remover esta tarefa do dev board? Ela continua em Tarefas.",
                              )
                            )
                              void operate(
                                {
                                  action: "removeTaskFromDevelopment",
                                  taskId: task.id,
                                  version: task.version,
                                },
                                "Tarefa removida do dev board.",
                              );
                          }}
                        >
                          <X size={15} /> Remover do dev board
                        </button>
                      </>
                    )}
                  </>
                ) : linkedDevelopment || developmentSubtaskId ? (
                  <button
                    className="task-dev-detail-action"
                    type="button"
                    onClick={() => {
                      if (linkedDevelopment) setLinkedDrawer(true);
                      else
                        window.location.href = `/?mod=ti&subtask=${developmentSubtaskId}`;
                    }}
                  >
                    <Code2 size={15} /> Acessar subtarefa de TI
                  </button>
                ) : (
                  module.canManageDevelopment &&
                  !task.completedAt &&
                  !task.cancelled && (
                    <button
                      className="task-dev-detail-action"
                      type="button"
                      disabled={busy || sentToDevelopment}
                      title="Enviar esta tarefa para o dev board de uma versão"
                      onClick={(event) => {
                        event.currentTarget
                          .closest("details")
                          ?.removeAttribute("open");
                        setSendDevelopmentOpen(true);
                      }}
                    >
                      <Code2 size={15} />{" "}
                      {sentToDevelopment
                        ? "Enviada para Desenvolvimento"
                        : "Enviar para Desenvolvimento"}
                    </button>
                  )
                )}
                {canRequestPriority && (
                  <button
                    type="button"
                    className="task-priority-action"
                    disabled={busy}
                    onClick={() =>
                      void operate(
                        {
                          action: "generateTaskPriority",
                          taskId: task.id,
                          version: task.version,
                        },
                        // Sem aviso para quem pediu: o quadro passa a sinalizar a prioridade.
                        "",
                      )
                    }
                  >
                    <Flag size={15} /> Gerar prioridade
                  </button>
                )}
                {canRemind && (
                  <button
                    type="button"
                    onClick={() =>
                      openReminderComposer({
                        module: "tasks",
                        entityId: task.id,
                        clientId: task.customerCode,
                        customerName: task.customerName,
                        title: task.title,
                        summary: task.description,
                      })
                    }
                  >
                    <Bell size={15} /> Adicionar lembrete
                  </button>
                )}
                {canSchedule && (
                  <button
                    type="button"
                    className="task-agenda-action agenda-detail-action"
                    onClick={() =>
                      openAgendaComposer({
                        module: "tasks",
                        entityId: task.id,
                        clientId: task.customerCode,
                        customerName: task.customerName,
                        title: task.title,
                        summary: task.description,
                      })
                    }
                  >
                    <CalendarDays size={15} />
                    Agendar
                  </button>
                )}
                <BaseAccessButton
                  clientId={task.customerCode}
                  customerId={task.customerId}
                  customerName={task.customerName}
                  title={task.title}
                  className="task-agenda-action"
                />
                <button
                  className="whatsapp-action"
                  disabled={!desktopWhatsappUrl(task.clientWhatsApp)}
                  title={
                    desktopWhatsappUrl(task.clientWhatsApp)
                      ? "Abrir conversa no WhatsApp"
                      : "Cliente sem WhatsApp cadastrado"
                  }
                  onClick={() => {
                    const url = desktopWhatsappUrl(task.clientWhatsApp);
                    if (url) window.location.href = url;
                  }}
                >
                  <MessageSquareText size={15} /> Abrir WhatsApp
                </button>
                {canEdit && task.canModify && (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      className="delete"
                      onClick={async () => {
                        const result = await operate(
                          {
                            action: "deleteTask",
                            taskId: task.id,
                            version: task.version,
                          },
                          "Tarefa excluída com sucesso.",
                        );
                        if (result) onClose();
                      }}
                    >
                      <Trash2 size={15} /> Excluir tarefa
                    </button>
                  </>
                )}
              </RecordOptionsMenu>
            </header>
            <div className="task-action-fields">
              <div className="task-responsible-transfer">
                <label>
                  <span>Responsável</span>
                  {canClaim || canTransferResponsible ? (
                    <SearchablePeopleSelect
                      searchLabel="Responsável da tarefa"
                      disabled={busy}
                      value={responsibleUserId}
                      onChange={(event) =>
                        setResponsibleUserId(event.target.value)
                      }
                    >
                      {!task.assigneeUserId && (
                        <option value="">Fila compartilhada</option>
                      )}
                      {responsibleChoices.map((collaborator) => (
                        <option value={collaborator.id} key={collaborator.id}>
                          {collaborator.name}
                        </option>
                      ))}
                    </SearchablePeopleSelect>
                  ) : (
                    <input
                      aria-label="Responsável da tarefa"
                      value={task.assigneeName || "Fila compartilhada"}
                      readOnly
                    />
                  )}
                </label>
                {(canClaim ||
                  (canTransferResponsible &&
                    responsibleUserId !== task.assigneeUserId)) && (
                  <button
                    type="button"
                    aria-label={
                      canClaim ? "Assumir tarefa" : "Transferir responsável"
                    }
                    title={
                      canClaim
                        ? "Assumir tarefa em meu nome"
                        : "Confirmar transferência do responsável"
                    }
                    disabled={
                      busy ||
                      (!canClaim &&
                        (!responsibleUserId ||
                          responsibleUserId === task.assigneeUserId))
                    }
                    onClick={() =>
                      void operate(
                        {
                          action: "assignTask",
                          taskId: task.id,
                          assigneeUserId: canClaim
                            ? currentUserId
                            : responsibleUserId,
                          version: task.version,
                        },
                        canClaim
                          ? "Tarefa assumida."
                          : "Responsável transferido com sucesso.",
                      )
                    }
                  >
                    <UsersRound size={15} />
                    {canClaim ? "Assumir" : "Transferir"}
                  </button>
                )}
              </div>
              {canRunWorkflow && (
                <label className="status-control">
                  <span>Status</span>
                  <select
                    value={task.statusId}
                    onChange={async (e) => {
                      const target = module.statuses.find(
                        (s) => s.id === e.target.value,
                      );
                      const justification = target?.requiresJustification
                        ? window.prompt("Justificativa obrigatória:")
                        : "";
                      if (target?.requiresJustification && !justification)
                        return;
                      const result = await operate(
                        {
                          action: "changeTaskStatus",
                          taskId: task.id,
                          statusId: e.target.value,
                          justification,
                          version: task.version,
                        },
                        "Status atualizado.",
                      );
                      if (
                        result &&
                        target?.isFinal &&
                        !/cancel/i.test(target.name)
                      )
                        onClose();
                    }}
                  >
                    {availableStatuses.map((s) => (
                      <option value={s.id} key={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {canEdit && has("changePriority") && (
                <label className="priority-control">
                  <span>Prioridade</span>
                  <select
                    value={task.priorityId}
                    onChange={(e) =>
                      void operate(
                        {
                          action: "changeTaskPriority",
                          taskId: task.id,
                          priorityId: e.target.value,
                          version: task.version,
                        },
                        "Prioridade atualizada.",
                      )
                    }
                  >
                    {module.priorities
                      .filter((p) => p.active)
                      .map((p) => (
                        <option value={p.id} key={p.id}>
                          {p.name}
                        </option>
                      ))}
                  </select>
                </label>
              )}
              {canEdit && has("changeSla") && (
                <label className="sla-control">
                  <span>Política de SLA</span>
                  <select
                    value={task.slaPolicyId ?? ""}
                    onChange={(e) =>
                      void operate(
                        {
                          action: "changeTaskSla",
                          taskId: task.id,
                          slaPolicyId: e.target.value || null,
                          version: task.version,
                        },
                        "SLA recalculado.",
                      )
                    }
                  >
                    <option value="">Sem SLA</option>
                    {module.slaPolicies
                      .filter((s) => s.active)
                      .map((s) => (
                        <option value={s.id} key={s.id}>
                          {s.name}
                        </option>
                      ))}
                  </select>
                </label>
              )}
            </div>
            <div className="task-workflow-actions">
              {(canApprove || directComplete) &&
                finalStatus &&
                (awaitingApproval || (directComplete && !task.completedAt)) && (
                  <button
                    className="task-complete-button"
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      const result = await operate(
                        {
                          action: "changeTaskStatus",
                          taskId: task.id,
                          statusId: finalStatus.id,
                          justification: directComplete
                            ? "Concluída pelo coordenador responsável."
                            : "Aprovada pela coordenação.",
                          version: task.version,
                        },
                        directComplete
                          ? "Tarefa concluída com sucesso."
                          : "Tarefa aprovada e concluída com sucesso.",
                      );
                      if (result) onClose();
                    }}
                  >
                    <CheckCircle2 size={17} />{" "}
                    {directComplete ? "Concluir tarefa" : "Aprovar e concluir"}
                  </button>
                )}
              {canApprove && task.completedAt && resumeStatus && (
                <button
                  className="task-resume-control"
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void operate(
                      {
                        action: "changeTaskStatus",
                        taskId: task.id,
                        statusId: resumeStatus.id,
                        justification: "Tarefa retomada.",
                        version: task.version,
                      },
                      "Tarefa retomada com sucesso.",
                    )
                  }
                >
                  <RotateCcw size={16} /> Retomar tarefa
                </button>
              )}

              {canRunWorkflow &&
                approvalStatus &&
                !task.completedAt &&
                task.statusId !== approvalStatus.id && (
                  <button
                    className="task-complete-button"
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void operate(
                        {
                          action: "requestTaskApproval",
                          taskId: task.id,
                          statusId: approvalStatus.id,
                          justification: "Encaminhada para aprovação.",
                          version: task.version,
                        },
                        "Tarefa enviada para aprovação.",
                      )
                    }
                  >
                    <CheckCircle2 size={17} /> Enviar para aprovação
                  </button>
                )}
            </div>
          </section>
          <div className="task-side-list">
            <details
              className="task-client-communication task-more-info task-secondary-card"
              key={task.id + "-communication"}
            >
              <summary>
                <span>
                  <MessageSquareText size={23} />
                  <span className="task-side-label">
                    Comunicação com o cliente
                    <small>{task.clientNotificationState || "Pendente"}</small>
                  </span>
                </span>
                <ChevronDown size={18} />
              </summary>
              <div className="task-client-actions">
                <button
                  className={`contact-action ${task.clientNotificationState === "Avisar Cliente" ? "selected" : ""}`}
                  type="button"
                  disabled={busy || !canInteract}
                  onClick={() => setClientNoticeOpen(true)}
                >
                  <Bell size={15} /> Avisar cliente
                </button>

                <button
                  className={`notify-action ${task.clientNotificationState === "Cliente Informado" ? "selected" : ""}`}
                  disabled={busy || !canInteract}
                  onClick={() =>
                    void operate(
                      {
                        action: "communicateWithClient",
                        taskId: task.id,
                        clientAction: "clientInformed",
                        channel: "Interno",
                        message: `Cliente informado sobre a tarefa ${task.protocol}.`,
                      },
                      "Cliente marcado como informado.",
                    )
                  }
                >
                  <CheckCircle2 size={15} /> Cliente informado
                </button>
                <button
                  className={`no-need-action ${task.clientNotificationState === "Sem Necessidade" ? "selected" : ""}`}
                  disabled={busy || !canInteract}
                  onClick={() =>
                    void operate(
                      {
                        action: "communicateWithClient",
                        taskId: task.id,
                        clientAction: "noNeed",
                        channel: "Interno",
                        message:
                          "Sem necessidade de comunicação com o cliente.",
                      },
                      "Tarefa marcada sem necessidade de aviso.",
                    )
                  }
                >
                  <Check size={15} /> Sem necessidade
                </button>
              </div>
            </details>
            <details
              className="task-more-info task-secondary-card"
              key={task.id}
            >
              <summary>
                <span>
                  <Info size={23} />
                  Mais informações
                </span>
                <ChevronDown size={18} />
              </summary>
              <dl>
                <div>
                  <dt>
                    <CalendarDays size={19} />
                    Última atualização
                  </dt>
                  <dd>{dt(task.updatedAt)}</dd>
                </div>
                <div>
                  <dt>
                    <CalendarDays size={19} />
                    Data prazo
                  </dt>
                  <dd>
                    {taskDeliveryDate(task)
                      ? dt(taskDeliveryDate(task)!)
                      : "Não definida"}
                  </dd>
                </div>
                <div>
                  <dt>
                    <Layers size={19} />
                    Tipo
                  </dt>
                  <dd>{task.typeName || "Não informado"}</dd>
                </div>
                <div>
                  <dt>
                    <UserRound size={19} />
                    Criador
                  </dt>
                  <dd className="task-creator-name">
                    {task.creatorName || "Não informado"}
                  </dd>
                </div>
              </dl>
            </details>
          </div>
        </aside>
      </div>
      {transferOpen && canForwardTask && (
        <TaskTransferModal
          task={task}
          departments={module.departments}
          collaborators={availableAssignees}
          canChangeAssignee={!task.assigneeUserId || isAssignee}
          busy={busy}
          onClose={() => setTransferOpen(false)}
          onTransfer={async (payload) => {
            const result = await operate(
              {
                action: "transferTask",
                taskId: task.id,
                version: task.version,
                recalculateSla: true,
                ...payload,
              },
              "Tarefa encaminhada para o novo setor.",
            );
            if (result) {
              setTransferOpen(false);
              onClose();
            }
            return Boolean(result);
          }}
        />
      )}
      {clientNoticeOpen && (
        <TaskClientNoticeModal
          task={task}
          message={clientNoticeMessage}
          onMessageChange={setClientNoticeMessage}
          busy={busy}
          onClose={() => setClientNoticeOpen(false)}
          onSend={async () => {
            const result = await operate(
              {
                action: "communicateWithClient",
                taskId: task.id,
                clientAction: "requestContact",
                channel: "Interno",
                message: clientNoticeMessage.trim(),
              },
              "Criador, responsável, aprovador e coordenadores dos setores foram avisados para contatar o cliente.",
            );
            if (result) setClientNoticeOpen(false);
            return Boolean(result);
          }}
        />
      )}
      {editing && (
        <TaskEditPortal>
          <EditTaskModal
            task={task}
            module={module}
            customers={customers}
            busy={busy}
            onClose={() => setEditing(false)}
            onSubmit={async (payload) => {
              const result = await operate(
                {
                  action: "updateTask",
                  requireConfirmation: true,
                  taskId: task.id,
                  ...payload,
                },
                "Tarefa atualizada com sucesso.",
              );
              if (result) setEditing(false);
            }}
          />
        </TaskEditPortal>
      )}
      {sendDevelopmentOpen && (
        <SendToDevelopmentModal
          task={task}
          module={module}
          releases={developmentReleasesOf(linkedDevelopmentItems)}
          busy={busy}
          onClose={() => setSendDevelopmentOpen(false)}
          onSend={async (options) => {
            const result = await onSendToDevelopment(task, options);
            if (result) {
              setSentToDevelopment(true);
              setSendDevelopmentOpen(false);
            }
          }}
        />
      )}
      {changeVersionOpen && (
        <SendToDevelopmentModal
          task={task}
          module={module}
          releases={developmentReleasesOf(linkedDevelopmentItems)}
          busy={busy}
          changeVersion
          initialVersionId={task.developmentVersionId ?? ""}
          onClose={() => setChangeVersionOpen(false)}
          onSend={async (options) => {
            const result = await operate(
              {
                action: "changeTaskDevelopmentVersion",
                taskId: task.id,
                developmentVersionId: options.versionId,
                version: task.version,
              },
              "Versão do dev board alterada.",
            );
            if (result) setChangeVersionOpen(false);
          }}
        />
      )}
      {linkedDrawer && linkedDevelopment && (
        <LinkedDevelopmentDrawer
          item={linkedDevelopment}
          taskModule={module}
          user={user}
          onClose={() => setLinkedDrawer(false)}
        />
      )}
      {attachmentPreview && (
        <div
          className="task-media-preview-backdrop"
          onMouseDown={(event) => {
            if (event.currentTarget === event.target) {
              if (attachmentPreview.temporary)
                URL.revokeObjectURL(attachmentPreview.url);
              setAttachmentPreview(null);
            }
          }}
        >
          <section
            className="task-media-preview"
            role="dialog"
            aria-modal="true"
            aria-label={`Visualizar ${attachmentPreview.name}`}
          >
            <header>
              <strong>{attachmentPreview.name}</strong>
              <button
                type="button"
                aria-label="Fechar"
                onClick={() => {
                  if (attachmentPreview.temporary)
                    URL.revokeObjectURL(attachmentPreview.url);
                  setAttachmentPreview(null);
                }}
              >
                <X size={19} />
              </button>
            </header>
            {attachmentPreview.video ? (
              <video controls autoPlay>
                <source src={attachmentPreview.url} />
              </video>
            ) : (
              <img src={attachmentPreview.url} alt={attachmentPreview.name} />
            )}
            <a href={attachmentPreview.url} target="_blank" rel="noreferrer">
              Abrir arquivo em nova guia
            </a>
          </section>
        </div>
      )}
    </Overlay>
  );
}

function TaskCommentComposer({
  taskId,
  busy,
  operate,
  uploadAttachments,
  onPreview,
}: {
  taskId: string;
  busy: boolean;
  operate: Props["operate"];
  uploadAttachments: Props["uploadAttachments"];
  onPreview: (preview: {
    url: string;
    name: string;
    video: boolean;
    temporary?: boolean;
  }) => void;
}) {
  const [comment, setComment] = useState("");
  const [commentFiles, setCommentFiles] = useState<File[]>([]);
  const [showEmojis, setShowEmojis] = useState(false);
  const commentInput = useRef<HTMLTextAreaElement>(null);

  const insertEmoji = (emoji: string) => {
    const input = commentInput.current;
    const start = input?.selectionStart ?? comment.length;
    const end = input?.selectionEnd ?? start;
    const next = `${comment.slice(0, start)}${emoji}${comment.slice(end)}`;
    setComment(next);
    requestAnimationFrame(() => {
      input?.focus();
      input?.setSelectionRange(start + emoji.length, start + emoji.length);
    });
  };
  const [pendingCommentId, setPendingCommentId] = useState<string | null>(null);
  const [commentError, setCommentError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const sending = useRef(false);
  const submitComment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (
      busy ||
      sending.current ||
      (!pendingCommentId && !comment.trim() && commentFiles.length === 0)
    )
      return;
    sending.current = true;
    setSubmitting(true);
    try {
      try {
        taskUploadBatches(commentFiles);
      } catch (error) {
        setCommentError(
          error instanceof Error
            ? error.message
            : "Confira os arquivos selecionados.",
        );
        return;
      }
      setCommentError("");
      const result = pendingCommentId
        ? { id: pendingCommentId }
        : await operate(
            {
              action: "addTaskComment",
              taskId,
              body: comment,
              commentHasAttachments: commentFiles.length > 0,
              commentAttachmentCount: commentFiles.length,
            },
            "",
          );
      if (!result) return;
      if (commentFiles.length) {
        if (!result.id) {
          setCommentError(
            "O comentário foi salvo, mas não foi possível vincular os arquivos. Reabra a tarefa para anexá-los.",
          );
          return;
        }
        setPendingCommentId(result.id);
        if (
          !(await uploadAttachments(taskId, commentFiles, result.id, (sent) =>
            setCommentFiles((current) =>
              current.filter((file) => !sent.includes(file)),
            ),
          ))
        ) {
          setCommentError(
            "O comentário ainda não foi publicado. Reenvie os anexos pendentes para concluir.",
          );
          return;
        }
      }
      if (pendingCommentId || commentFiles.length) {
        if (
          !(await operate(
            { action: "publishTaskComment", taskId, id: result.id },
            "",
          ))
        ) {
          setCommentError(
            "Os arquivos estão salvos. Clique em enviar para concluir a publicação.",
          );
          return;
        }
      }
      setPendingCommentId(null);
      setComment("");
      setCommentFiles([]);
      setShowEmojis(false);
    } catch {
      setCommentError(
        "Falha ao enviar. Tente novamente; os anexos pendentes foram mantidos.",
      );
    } finally {
      sending.current = false;
      setSubmitting(false);
    }
  };

  return (
    <>
      {commentError && <p role="alert">{commentError}</p>}
      {submitting && <p role="status">Enviando comentário e anexos…</p>}
      <form
        data-comment-composer="true"
        onSubmit={submitComment}
        aria-busy={submitting}
      >
        <label htmlFor="task-comment" className="sr-only">
          Adicionar comentário
        </label>
        <CommentEditor
          autoGrow
          data-comment-input="true"
          ref={commentInput}
          id="task-comment"
          rows={1}
          readOnly={!!pendingCommentId || submitting}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Escreva uma mensagem…"
        />
        <div className="task-comment-tools">
          <button
            disabled={busy || submitting || !!pendingCommentId}
            className={showEmojis ? "active" : ""}
            type="button"
            onClick={() => setShowEmojis((value) => !value)}
            aria-label="Adicionar emoji"
            title="Adicionar emoji"
          >
            <Smile size={17} />
          </button>
          <label className="comment-file-picker" title="Anexar arquivos">
            <Paperclip size={17} />
            <span className="sr-only">Anexar arquivos</span>
            <input
              disabled={submitting || !!pendingCommentId}
              type="file"
              multiple
              onChange={(event) =>
                setCommentFiles((current) =>
                  mergeSelectedFiles(
                    current,
                    Array.from(event.target.files ?? []),
                  ),
                )
              }
            />
          </label>
          {showEmojis && (
            <div className="task-emoji-picker" aria-label="Emojis rápidos">
              {["😀", "👍", "✅", "🎯", "🚨", "🙏", "📌", "💬", "📎", "🚀"].map(
                (emoji) => (
                  <button
                    type="button"
                    disabled={busy || submitting || !!pendingCommentId}
                    onClick={() => insertEmoji(emoji)}
                    key={emoji}
                    aria-label={`Inserir ${emoji}`}
                  >
                    {emoji}
                  </button>
                ),
              )}
            </div>
          )}
        </div>
        {commentFiles.length > 0 && (
          <div className="comment-selected-files">
            {commentFiles.map((file) => (
              <div
                className="task-selected-file"
                key={`${file.name}-${file.lastModified}`}
              >
                <button
                  type="button"
                  onClick={() => {
                    if (
                      /^(image\/(png|jpeg|gif|webp|avif)|video\/(mp4|webm|ogg|quicktime))$/.test(
                        file.type,
                      )
                    )
                      onPreview({
                        url: URL.createObjectURL(file),
                        name: file.name,
                        video: file.type.startsWith("video/"),
                        temporary: true,
                      });
                    else downloadSelectedTaskFile(file);
                  }}
                >
                  <Paperclip size={13} />
                  {file.name}
                  <small>Clique para visualizar</small>
                </button>
                <button
                  type="button"
                  disabled={busy || submitting || !!pendingCommentId}
                  aria-label={"Remover " + file.name}
                  title="Remover arquivo selecionado"
                  onClick={() =>
                    setCommentFiles((current) =>
                      current.filter((item) => item !== file),
                    )
                  }
                >
                  <X size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
        <footer>
          <small>
            {comment.length} caracteres · {commentFiles.length} arquivo(s)
          </small>
          <button
            data-comment-submit="true"
            disabled={
              busy ||
              submitting ||
              (!pendingCommentId &&
                !comment.trim() &&
                commentFiles.length === 0)
            }
          >
            <Send size={17} />
            <span className="sr-only">Enviar</span>
          </button>
        </footer>
      </form>
    </>
  );
}

function downloadSelectedTaskFile(file: File) {
  const url = URL.createObjectURL(
    new Blob([file], { type: "application/octet-stream" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
const isImageFile = (fileName: string) =>
  /\.(avif|gif|jpe?g|png|webp)$/i.test(fileName);
const isVideoFile = (fileName: string) =>
  /\.(mp4|mov|m4v|webm|ogg)$/i.test(fileName);

function TaskAttachmentPreview({
  attachment,
  canDelete,
  busy,
  onDelete,
  onPreview,
}: {
  attachment: CorporateTask["attachments"][number];
  canDelete: boolean;
  busy: boolean;
  onDelete: (attachmentId: string) => Promise<boolean>;
  onPreview: (preview: { url: string; name: string; video: boolean }) => void;
}) {
  const media =
    isImageFile(attachment.fileName) || isVideoFile(attachment.fileName);
  const Icon = /\.(xlsx?|csv)$/i.test(attachment.fileName)
    ? FileSpreadsheet
    : FileText;
  return (
    <article className="task-attachment-link">
      {media ? (
        <button
          type="button"
          onClick={() =>
            onPreview({
              url: attachment.url,
              name: attachment.fileName,
              video: isVideoFile(attachment.fileName),
            })
          }
        >
          <Icon
            size={18}
            className={Icon === FileSpreadsheet ? "spreadsheet" : ""}
          />
          <span>
            <b>{attachment.fileName}</b>
            <small>
              {((attachment.sizeBytes ?? 0) / 1024 / 1024).toLocaleString(
                "pt-BR",
                { maximumFractionDigits: 1 },
              )}{" "}
              MB
            </small>
          </span>
        </button>
      ) : (
        <FilePreview
          url={attachment.url}
          name={attachment.fileName}
          size={attachment.sizeBytes}
        />
      )}
      {canDelete && (
        <button
          className="delete"
          type="button"
          disabled={busy}
          onClick={() => void onDelete(attachment.id)}
          aria-label={`Excluir ${attachment.fileName}`}
        >
          <Trash2 size={14} />
        </button>
      )}
    </article>
  );
}

export function CatalogsModule({
  module,
  section,
  onSection,
  canManage,
  busy,
  operate,
}: {
  module: TaskModuleData;
  section: CatalogSection;
  onSection: (section: CatalogSection) => void;
  canManage: boolean;
  busy: boolean;
  operate: Props["operate"];
}) {
  const pages: Record<CatalogSection, { title: string; description: string }> =
    {
      departments: {
        title: "Setores",
        description:
          "Organize as áreas da empresa, coordenadores e regras de encaminhamento.",
      },
      types: {
        title: "Tipos de tarefa",
        description:
          "Configure os tipos disponíveis, setores responsáveis, fluxo, prioridade e SLA padrão.",
      },
      priorities: {
        title: "Prioridades",
        description:
          "Defina a criticidade, identificação visual e prazo padrão das demandas.",
      },
      statuses: {
        title: "Etapas do Kanban",
        description:
          "Configure as etapas, a ordem e as regras de movimentação das tarefas em um único cadastro.",
      },
      kanban: {
        title: "Etapas do Kanban",
        description:
          "Configure as etapas, a ordem e as regras de movimentação das tarefas em um único cadastro.",
      },
      sla: {
        title: "Políticas de SLA",
        description:
          "Defina somente o prazo em dias úteis; a contagem começa quando a tarefa é criada.",
      },
      people: {
        title: "Colaboradores",
        description:
          "Gerencie cargo, contato, situação, setores e responsabilidades de coordenação.",
      },
    };
  const page = pages[section];
  return (
    <div className="catalogs-module">
      <header className="catalog-page-heading module-page-header">
        <div className="module-page-title">
          <span className="module-page-title-icon">
            <Settings size={21} />
          </span>
          <span className="module-page-copy">
            <span className="eyebrow">CADASTROS DO SISTEMA</span>
            <h1>{page.title}</h1>
            <p>{page.description}</p>
          </span>
        </div>
        <span className="catalog-page-context module-page-actions">
          Cadastros <ChevronRight size={13} /> {page.title}
        </span>
      </header>
      <nav className="task-catalog-tabs" aria-label="Cadastros de tarefas">
        {(
          [
            ["types", "Tipo"],
            ["priorities", "Prioridade"],
            ["sla", "SLA"],
            ["statuses", "Etapas do Kanban"],
          ] as Array<[CatalogSection, string]>
        ).map(([key, label]) => (
          <button
            className={
              (section === "kanban" ? "statuses" : section) === key
                ? "active"
                : ""
            }
            onClick={() => onSection(key)}
            key={key}
          >
            {label}
          </button>
        ))}
      </nav>
      {!canManage && (
        <div className="readonly-note">
          Seu grupo possui acesso de consulta. Para alterar cadastros, habilite
          “Administrar” na tela Cadastros.
        </div>
      )}
      <TaskSettings
        key={section === "kanban" ? "statuses" : section}
        module={module}
        tab={section === "kanban" ? "statuses" : section}
        onTab={onSection}
        canManage={canManage}
        busy={busy}
        operate={operate}
      />
    </div>
  );
}

function TaskSettings({
  module,
  tab,
  onTab,
  canManage,
  busy,
  operate,
}: {
  module: TaskModuleData;
  tab: CatalogSection;
  onTab: (section: CatalogSection) => void;
  canManage: boolean;
  busy: boolean;
  operate: Props["operate"];
}) {
  const [editingId, setEditingId] = useState<string | null | undefined>(null);
  const submit =
    (action: string, success: string) =>
    async (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const form = e.currentTarget;
      const f = new FormData(form);
      const payload: Record<string, unknown> = Object.fromEntries(f);
      payload.id = editingId;
      payload.active = f.has("active");
      if (action === "saveTaskDepartment") {
        payload.requiresAssigneeOnTransfer = f.has(
          "requiresAssigneeOnTransfer",
        );
        payload.coordinatorUserIds = f.getAll("coordinatorUserIds");
        payload.approverUserId = f.get("approverUserId") || null;
      }
      if (action === "saveTaskPriority") {
        payload.severityOrder = Number(f.get("severityOrder"));
        payload.defaultDueMinutes = f.get("defaultDueMinutes")
          ? Number(f.get("defaultDueMinutes"))
          : null;
      }
      if (action === "saveTaskStatus") {
        payload.name = String(f.get("name") || "").trim();
        payload.kanbanColumn = payload.name;
        payload.departmentId = f.get("departmentId") || null;
        payload.displayOrder = Number(f.get("displayOrder"));
        payload.isInitial = f.has("isInitial");
        payload.isFinal = f.has("isFinal");
        payload.requiresJustification = f.has("requiresJustification");
        payload.acceptsNewTasks = f.has("acceptsNewTasks");
        payload.manualMovement = f.has("manualMovement");
      }
      if (await operate({ action, ...payload }, success)) {
        form.reset();
        setEditingId(null);
      }
    };
  const department = module.departments.find((item) => item.id === editingId);
  const priority = module.priorities.find((item) => item.id === editingId);
  const status = module.statuses.find((item) => item.id === editingId);
  const removeCatalog = async (catalog: string, id: string, label: string) => {
    await operate(
      { action: "deleteTaskCatalog", catalog, id },
      `${label} desativado com histórico preservado.`,
    );
    setEditingId(null);
  };
  const toggleCatalog = async (catalog: string, id: string, label: string) => {
    if (catalog === "departments") {
      const item = module.departments.find((entry) => entry.id === id);
      if (item)
        await operate(
          {
            action: "saveTaskDepartment",
            id,
            name: item.name,
            catalogDescription: item.description,
            requiresAssigneeOnTransfer: item.requiresAssigneeOnTransfer,
            approverUserId: item.approverUserId || null,
            coordinatorUserIds: item.coordinatorUserIds,
            active: !item.active,
          },
          item.active
            ? `${label} bloqueado temporariamente.`
            : `${label} reativado com sucesso.`,
        );
    }
    if (catalog === "priorities") {
      const item = module.priorities.find((entry) => entry.id === id);
      if (item)
        await operate(
          {
            action: "saveTaskPriority",
            id,
            name: item.name,
            severityOrder: item.severityOrder,
            color: item.color,
            defaultDueMinutes: item.defaultDueMinutes,
            active: !item.active,
          },
          item.active
            ? `${label} bloqueado temporariamente.`
            : `${label} reativado com sucesso.`,
        );
    }
    if (catalog === "statuses") {
      const item = module.statuses.find((entry) => entry.id === id);
      if (item)
        await operate(
          {
            action: "saveTaskStatus",
            id,
            name: item.name,
            departmentId: item.departmentId,
            displayOrder: item.displayOrder,
            kanbanColumn: item.kanbanColumn,
            isInitial: item.isInitial,
            isFinal: item.isFinal,
            acceptsNewTasks: item.acceptsNewTasks,
            manualMovement: item.manualMovement,
            requiresJustification: item.requiresJustification,
            active: !item.active,
          },
          item.active
            ? `${label} bloqueado temporariamente.`
            : `${label} reativado com sucesso.`,
        );
    }
    if (catalog === "types") {
      const item = module.types.find((entry) => entry.id === id);
      if (item)
        await operate(
          {
            action: "saveTaskType",
            id,
            name: item.name,
            catalogDescription: item.description,
            defaultPriorityId: item.defaultPriorityId,
            defaultSlaPolicyId: item.defaultSlaPolicyId,
            initialStatusId: item.initialStatusId,
            departmentIds: item.departmentIds,
            allowedStatusIds: item.allowedStatusIds,
            active: !item.active,
          },
          item.active
            ? `${label} bloqueado temporariamente.`
            : `${label} reativado com sucesso.`,
        );
    }
    if (catalog === "sla") {
      const item = module.slaPolicies.find((entry) => entry.id === id);
      if (item)
        await operate(
          {
            action: "saveTaskSla",
            id,
            name: item.name,
            departmentId: item.departmentId,
            typeId: item.taskTypeId,
            priorityId: item.priorityId,
            firstResponseMinutes: item.firstResponseMinutes,
            serviceStartMinutes: item.serviceStartMinutes,
            completionMinutes: item.completionMinutes,
            businessDays: item.businessDays,
            businessStart: item.businessStart,
            businessEnd: item.businessEnd,
            alertBeforeMinutes: item.alertBeforeMinutes,
            escalationMinutes: item.escalationMinutes,
            pauseStatusIds: item.pauseStatusIds,
            recalculateSla: item.recalculateOnTransfer,
            active: !item.active,
          },
          item.active
            ? `${label} bloqueado temporariamente.`
            : `${label} reativado com sucesso.`,
        );
    }
  };
  return (
    <TaskCatalogActions.Provider
      value={{ remove: removeCatalog, toggle: toggleCatalog }}
    >
      <div className={`task-settings ${canManage ? "" : "readonly"}`}>
        <section>
          {tab === "sla" && (
            <SimpleSlaEditor
              module={module}
              editingId={editingId}
              setEditingId={setEditingId}
              busy={busy}
              operate={operate}
            />
          )}
          {tab === "departments" && (
            <Catalog
              title="Setores"
              editingId={editingId}
              onEdit={setEditingId}
              items={module.departments.map((d) => ({
                id: d.id,
                title: d.name,
                subtitle: d.description,
                active: d.active,
              }))}
            >
              <form
                key={editingId ?? "new"}
                onSubmit={submit("saveTaskDepartment", "Setor salvo.")}
              >
                <input
                  name="name"
                  required
                  placeholder="Nome do setor"
                  defaultValue={department?.name}
                />
                <input
                  name="catalogDescription"
                  placeholder="Descrição"
                  defaultValue={department?.description}
                />
                <label>
                  <input
                    type="checkbox"
                    name="requiresAssigneeOnTransfer"
                    defaultChecked={department?.requiresAssigneeOnTransfer}
                  />{" "}
                  Exigir responsável
                </label>
                <DepartmentApproverFields
                  people={module.collaborators
                    .filter((c) => c.active)
                    .map((c) => ({ id: c.id, label: c.name }))}
                  coordinatorUserIds={department?.coordinatorUserIds ?? []}
                  approverUserId={department?.approverUserId}
                  disabled={busy}
                />
                <ActiveField value={department?.active} />
                <FormButtons
                  editing={!!department}
                  busy={busy}
                  onCancel={() => setEditingId(null)}
                  label="setor"
                />
              </form>
            </Catalog>
          )}
          {tab === "priorities" && (
            <Catalog
              title="Prioridades"
              editingId={editingId}
              onEdit={setEditingId}
              items={module.priorities.map((p) => ({
                id: p.id,
                title: p.name,
                subtitle: `Ordem ${p.severityOrder} · prazo ${p.defaultDueMinutes ?? "—"} min`,
                active: p.active,
                color: p.color,
              }))}
            >
              <form
                key={editingId ?? "new"}
                onSubmit={submit("saveTaskPriority", "Prioridade salva.")}
              >
                <input
                  name="name"
                  required
                  placeholder="Nome"
                  defaultValue={priority?.name}
                />
                <input
                  name="severityOrder"
                  required
                  type="number"
                  placeholder="Ordem"
                  min="0"
                  defaultValue={
                    priority?.severityOrder ??
                    Math.max(
                      0,
                      ...module.priorities.map((p) => p.severityOrder),
                    ) + 1
                  }
                />
                <input
                  name="color"
                  type="color"
                  defaultValue={priority?.color ?? "#2563eb"}
                />
                <input
                  name="defaultDueMinutes"
                  type="number"
                  placeholder="Prazo padrão (min)"
                  defaultValue={priority?.defaultDueMinutes ?? ""}
                />
                <ActiveField value={priority?.active} />
                <FormButtons
                  editing={!!priority}
                  busy={busy}
                  onCancel={() => setEditingId(null)}
                  label="prioridade"
                />
              </form>
            </Catalog>
          )}
          {tab === "statuses" && (
            <Catalog
              title="Etapas do Kanban"
              editingId={editingId}
              onEdit={setEditingId}
              items={module.statuses.map((s) => ({
                id: s.id,
                title: s.name,
                subtitle: `${module.departments.find((department) => department.id === s.departmentId)?.name ?? "Todos os setores"} · posição ${s.displayOrder}${s.isInitial ? " · inicial" : ""}${s.isFinal ? " · final" : ""}`,
                active: s.active,
              }))}
            >
              <form
                className="task-status-form"
                key={editingId ?? "new"}
                onSubmit={submit("saveTaskStatus", "Etapa do Kanban salva.")}
              >
                <label className="catalog-field">
                  <span>Nome da etapa *</span>
                  <input
                    name="name"
                    required
                    maxLength={120}
                    placeholder="Ex.: Em análise"
                    defaultValue={status?.name}
                    autoFocus
                  />
                </label>
                <label className="catalog-field">
                  <span>Setor</span>
                  <select
                    name="departmentId"
                    defaultValue={status?.departmentId ?? ""}
                  >
                    <option value="">Todos os setores</option>
                    {module.departments
                      .filter(
                        (department) =>
                          department.active ||
                          department.id === status?.departmentId,
                      )
                      .map((department) => (
                        <option value={department.id} key={department.id}>
                          {department.name}
                        </option>
                      ))}
                  </select>
                </label>
                <label className="catalog-field">
                  <span>Posição no Kanban</span>
                  <input
                    name="displayOrder"
                    type="number"
                    min="0"
                    required
                    defaultValue={
                      status?.displayOrder ??
                      Math.max(
                        0,
                        ...module.statuses.map((s) => s.displayOrder),
                      ) + 1
                    }
                  />
                </label>
                <label>
                  <input
                    name="isInitial"
                    type="checkbox"
                    defaultChecked={status?.isInitial}
                  />{" "}
                  Primeira etapa
                </label>
                <label>
                  <input
                    name="isFinal"
                    type="checkbox"
                    defaultChecked={status?.isFinal}
                  />{" "}
                  Etapa final
                </label>
                <label>
                  <input
                    name="acceptsNewTasks"
                    type="checkbox"
                    defaultChecked={status?.acceptsNewTasks ?? true}
                  />{" "}
                  Recebe novas tarefas
                </label>
                <label>
                  <input
                    name="manualMovement"
                    type="checkbox"
                    defaultChecked={status?.manualMovement ?? true}
                  />{" "}
                  Permite movimentação
                </label>
                <label>
                  <input
                    name="requiresJustification"
                    type="checkbox"
                    defaultChecked={status?.requiresJustification}
                  />{" "}
                  Exige justificativa
                </label>
                <ActiveField value={status?.active} />
                <FormButtons
                  editing={!!status}
                  busy={busy}
                  onCancel={() => setEditingId(null)}
                  label="etapa"
                />
              </form>
            </Catalog>
          )}
          {tab === "types" && (
            <TaskTypeEditor
              module={module}
              editingId={editingId}
              setEditingId={setEditingId}
              busy={busy}
              operate={operate}
            />
          )}
          {tab === "people" && (
            <div className="catalog-page-content">
              <div className="catalog-form collaborator-create-card">
                <div className="catalog-card-heading">
                  <span>NOVO COLABORADOR</span>
                  <h2>Cadastrar colaborador</h2>
                  <p>
                    Inclua os dados de contato e defina em quais setores o
                    colaborador poderá receber tarefas.
                  </p>
                </div>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const form = e.currentTarget;
                    const f = new FormData(form);
                    const saved = await operate(
                      {
                        action: "createTaskCollaborator",
                        displayName: f.get("displayName"),
                        email: f.get("email"),
                        phone: f.get("phone"),
                        jobTitle: f.get("jobTitle"),
                        departmentIds: f.getAll("departmentIds"),
                        coordinatorDepartmentIds: f.getAll(
                          "coordinatorDepartmentIds",
                        ),
                        active: f.has("active"),
                      },
                      "Colaborador cadastrado.",
                    );
                    if (saved) form.reset();
                  }}
                >
                  <label className="catalog-field">
                    <span>Nome completo *</span>
                    <input
                      name="displayName"
                      required
                      minLength={2}
                      placeholder="Ex.: Maria Oliveira"
                      autoComplete="name"
                    />
                  </label>
                  <label className="catalog-field">
                    <span>E-mail *</span>
                    <input
                      name="email"
                      required
                      type="email"
                      placeholder="maria@dontus.com.br"
                      autoComplete="email"
                    />
                  </label>
                  <label className="catalog-field">
                    <span>Telefone</span>
                    <PhoneInput
                      name="phone"
                      type="tel"
                      placeholder="(00) 00000-0000"
                      autoComplete="tel"
                    />
                  </label>
                  <label className="catalog-field">
                    <span>Cargo</span>
                    <input
                      name="jobTitle"
                      placeholder="Ex.: Analista de suporte"
                      autoComplete="organization-title"
                    />
                  </label>
                  <CheckGroup
                    legend="Setores"
                    name="departmentIds"
                    values={module.departments
                      .filter((d) => d.active)
                      .map((d) => ({ id: d.id, label: d.name }))}
                    selected={[]}
                  />
                  <CheckGroup
                    legend="Coordena (selecione também em Setores)"
                    name="coordinatorDepartmentIds"
                    values={module.departments
                      .filter((d) => d.active)
                      .map((d) => ({ id: d.id, label: d.name }))}
                    selected={[]}
                  />
                  <ActiveField />
                  <span className="catalog-form-actions">
                    <button disabled={busy} type="submit">
                      <UserRound size={15} /> Cadastrar colaborador
                    </button>
                  </span>
                </form>
              </div>
              <div className="catalog-records-heading">
                <div>
                  <h2>Colaboradores cadastrados</h2>
                  <p>
                    Usuários inativos permanecem no histórico, mas não recebem
                    novas tarefas.
                  </p>
                </div>
                <b>{module.collaborators.length} registro(s)</b>
              </div>
              <div className="collaborator-list">
                <PaginatedItems label="registros">
                  {module.collaborators.map((c) => (
                    <form
                      key={c.id}
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const f = new FormData(e.currentTarget);
                        await operate(
                          {
                            action: "saveTaskCollaborator",
                            userId: c.id,
                            phone: f.get("phone"),
                            jobTitle: f.get("jobTitle"),
                            departmentIds: f.getAll("departmentIds"),
                            coordinatorDepartmentIds: f.getAll(
                              "coordinatorDepartmentIds",
                            ),
                            active: f.has("active"),
                          },
                          "Colaborador atualizado.",
                        );
                      }}
                    >
                      <div className="collaborator-identity">
                        <CollaboratorAvatar collaborator={c} />
                        <span>
                          <b>{c.name}</b>
                          <small>{c.email}</small>
                        </span>
                      </div>
                      <PhoneInput
                        name="phone"
                        defaultValue={c.phone}
                        placeholder="Telefone"
                        aria-label={`Telefone de ${c.name}`}
                      />
                      <input
                        name="jobTitle"
                        defaultValue={c.jobTitle}
                        placeholder="Cargo"
                        aria-label={`Cargo de ${c.name}`}
                      />
                      <CheckGroup
                        legend="Setores"
                        name="departmentIds"
                        values={module.departments.map((d) => ({
                          id: d.id,
                          label: d.name,
                        }))}
                        selected={c.departmentIds}
                      />
                      <CheckGroup
                        legend="Coordena"
                        name="coordinatorDepartmentIds"
                        values={module.departments.map((d) => ({
                          id: d.id,
                          label: d.name,
                        }))}
                        selected={c.coordinatorDepartmentIds}
                      />
                      <ActiveField value={c.active} />
                      <button disabled={busy}>Salvar alterações</button>
                    </form>
                  ))}
                </PaginatedItems>
              </div>
            </div>
          )}
        </section>
      </div>
    </TaskCatalogActions.Provider>
  );
}

function LegacyCatalog({
  title,
  items,
  editingId,
  onEdit,
  children,
}: {
  title: string;
  items: Array<{
    id: string;
    title: string;
    subtitle: string;
    active: boolean;
    color?: string;
  }>;
  editingId: string | null;
  onEdit: (id: string) => void;
  children: React.ReactNode;
}) {
  const actions = useContext(TaskCatalogActions);
  const catalog = (
    {
      Setores: "departments",
      Prioridades: "priorities",
      Status: "statuses",
      Kanban: "statuses",
      "Tipos de tarefa": "types",
      "Políticas de SLA": "sla",
    } as Record<string, string>
  )[title];
  return (
    <div className="catalog-page-content" aria-label={title}>
      <div className="catalog-form">
        <div className="catalog-card-heading">
          <span>{editingId ? "EDITANDO REGISTRO" : "NOVO REGISTRO"}</span>
          <h2>
            {editingId
              ? `Editar ${title.toLocaleLowerCase("pt-BR")}`
              : `Cadastrar ${title.toLocaleLowerCase("pt-BR")}`}
          </h2>
          <p>
            Cadastros inativos deixam de aparecer imediatamente nas seleções
            operacionais.
          </p>
        </div>
        {children}
      </div>
      <div className="catalog-records-heading">
        <div>
          <h2>{title} cadastrados</h2>
          <p>
            Itens inativos permanecem aqui para edição, reativação ou exclusão
            definitiva.
          </p>
        </div>
        <b>
          {items.filter((item) => item.active).length} ativo(s) de{" "}
          {items.length}
        </b>
      </div>
      <div className="catalog-list">
        <PaginatedItems label="registros">
          {items.map((item) => (
            <article
              className={editingId === item.id ? "selected" : ""}
              key={item.id}
            >
              <i
                style={{
                  background:
                    item.color ?? (item.active ? "#22c55e" : "#94a3b8"),
                }}
              />
              <span>
                <b>{item.title}</b>
                <small>{item.subtitle || "Sem descrição"}</small>
              </span>
              <em className={item.active ? "active" : "inactive"}>
                {item.active ? "Ativo" : "Inativo"}
              </em>
              <button type="button" onClick={() => onEdit(item.id)}>
                Editar
              </button>
              {actions && catalog && (
                <button
                  type="button"
                  className="catalog-delete-action"
                  onClick={() =>
                    void actions.remove(catalog, item.id, item.title)
                  }
                >
                  <Trash2 size={14} /> Desativar
                </button>
              )}
            </article>
          ))}
        </PaginatedItems>
      </div>
    </div>
  );
}

function Catalog({
  title,
  items,
  editingId,
  onEdit,
  children,
}: {
  title: string;
  items: Array<{
    id: string;
    title: string;
    subtitle: string;
    active: boolean;
    color?: string;
  }>;
  editingId: string | null | undefined;
  onEdit: (id: string | null | undefined) => void;
  children: React.ReactNode;
}) {
  const actions = useContext(TaskCatalogActions);
  const catalog =
    title === "Setores"
      ? "departments"
      : title === "Prioridades"
        ? "priorities"
        : ["Status", "Kanban", "Etapas do Kanban"].includes(title)
          ? "statuses"
          : title === "Tipos de tarefa"
            ? "types"
            : title === "Políticas de SLA"
              ? "sla"
              : "";
  const [showInactive, setShowInactive] = useState(false);
  const visibleItems = items.filter((item) => item.active || showInactive);
  const singular =
    (
      {
        Setores: "setor",
        Prioridades: "prioridade",
        "Etapas do Kanban": "etapa do Kanban",
        "Tipos de tarefa": "tipo de tarefa",
        "Políticas de SLA": "política de SLA",
      } as Record<string, string>
    )[title] ?? title;
  const editorTitle = `${editingId ? "Editar" : ["setor", "tipo de tarefa"].includes(singular) ? "Novo" : "Nova"} ${singular}`;
  const editorOpen = editingId !== null;
  return (
    <div className="catalog-page-content catalog-list-page" aria-label={title}>
      <div className="catalog-records-heading">
        <div>
          <h2>{title}</h2>
          <p>
            Itens inativos permanecem disponíveis para edição e reativação. O
            histórico é preservado.
          </p>
        </div>
        <span>
          <b>
            {items.filter((item) => item.active).length} ativo(s) de{" "}
            {items.length}
          </b>
          <label className="catalog-show-inactive">
            <input
              type="checkbox"
              checked={showInactive}
              onChange={(event) => setShowInactive(event.target.checked)}
            />{" "}
            Mostrar inativos
          </label>
          <button
            className="primary-button"
            type="button"
            onClick={() => onEdit(undefined)}
          >
            <Plus size={16} /> Novo cadastro
          </button>
        </span>
      </div>
      <div className="catalog-list">
        {visibleItems.length === 0 && (
          <p className="catalog-empty">
            Nenhum cadastro ativo encontrado. Marque “Mostrar inativos” para
            consultar e reativar registros.
          </p>
        )}
        <PaginatedItems label="registros">
          {visibleItems.map((item) => (
            <article
              className={editingId === item.id ? "selected" : ""}
              key={item.id}
            >
              <i
                style={{
                  background:
                    item.color ?? (item.active ? "#22c55e" : "#94a3b8"),
                }}
              />
              <span>
                <b>{item.title}</b>
                <small>{item.subtitle || "Sem descrição"}</small>
              </span>
              <em className={item.active ? "active" : "inactive"}>
                {item.active ? "Ativo" : "Inativo"}
              </em>
              {actions && catalog && (
                <button
                  type="button"
                  className={`catalog-icon-button ${item.active ? "lock" : "unlock"}`}
                  onClick={() =>
                    void actions.toggle(catalog, item.id, item.title)
                  }
                  aria-label={
                    item.active
                      ? `Bloquear ${item.title}`
                      : `Reativar ${item.title}`
                  }
                  title={
                    item.active
                      ? "Bloquear temporariamente"
                      : "Reativar cadastro"
                  }
                >
                  <Power size={14} />
                </button>
              )}
              <button type="button" onClick={() => onEdit(item.id)}>
                Editar
              </button>
            </article>
          ))}
        </PaginatedItems>
      </div>
      {editorOpen && (
        <div
          className="modal-backdrop catalog-editor-backdrop"
          onMouseDown={(event) =>
            event.currentTarget === event.target && onEdit(null)
          }
        >
          <div
            className="modal task-catalog-modal"
            role="dialog"
            aria-modal="true"
            aria-label={editorTitle}
          >
            <div className="modal-head">
              <div>
                <span className="eyebrow">CADASTROS · TAREFAS</span>
                <h2>{editorTitle}</h2>
                <p>
                  As alterações ficam disponíveis imediatamente nas seleções do
                  sistema.
                </p>
              </div>
              <button
                className="icon-button"
                type="button"
                onClick={() => onEdit(null)}
                aria-label="Fechar"
              >
                <X size={20} />
              </button>
            </div>
            <div className="catalog-form">{children}</div>
          </div>
        </div>
      )}
    </div>
  );
}

function TaskTypeEditor({
  module,
  editingId,
  setEditingId,
  busy,
  operate,
}: {
  module: TaskModuleData;
  editingId: string | null | undefined;
  setEditingId: (id: string | null | undefined) => void;
  busy: boolean;
  operate: Props["operate"];
}) {
  const type = module.types.find((entry) => entry.id === editingId);
  return (
    <Catalog
      title="Tipos de tarefa"
      editingId={editingId}
      onEdit={setEditingId}
      items={module.types.map((entry) => ({
        id: entry.id,
        title: entry.name,
        subtitle: entry.description,
        active: entry.active,
      }))}
    >
      <TaskTypeForm
        key={editingId ?? "new"}
        module={module}
        type={type}
        busy={busy}
        onCancel={() => setEditingId(null)}
        onSave={async (payload) => {
          if (
            await operate(
              { action: "saveTaskType", id: editingId, ...payload },
              "Tipo de tarefa e etapas salvos.",
            )
          )
            setEditingId(null);
        }}
      />
    </Catalog>
  );
}

function TaskTypeForm({
  module,
  type,
  busy,
  onCancel,
  onSave,
}: {
  module: TaskModuleData;
  type?: TaskType;
  busy: boolean;
  onCancel: () => void;
  onSave: (payload: Record<string, unknown>) => Promise<void>;
}) {
  const [departmentIds, setDepartmentIds] = useState(type?.departmentIds ?? []);
  const [requestedInitial, setRequestedInitial] = useState(
    type?.initialStatusId ?? "",
  );
  const [selectedStatuses, setSelectedStatuses] = useState(
    type?.allowedStatusIds ?? [],
  );
  const [error, setError] = useState("");
  const departments = module.departments.filter((entry) => entry.active);
  const selectedDepartments = departmentIds.filter((id) =>
    departments.some((entry) => entry.id === id),
  );
  const statuses = module.statuses.filter(
    (entry) =>
      entry.active &&
      (!entry.departmentId || selectedDepartments.includes(entry.departmentId)),
  );
  const initialOptions = initialTaskStatuses(statuses, selectedDepartments);
  const initialId = taskInitialSelection(initialOptions, requestedInitial);
  const toggle = (ids: string[], id: string) =>
    ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id];
  return (
    <form
      className="catalog-complex-form task-type-form"
      onSubmit={async (event) => {
        event.preventDefault();
        if (!selectedDepartments.length || !initialId) {
          setError(
            "Selecione ao menos um setor e uma etapa inicial ativa que receba novas tarefas.",
          );
          return;
        }
        const form = new FormData(event.currentTarget);
        setError("");
        await onSave({
          name: form.get("name"),
          catalogDescription: form.get("catalogDescription"),
          defaultPriorityId: form.get("defaultPriorityId") || null,
          defaultSlaPolicyId: form.get("defaultSlaPolicyId") || null,
          departmentIds: selectedDepartments,
          initialStatusId: initialId,
          allowedStatusIds: [
            ...new Set([
              ...selectedStatuses.filter((id) =>
                statuses.some((entry) => entry.id === id),
              ),
              initialId,
            ]),
          ],
          active: form.has("active"),
        });
      }}
    >
      <label className="catalog-field wide">
        <span>Nome do tipo *</span>
        <input name="name" required defaultValue={type?.name} autoFocus />
      </label>
      <label className="catalog-field wide">
        <span>Descrição</span>
        <input name="catalogDescription" defaultValue={type?.description} />
      </label>
      <label className="catalog-field">
        <span>Prioridade padrão</span>
        <select
          name="defaultPriorityId"
          defaultValue={type?.defaultPriorityId ?? ""}
        >
          <option value="">Sem prioridade padrão</option>
          {module.priorities
            .filter((entry) => entry.active)
            .map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.name}
              </option>
            ))}
        </select>
      </label>
      <label className="catalog-field">
        <span>SLA padrão</span>
        <select
          name="defaultSlaPolicyId"
          defaultValue={type?.defaultSlaPolicyId ?? ""}
        >
          <option value="">Sem SLA padrão</option>
          {module.slaPolicies
            .filter((entry) => entry.active)
            .map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.name}
              </option>
            ))}
        </select>
      </label>
      <fieldset className="catalog-check-group wide">
        <legend>Setores disponíveis *</legend>
        {departments.map((entry) => (
          <label key={entry.id}>
            <input
              type="checkbox"
              checked={selectedDepartments.includes(entry.id)}
              onChange={() =>
                setDepartmentIds((current) => toggle(current, entry.id))
              }
            />{" "}
            {entry.name}
          </label>
        ))}
        {!departments.length && (
          <p>Cadastre um setor ativo em Colaboradores → Setores.</p>
        )}
      </fieldset>
      <label className="catalog-field wide">
        <span>Etapa inicial *</span>
        <select
          name="initialStatusId"
          required
          value={initialId}
          onChange={(event) => {
            setRequestedInitial(event.target.value);
            setSelectedStatuses((current) => [
              ...new Set([...current, event.target.value]),
            ]);
          }}
        >
          <option value="">Selecione a etapa inicial</option>
          {initialOptions.map((entry) => (
            <option key={entry.id} value={entry.id}>
              {entry.name}
            </option>
          ))}
        </select>
        <small>
          {initialOptions.length
            ? "A etapa inicial é incluída automaticamente nas etapas permitidas."
            : "Cadastre uma etapa ativa, não final, com Recebe novas tarefas habilitado."}
        </small>
      </label>
      <fieldset className="catalog-check-group wide">
        <legend>Etapas permitidas</legend>
        {statuses.map((entry) => (
          <label key={entry.id}>
            <input
              type="checkbox"
              checked={
                entry.id === initialId || selectedStatuses.includes(entry.id)
              }
              disabled={entry.id === initialId}
              onChange={() =>
                setSelectedStatuses((current) => toggle(current, entry.id))
              }
            />{" "}
            {entry.name}
          </label>
        ))}
      </fieldset>
      <ActiveField value={type?.active} />
      {error && (
        <p className="wide" role="alert">
          {error}
        </p>
      )}
      <FormButtons
        editing={Boolean(type)}
        busy={busy || !selectedDepartments.length || !initialId}
        onCancel={onCancel}
        label="tipo de tarefa"
      />
    </form>
  );
}

function SimpleSlaEditor({
  module,
  editingId,
  setEditingId,
  busy,
  operate,
}: {
  module: TaskModuleData;
  editingId: string | null | undefined;
  setEditingId: (id: string | null | undefined) => void;
  busy: boolean;
  operate: Props["operate"];
}) {
  const sla = module.slaPolicies.find((item) => item.id === editingId);
  const defaultDepartmentId =
    sla?.departmentId ??
    module.departments.find((department) => department.active)?.id ??
    "";
  const initialDays = Math.max(
    1,
    Math.ceil((sla?.completionMinutes ?? 480) / 480),
  );
  return (
    <Catalog
      title="Políticas de SLA"
      editingId={editingId}
      onEdit={setEditingId}
      items={module.slaPolicies.map((item) => ({
        id: item.id,
        title: item.name,
        subtitle: `${Math.max(1, Math.ceil(item.completionMinutes / 480))} dia(s) útil(eis)`,
        active: item.active,
      }))}
    >
      <form
        key={editingId ?? "new"}
        className="catalog-complex-form task-sla-form"
        onSubmit={async (event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const businessDays = Number(form.get("businessDays"));
          if (!Number.isInteger(businessDays) || businessDays < 1) return;
          const saved = await operate(
            {
              action: "saveTaskSla",
              id: editingId,
              name:
                businessDays === 1
                  ? "1 dia útil"
                  : `${businessDays} dias úteis`,
              departmentId: defaultDepartmentId,
              typeId: sla?.taskTypeId ?? null,
              priorityId: sla?.priorityId ?? null,
              firstResponseMinutes: sla?.firstResponseMinutes ?? 0,
              serviceStartMinutes: sla?.serviceStartMinutes ?? 0,
              completionMinutes: businessDays * 480,
              businessDays: sla?.businessDays ?? [1, 2, 3, 4, 5],
              businessStart: sla?.businessStart ?? "08:00",
              businessEnd: sla?.businessEnd ?? "18:00",
              alertBeforeMinutes: sla?.alertBeforeMinutes ?? 0,
              escalationMinutes: sla?.escalationMinutes ?? 0,
              pauseStatusIds: sla?.pauseStatusIds ?? [],
              recalculateSla: sla?.recalculateOnTransfer ?? true,
              active: sla?.active ?? true,
            },
            "Prazo de SLA salvo.",
          );
          if (saved) setEditingId(null);
        }}
      >
        <label className="catalog-field wide" htmlFor="task-sla-days">
          <span>Prazo para conclusão (dias úteis) *</span>
          <input
            id="task-sla-days"
            name="businessDays"
            type="number"
            min="1"
            step="1"
            required
            defaultValue={initialDays}
            autoFocus
          />
          <small>
            A contagem começa no momento da criação da tarefa e considera apenas
            dias úteis.
          </small>
        </label>
        {!defaultDepartmentId && (
          <p role="alert">
            Cadastre ou reative um setor para configurar o SLA.
          </p>
        )}
        <FormButtons
          editing={!!sla}
          busy={busy || !defaultDepartmentId}
          onCancel={() => setEditingId(null)}
          label="prazo"
        />
      </form>
    </Catalog>
  );
}

function ActiveField({ value }: { value?: boolean }) {
  return (
    <label>
      <input name="active" type="checkbox" defaultChecked={value ?? true} />{" "}
      Ativo
    </label>
  );
}

function FormButtons({
  editing,
  busy,
  onCancel,
  label,
}: {
  editing: boolean;
  busy: boolean;
  onCancel: () => void;
  label: string;
}) {
  return (
    <span className="catalog-form-actions">
      {editing && (
        <button type="button" className="secondary-action" onClick={onCancel}>
          Cancelar edição
        </button>
      )}
      <button disabled={busy}>
        {editing ? "Salvar alterações" : `Adicionar ${label}`}
      </button>
    </span>
  );
}

function CheckGroup({
  legend,
  name,
  values,
  selected,
}: {
  legend: string;
  name: string;
  values: Array<{ id: string; label: string }>;
  selected: string[];
}) {
  return (
    <fieldset className="catalog-check-group">
      <legend>{legend}</legend>
      {values.map((value) => (
        <label key={value.id}>
          <input
            type="checkbox"
            name={name}
            value={value.id}
            defaultChecked={selected.includes(value.id)}
          />{" "}
          {value.label}
        </label>
      ))}
    </fieldset>
  );
}

function TaskCreatedModal({
  protocol,
  onClose,
}: {
  protocol: string;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="task-overlay task-created-backdrop">
      <div className="task-modal task-created-modal">
        <div className="task-modal-body">
          <span className="task-created-icon">
            <CheckCircle2 size={34} />
          </span>
          <h2>Tarefa criada com sucesso</h2>
          <p>
            O protocolo <strong>{protocol}</strong> já está disponível para
            acompanhamento.
          </p>
          <div className="task-created-actions">
            <button
              className="secondary-button"
              onClick={async () => {
                await navigator.clipboard.writeText(protocol);
                setCopied(true);
              }}
            >
              <Clipboard size={16} />{" "}
              {copied ? "Protocolo copiado" : "Copiar protocolo"}
            </button>
            <button className="primary-button" onClick={onClose}>
              Fechar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Overlay({
  title,
  className = "",
  titleAccessory,
  headerTools,
  eyebrow = "TAREFAS",
  subtitle,
  onClose,
  wide,
  side = false,
  detail = false,
  headerMeta,
  headerActions,
  headerWorkflow,
  children,
}: {
  title: string;
  className?: string;
  titleAccessory?: React.ReactNode;
  headerTools?: React.ReactNode;
  eyebrow?: string;
  subtitle?: string;
  onClose: () => void;
  wide?: boolean;
  side?: boolean;
  detail?: boolean;
  headerMeta?: React.ReactNode;
  headerActions?: React.ReactNode;
  headerWorkflow?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`${className} task-overlay ${side ? "task-side-overlay" : ""} ${detail ? "task-detail-overlay task-reference-overlay" : ""}`}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className={`task-modal ${wide ? "wide" : ""} ${side ? "task-side-panel" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        data-reminder-enhanced="true"
        data-detail-enhancement="disabled"
      >
        {detail ? (
          <header className="task-ideal-header" data-layout-owned="task">
            <div className="task-ideal-title">
              <span className="task-reference-title-icon">
                <ClipboardList size={24} />
              </span>
              <div>
                <span className="eyebrow">{eyebrow}</span>
                <h2 title={title}>{title}</h2>
                <div className="task-header-meta-line">
                  {titleAccessory}
                  {subtitle && (
                    <p className="task-detail-subtitle">{subtitle}</p>
                  )}
                </div>
              </div>
            </div>
            {(headerMeta || headerActions || headerWorkflow) && (
              <div className="task-ideal-header-bottom">
                <div className="task-header-meta">{headerMeta}</div>
                <div className="task-overlay-header-actions">
                  {headerActions}
                </div>
                {headerWorkflow && (
                  <div className="task-header-workflow">{headerWorkflow}</div>
                )}
              </div>
            )}

            {headerTools}
            <button
              type="button"
              className="task-ideal-close"
              onClick={onClose}
              aria-label="Fechar"
            >
              <X size={21} />
            </button>
          </header>
        ) : (
          <header>
            <div>
              <span className="eyebrow">{eyebrow}</span>
              {titleAccessory ? (
                <div className="task-reference-title">
                  <span className="task-reference-title-icon">
                    <Layers size={24} />
                  </span>
                  <h2>{title}</h2>
                  {titleAccessory}
                </div>
              ) : (
                <h2>{title}</h2>
              )}
              {subtitle && <p>{subtitle}</p>}
              {headerMeta && (
                <div className="task-header-meta">{headerMeta}</div>
              )}
            </div>
            {headerActions && (
              <div className="task-overlay-header-actions">{headerActions}</div>
            )}
            <button onClick={onClose} aria-label="Fechar">
              <X size={19} />
            </button>
          </header>
        )}
        <div className="task-modal-body">{children}</div>
      </div>
    </div>
  );
}
