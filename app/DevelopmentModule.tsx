"use client";
import PaginatedItems from "@/app/PaginatedItems";
import DateRangeFilter from "@/app/DateRangeFilter";
import {
  developmentVisibleInPeriod,
  groupDevelopmentBoard,
} from "@/lib/development-board";
import {
  announceTask,
  cardMovedMessage,
  versionCompletionNotice,
} from "@/lib/task-quick-notice";
import "./development-version-board.css";

import CommentHistory from "@/app/CommentHistory";
import CommentInput, { CommentContent } from "@/app/CommentInput";

import {
  CreateTaskModal,
  TaskDetail,
  type CustomerOption,
  type TaskModuleData,
} from "@/app/TasksModule";
import FilePreview from "@/app/FilePreview";
import { beginKanbanDrag, readKanbanDrop } from "@/lib/kanban-drag";

import SearchablePeopleSelect from "@/app/SearchablePeopleSelect";

import { useReminderFilter } from "@/app/ReminderFilters";

import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Clock3,
  Code2,
  Columns3,
  FileText,
  GitBranch,
  GripVertical,
  History,
  Layers,
  List,
  MessageSquareText,
  Pencil,
  Plus,
  Rocket,
  Search,
  Send,
  Settings,
  Tag,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
} from "react";

type WorkItem = {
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

type DevelopmentHistory = { text: string; at: string; by?: string };
type DevelopmentData = {
  kind: "developmentTask";
  sourceTaskId?: string;
  sourceProtocol?: string;
  sourceDepartment?: string;
  triageStage: string;
  processStage: string;
  versionName?: string;
  versionId?: string;
  developmentType?: "Bug" | "Novo desenvolvimento";
  executor?: string;
  documentationUrl?: string;
  releaseNotes?: string;
  tested?: boolean;
  testComment?: string;
  testEvidence?: Array<{
    id: string;
    title: string;
    done: boolean;
    author: string;
    at: string;
  }>;
  sourceSnapshot?: {
    description?: string;
    status?: string;
    type?: string;
    priority?: string;
    responsible?: string;
    attachments?: Array<{ fileName?: string; url?: string }>;
    comments?: Array<{
      authorName?: string;
      body?: string;
      createdAt?: string;
    }>;
  };
  comments?: Array<{ text: string; author: string; at: string }>;
  /** Tarefa concluída em Tarefas: o card fica riscado no board. */
  completed?: boolean;
  versionState?:
    "Aguardando validação" | "Em validação" | "Liberada" | "Suspensa";
  history: DevelopmentHistory[];
};
type DevelopmentRelease = {
  kind: "developmentRelease";
  color?: string;
  plannedAt: string;
  notes: string;
  status?:
    | "Planejada"
    | "Em testes"
    | "Em validação"
    | "Liberada"
    | "Em produção"
    | "Suspensa"
    | "Concluída";
  testedBy?: string;
  testedAt?: string;
  bugReports: Array<{ text: string; author: string; at: string }>;
};

type Props = {
  taskModule?: TaskModuleData | null;
  /** Para criar tarefas direto na versão, sem sair do dev board. */
  customers?: CustomerOption[];
  taskUser?: React.ComponentProps<typeof CreateTaskModal>["user"];
  uploadAttachments?: (
    taskId: string,
    files: File[],
    commentId?: string,
    onUploaded?: (files: File[]) => void,
  ) => Promise<boolean>;
  items: WorkItem[];
  employees: Array<{
    id: string;
    displayName: string;
    department?: string;
    departmentName?: string;
    departmentNames?: string[];
    active?: boolean;
  }>;
  user: { displayName: string; role: string; isCoordinator: boolean };
  canEdit: boolean;
  canCreate: boolean;
  busy: boolean;
  period: string;
  onPeriodChange: (value: string) => void;
  onClearPeriod: () => void;
  operate: (
    payload: Record<string, unknown>,
    success: string,
  ) => Promise<{ id?: string } | false>;
};

const initialDevelopment = (): DevelopmentData => ({
  kind: "developmentTask",
  triageStage: "Recebida",
  processStage: "Aguardando triagem",
  history: [],
});

function readDevelopment(raw: string): DevelopmentData | null {
  try {
    const parsed = JSON.parse(raw) as Partial<DevelopmentData>;
    if (parsed.kind !== "developmentTask") return null;
    return {
      ...initialDevelopment(),
      ...parsed,
      history: Array.isArray(parsed.history) ? parsed.history : [],
      comments: Array.isArray(parsed.comments) ? parsed.comments : [],
    };
  } catch {
    return null;
  }
}
// Tarefas enviadas pelo coordenador de TI entram no dev board como cards, sem cópia:
// o card aponta para a própria tarefa e mover o card muda a coluna na tarefa.
const TASK_ITEM_TYPE = "Tarefa";
const isTaskItem = (item: WorkItem) => item.record_type === TASK_ITEM_TYPE;
function developmentTaskItems(
  module: TaskModuleData | null | undefined,
  releases: WorkItem[],
): WorkItem[] {
  return (module?.tasks ?? [])
    .filter((task) => task.isDevelopment && task.developmentStage)
    .map((task) => ({
      id: task.id,
      module: "ti",
      record_type: TASK_ITEM_TYPE,
      title: task.title,
      customer_name: task.customerName,
      owner: task.assigneeName,
      team: task.departmentName,
      status: task.statusName,
      priority: task.priorityName,
      amount_cents: 0,
      description: JSON.stringify({
        kind: "developmentTask",
        sourceProtocol: task.protocol,
        sourceDepartment: task.departmentName,
        triageStage: "Recebida",
        completed: Boolean(task.completedAt && !task.cancelled),
        processStage: task.developmentStage,
        versionId: task.developmentVersionId ?? undefined,
        versionName:
          releases.find((release) => release.id === task.developmentVersionId)
            ?.title ?? undefined,
        history: [],
      }),
      version: task.version,
      created_at: task.createdAt,
      updated_at: task.updatedAt,
    }));
}

function withLiveSource(
  detail: DevelopmentData,
  module?: TaskModuleData | null,
): DevelopmentData {
  const source = module?.tasks.find((task) => task.id === detail.sourceTaskId);
  return source
    ? {
        ...detail,
        sourceSnapshot: {
          description: source.description,
          status: source.statusName,
          type: source.typeName,
          priority: source.priorityName,
          responsible: source.assigneeName,
          attachments: source.attachments,
          comments: source.comments,
        },
      }
    : detail;
}
// Versão concluída sai do dev board; continua em Configurações > Versões.
const isConcludedRelease = (release: WorkItem) =>
  readRelease(release.description)?.status === "Concluída";
function readRelease(raw: string): DevelopmentRelease | null {
  try {
    const parsed = JSON.parse(raw) as Partial<DevelopmentRelease>;
    return parsed.kind === "developmentRelease"
      ? {
          kind: "developmentRelease",
          color: validDevelopmentColumnColor(parsed.color)
            ? parsed.color
            : undefined,
          plannedAt: parsed.plannedAt ?? "",
          notes: parsed.notes ?? "",
          status: parsed.status ?? "Planejada",
          testedBy: parsed.testedBy,
          testedAt: parsed.testedAt,
          bugReports: Array.isArray(parsed.bugReports) ? parsed.bugReports : [],
        }
      : null;
  } catch {
    return null;
  }
}

function stamp(
  data: DevelopmentData,
  text: string,
  by: string,
): DevelopmentData {
  return {
    ...data,
    history: [...data.history, { text, at: new Date().toISOString(), by }],
  };
}

const processColumns: Array<{
  name: DevelopmentData["processStage"];
  tone: string;
}> = [
  { name: "Ajuste", tone: "violet" },
  { name: "Desenvolvimento", tone: "blue" },
  { name: "Correção", tone: "amber" },
  { name: "Em validação", tone: "cyan" },
  { name: "Em produção", tone: "green" },
];

type DevelopmentColumnOption = { name: string; color: string };
const defaultDevelopmentColumnColor = "#168bea";
const validDevelopmentColumnColor = (value: unknown): value is string =>
  typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);

const developmentColors = [
  ["Azul", "#3b82f6"],
  ["Roxo", "#8b5cf6"],
  ["Rosa", "#ec4899"],
  ["Vermelho", "#ef4444"],
  ["Laranja", "#f97316"],
  ["Âmbar", "#f59e0b"],
  ["Amarelo", "#eab308"],
  ["Verde", "#22c55e"],
  ["Turquesa", "#14b8a6"],
  ["Ciano", "#06b6d4"],
] as const;

function DevelopmentColorPalette({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
}) {
  return (
    <div className="development-color-palette" role="group" aria-label={label}>
      {developmentColors.map(([name, color]) => (
        <button
          type="button"
          key={color}
          style={{ backgroundColor: color }}
          aria-label={name}
          title={name}
          aria-pressed={value === color}
          disabled={disabled}
          onClick={() => onChange(color)}
        />
      ))}
    </div>
  );
}

const displayDate = (value: string) =>
  new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
/** Responsáveis possíveis do dev board: só quem é do setor Desenvolvimento. */
const isDevelopmentEmployee = (employee: Props["employees"][number]) =>
  employee.active !== false &&
  [
    employee.department,
    employee.departmentName,
    ...(employee.departmentNames ?? []),
  ].some(
    (name) => name?.trim().toLocaleLowerCase("pt-BR") === "desenvolvimento",
  );
const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
const developmentAssignee = (
  item: WorkItem,
  detail = readDevelopment(item.description),
) => detail?.executor?.trim() || item.owner.trim();

const versionKanbanStage = (detail: DevelopmentData) => detail.processStage;
const countsAsValidated = (detail: DevelopmentData) =>
  detail.tested === true ||
  ["Em validação", "Em produção", "Finalizada"].includes(detail.processStage);

export default function DevelopmentModule({
  items,
  taskModule,
  customers,
  taskUser,
  uploadAttachments,
  employees,
  user,
  canEdit,
  canCreate,
  busy,
  period,
  onPeriodChange,
  onClearPeriod,
  operate,
}: Props) {
  // Coordenador do setor Desenvolvimento: cria versões e configura as colunas do dev board.
  const canManage = taskModule?.canManageDevelopment ?? false;
  const [versionFilter, setVersionFilter] = useState("all");
  // Versão que vai receber a tarefa criada pelo botão "Nova tarefa" do board.
  const [creatingTaskIn, setCreatingTaskIn] = useState<WorkItem | null>(null);
  const [createdTaskPending, setCreatedTaskPending] = useState<{
    id?: string;
  } | null>(null);
  const [view, setView] = useState<"list" | "kanban">("kanban");
  const [selected, setSelected] = useState<WorkItem | null>(null);
  const [settingsTab, setSettingsTab] = useState<"columns" | "versions" | null>(
    null,
  );
  const settingsTrigger = useRef<HTMLButtonElement>(null);
  const settings = items.find(
    (item) =>
      item.module === "ti" && item.record_type === "Configuração de Kanban",
  );
  const canConfigureColumns =
    canManage && canEdit && Boolean(settings || canCreate);
  let configured: {
    triage?: string[];
    process?: string[];
    processColors?: Record<string, string>;
  } = {};
  try {
    configured = JSON.parse(settings?.description || "{}");
  } catch {
    /* defaults */
  }
  const releases = useMemo(
    () =>
      items.filter(
        (item) => item.module === "ti" && readRelease(item.description),
      ),
    [items],
  );
  const activeReleases = useMemo(
    () => releases.filter((release) => !isConcludedRelease(release)),
    [releases],
  );
  const concludedReleases = useMemo(
    () => releases.filter(isConcludedRelease),
    [releases],
  );
  const taskItems = useMemo(
    () => developmentTaskItems(taskModule, releases),
    [taskModule, releases],
  );
  const boardItems = useMemo(
    () => [...items, ...taskItems],
    [items, taskItems],
  );
  const stages = [
    ...new Set([
      ...(configured.process || processColumns.map((column) => column.name)),
      ...boardItems.flatMap((item) => {
        const stage = readDevelopment(item.description)?.processStage;
        return stage && !["Aguardando triagem", "Finalizada"].includes(stage)
          ? [stage]
          : [];
      }),
    ]),
  ];
  const occupiedColumns = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of [...items, ...taskItems]) {
      if (item.module !== "ti") continue;
      const stage = readDevelopment(item.description)?.processStage;
      if (!stage || stage === "Aguardando triagem" || stage === "Finalizada")
        continue;
      counts.set(stage, (counts.get(stage) ?? 0) + 1);
    }
    return counts;
  }, [items, taskItems]);
  const [editingRelease, setEditingRelease] = useState<WorkItem | "new" | null>(
    null,
  );
  const [movingPending, setMovingPending] = useState(false);
  const [viewingRelease, setViewingRelease] = useState<WorkItem | null>(null);
  const canEditBoard = taskModule?.canEditDevelopment ?? false;
  const reminderFilter = useReminderFilter("ti");
  const [query, setQuery] = useState("");
  const [processOwner, setProcessOwner] = useState("all");
  const handledSubtaskRef = useRef("");
  const records = useMemo(
    () =>
      boardItems.filter(
        (item) => item.module === "ti" && readDevelopment(item.description),
      ),
    [boardItems],
  );
  const selectedRelease = activeReleases.find(
    (release) => release.id === versionFilter,
  );
  // A versão escolhida foi concluída: volta para todas as versões.
  useEffect(() => {
    if (!selectedRelease && !["all", "none"].includes(versionFilter))
      setVersionFilter("all");
  }, [selectedRelease, versionFilter]);
  const filteredRecords = useMemo(
    () =>
      records.filter((item) => {
        const detail = readDevelopment(item.description)!;
        const inConcludedRelease = concludedReleases.some((release) =>
          detail.versionId
            ? detail.versionId === release.id
            : detail.versionName === release.title,
        );
        if (inConcludedRelease) return false;
        const needle = query.trim().toLocaleLowerCase("pt-BR");
        // Cada versão tem seu dev board: tarefas pela versão escolhida no envio,
        // itens antigos de TI pelo nome da versão.
        const inVersion =
          versionFilter === "all" ||
          (versionFilter === "none"
            ? !detail.versionId && !detail.versionName
            : detail.versionId === versionFilter ||
              (!detail.versionId &&
                Boolean(selectedRelease) &&
                detail.versionName === selectedRelease?.title));
        return (
          inVersion &&
          developmentVisibleInPeriod(detail.processStage, item, period) &&
          reminderFilter.matches({ entityId: item.id, title: item.title }) &&
          (!needle ||
            `${item.title} ${item.customer_name} ${developmentAssignee(item, detail)} ${detail.sourceProtocol} ${detail.versionName || ""}`
              .toLocaleLowerCase("pt-BR")
              .includes(needle))
        );
      }),
    [
      records,
      query,
      reminderFilter.matches,
      versionFilter,
      selectedRelease,
      concludedReleases,
      period,
    ],
  );
  const processOwners = useMemo(
    () =>
      [
        ...new Set(
          records
            .filter((item) => {
              const stage = readDevelopment(item.description)?.processStage;
              return (
                stage && !["Aguardando triagem", "Finalizada"].includes(stage)
              );
            })
            .map((item) => developmentAssignee(item))
            .filter(Boolean),
        ),
      ].sort(),
    [records],
  );
  const processRecords = useMemo(
    () =>
      processOwner === "all"
        ? filteredRecords
        : filteredRecords.filter(
            (item) => developmentAssignee(item) === processOwner,
          ),
    [processOwner, filteredRecords],
  );
  const selectedDetail = selected
    ? readDevelopment(selected.description)
    : null;
  useEffect(() => {
    const subtaskId = new URLSearchParams(window.location.search).get(
      "subtask",
    );
    if (!subtaskId || handledSubtaskRef.current === subtaskId) return;
    const requested = items.find(
      (item) =>
        item.id === subtaskId && Boolean(readDevelopment(item.description)),
    );
    if (!requested) return;
    handledSubtaskRef.current = subtaskId;
    setSelected(requested);
    const url = new URL(window.location.href);
    url.searchParams.delete("subtask");
    window.history.replaceState({}, "", url);
  }, [items]);
  const save = async (
    item: WorkItem,
    detail: DevelopmentData,
    success: string,
  ) => {
    const result = await operate(
      {
        action: "updateWorkItem",
        id: item.id,
        title: item.title,
        owner: item.owner,
        customerName: item.customer_name,
        amountCents: item.amount_cents,
        version: item.version,
        description: JSON.stringify(detail),
      },
      success,
    );
    if (result)
      setSelected((current) =>
        current?.id === item.id
          ? {
              ...current,
              description: JSON.stringify(detail),
              version: current.version + 1,
              updated_at: new Date().toISOString(),
            }
          : current,
      );
    return result;
  };
  const moveCard = async (
    item: WorkItem,
    target: string,
    versionId?: string,
  ) => {
    const detail = readDevelopment(item.description);
    if (!detail || !canEdit) return;
    // Arrastar para outra versão: troca a versão da tarefa e, se a coluna mudou, move também.
    if (versionId && isTaskItem(item)) {
      const changed = await operate(
        {
          action: "changeTaskDevelopmentVersion",
          taskId: item.id,
          developmentVersionId: versionId,
          version: item.version,
        },
        cardMovedMessage(
          item.title,
          activeReleases.find((entry) => entry.id === versionId)?.title ??
            "outra versão",
        ),
      );
      if (!changed || detail.processStage === target) return;
      await operate(
        {
          action: "moveTaskDevelopment",
          taskId: item.id,
          developmentStage: target,
          version: item.version + 1,
        },
        cardMovedMessage(item.title, target),
      );
      return;
    }
    // Demanda antiga (sem tarefa) arrastada para uma versão, inclusive vinda de "Sem versão".
    if (versionId) {
      const release = activeReleases.find((entry) => entry.id === versionId);
      if (!release) return;
      await save(
        item,
        stamp(
          {
            ...detail,
            processStage: target as DevelopmentData["processStage"],
            versionId: release.id,
            versionName: release.title,
          },
          `Movida para a versão ${release.title} pelo kanban.`,
          user.displayName,
        ),
        cardMovedMessage(item.title, release.title),
      );
      return;
    }
    if (detail.processStage === target) return;
    const next = {
      ...detail,
      processStage: target as DevelopmentData["processStage"],
    };
    if (isTaskItem(item)) {
      await operate(
        {
          action: "moveTaskDevelopment",
          taskId: item.id,
          developmentStage: target,
          version: item.version,
        },
        cardMovedMessage(item.title, target),
      );
      return;
    }
    await save(
      item,
      stamp(next, `Movida para ${target} pelo kanban.`, user.displayName),
      cardMovedMessage(item.title, target),
    );
  };
  const open = (item: WorkItem) => {
    if (isTaskItem(item)) {
      window.location.href = `/?mod=tasks&task=${item.id}`;
      return;
    }
    setSelected(item);
  };
  const remove = async (item: WorkItem) => {
    if (isTaskItem(item)) return false;
    const result = await operate(
      { action: "deleteWorkItem", id: item.id },
      "Demanda excluída com sucesso.",
    );
    if (result && selected?.id === item.id) setSelected(null);
    return result;
  };
  const canDelete = canEdit;
  // Tarefas da versão que ainda não foram concluídas nem canceladas em Tarefas.
  const pendingTaskCount = (versionId: string) =>
    (taskModule?.tasks ?? []).filter(
      (task) =>
        task.isDevelopment &&
        task.developmentStage &&
        task.developmentVersionId === versionId &&
        !task.completedAt &&
        !task.cancelled,
    ).length;
  // Todas as demandas de uma versão, inclusive de versões concluídas (que saem do board).
  const releaseItems = (release: WorkItem) =>
    records.filter((item) => {
      const detail = readDevelopment(item.description)!;
      return detail.versionId
        ? detail.versionId === release.id
        : detail.versionName === release.title;
    });
  const saveRelease = async (
    title: string,
    plannedAt: string,
    notes: string,
    status: DevelopmentRelease["status"],
    color: string,
  ) => {
    const detail: DevelopmentRelease = {
      kind: "developmentRelease",
      plannedAt,
      notes,
      status,
      color,
      bugReports: [],
    };
    const current = editingRelease !== "new" ? editingRelease : null;
    // Marcar a versão como Concluída pelo status faz a mesma conclusão do botão (tarefas incluídas).
    if (
      current &&
      status === "Concluída" &&
      readRelease(current.description)?.status !== "Concluída"
    ) {
      await concludeRelease(current, { title, plannedAt, notes, color });
      return;
    }
    const result = current
      ? await operate(
          {
            action: "updateWorkItem",
            requireConfirmation: true,
            id: current.id,
            title,
            owner: current.owner,
            customerName: current.customer_name,
            amountCents: current.amount_cents,
            version: current.version,
            description: JSON.stringify({
              ...readRelease(current.description),
              ...detail,
              bugReports: readRelease(current.description)?.bugReports ?? [],
            }),
          },
          "Versão atualizada com sucesso.",
        )
      : await operate(
          {
            action: "createWorkItem",
            module: "ti",
            recordType: "Versão",
            title,
            owner: user.displayName,
            team: "TI",
            priority: "P3",
            amountCents: 0,
            description: JSON.stringify(detail),
          },
          "Versão cadastrada com sucesso.",
        );
    if (result) setEditingRelease(null);
  };
  // Concluir a versão: conclui as tarefas ainda abertas e marca a versão como Concluída, o que a
  // tira do dev board. `form` traz os campos editados no modal de edição, quando houver.
  const concludeRelease = async (
    release: WorkItem,
    form?: { title: string; plannedAt: string; notes: string; color: string },
  ) => {
    const lastStage = stages[stages.length - 1] ?? "Em produção";
    // Demandas antigas de TI não são tarefas: vão para a última coluna ao concluir a versão.
    const legacyPending = releaseItems(release).filter((item) => {
      const stage = readDevelopment(item.description)?.processStage;
      return !isTaskItem(item) && stage !== lastStage && stage !== "Finalizada";
    });
    const pending = pendingTaskCount(release.id) + legacyPending.length;
    // Confirmação padrão do sistema; com tarefas abertas, avisa que elas também serão concluídas.
    const done = await operate(
      {
        action: "completeDevelopmentVersion",
        developmentVersionId: release.id,
        requireConfirmation: true,
        confirmationMessage:
          pending > 0
            ? `Esta versão ainda tem ${pending} ${pending === 1 ? "tarefa em aberto" : "tarefas em aberto"}. Concluir versão e tarefas? Elas vão para a última coluna e são concluídas em Tarefas, e a versão sai do dev board.`
            : "Deseja concluir esta versão? Ela sai do dev board e fica como Concluída.",
      },
      pending === 1 ? "1 tarefa concluída." : `${pending} tarefas concluídas.`,
    );
    if (!done) return;
    for (const item of legacyPending) {
      const detail = readDevelopment(item.description);
      if (!detail) continue;
      const moved = await save(
        item,
        stamp(
          { ...detail, processStage: lastStage },
          `Movida para ${lastStage} na conclusão da versão.`,
          user.displayName,
        ),
        "Demanda concluída com a versão.",
      );
      if (!moved) return;
    }
    const current = readRelease(release.description);
    const result = await operate(
      {
        action: "updateWorkItem",
        id: release.id,
        title: form?.title ?? release.title,
        owner: release.owner,
        customerName: release.customer_name,
        amountCents: release.amount_cents,
        version: release.version,
        description: JSON.stringify({
          ...current,
          ...(form
            ? {
                plannedAt: form.plannedAt,
                notes: form.notes,
                color: form.color,
              }
            : {}),
          kind: "developmentRelease",
          status: "Concluída",
          bugReports: current?.bugReports ?? [],
        }),
      },
      pending === 0 ? "Versão concluída." : "",
    );
    if (result) {
      if (pending > 0) announceTask(versionCompletionNotice(pending));
      setEditingRelease(null);
      setViewingRelease(null);
    }
  };

  const saveColumns = async (columns: DevelopmentColumnOption[]) => {
    if (!canConfigureColumns || busy) return false;
    const description = JSON.stringify({
      kind: "developmentKanbanSettings",
      triage: configured.triage ?? [],
      process: columns.map(({ name }) => name),
      processColors: Object.fromEntries(
        columns
          .filter(({ color }) => validDevelopmentColumnColor(color))
          .map(({ name, color }) => [name, color]),
      ),
    });
    return Boolean(
      await operate(
        settings
          ? {
              action: "updateWorkItem",
              id: settings.id,
              version: settings.version,
              title: settings.title,
              owner: settings.owner,
              customerName: settings.customer_name,
              amountCents: 0,
              description,
            }
          : {
              action: "createWorkItem",
              module: "ti",
              recordType: "Configuração de Kanban",
              title: "Etapas dos kanbans",
              owner: user.displayName,
              team: "TI",
              priority: "P3",
              amountCents: 0,
              description,
            },
        "Etapas atualizadas.",
      ),
    );
  };

  return (
    <section className="development-module">
      {settingsTab && canManage ? (
        <DevelopmentSettings
          tab={settingsTab}
          onTab={setSettingsTab}
          onBack={() => {
            setSettingsTab(null);
            requestAnimationFrame(() => settingsTrigger.current?.focus());
          }}
          columns={[...new Set([...stages, ...occupiedColumns.keys()])]}
          occupiedColumns={occupiedColumns}
          colors={configured.processColors}
          onSaveColumns={saveColumns}
          canConfigureColumns={canConfigureColumns}
          releases={releases}
          canCreate={canCreate}
          busy={busy}
          onNewVersion={() => setEditingRelease("new")}
          onEditVersion={setEditingRelease}
          taskCount={(release) => releaseItems(release).length}
          onViewTasks={setViewingRelease}
        />
      ) : (
        <>
          <div
            className="commercial-leads-module commercial-original-layout"
            style={{ minHeight: 0 }}
          >
            <section className="operation-board-panel" aria-label="Dev board">
              <header className="development-heading module-page-header">
                <div className="module-page-title">
                  <span className="module-page-title-icon">
                    <Code2 size={21} />
                  </span>
                  <span className="module-page-copy">
                    <span className="eyebrow">OPERAÇÃO · TI</span>
                    <h1>Desenvolvimento</h1>
                    <p>
                      Dev board por versão: as tarefas enviadas pelo coordenador
                      de TI.
                    </p>
                  </span>
                </div>
                <div className="module-page-actions">
                  {canManage && (
                    <button
                      ref={settingsTrigger}
                      className="icon-button commercial-settings-button"
                      type="button"
                      onClick={() =>
                        setSettingsTab(
                          canConfigureColumns ? "columns" : "versions",
                        )
                      }
                      aria-label="Configurar Desenvolvimento"
                      title="Configurar Desenvolvimento"
                    >
                      <Settings size={18} />
                    </button>
                  )}
                  {canManage && selectedRelease && (
                    <button
                      className="secondary-button"
                      onClick={() => setEditingRelease(selectedRelease)}
                    >
                      <Pencil size={15} /> Editar versão
                    </button>
                  )}
                  {canEditBoard && selectedRelease && (
                    <button
                      className="secondary-button"
                      onClick={() => setMovingPending(true)}
                    >
                      <ChevronRight size={15} /> Mover pendentes
                    </button>
                  )}
                  {canManage && canCreate && (
                    <button
                      className="primary-button"
                      onClick={() => setEditingRelease("new")}
                    >
                      <Plus size={17} /> Nova versão
                    </button>
                  )}
                </div>
              </header>
              <section
                className="commercial-lead-filters panel"
                aria-label="Filtros do dev board"
              >
                <label className="crm-search-field">
                  Pesquisar
                  <span className="crm-search-control">
                    <Search size={17} />
                    <input
                      aria-label="Pesquisar no dev board"
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      placeholder="Título, cliente ou protocolo"
                    />
                  </span>
                </label>
                <label>
                  Versão
                  <select
                    aria-label="Versão do dev board"
                    value={versionFilter}
                    onChange={(event) => setVersionFilter(event.target.value)}
                  >
                    <option value="all">Todas as versões</option>
                    {activeReleases.map((release) => (
                      <option key={release.id} value={release.id}>
                        {release.title}
                        {readRelease(release.description)?.status
                          ? ` · ${readRelease(release.description)?.status}`
                          : ""}
                      </option>
                    ))}
                    <option value="none">Sem versão</option>
                  </select>
                </label>
                <label>
                  Responsável
                  <SearchablePeopleSelect
                    searchLabel="Responsável pela demanda"
                    value={processOwner}
                    onChange={(event) => setProcessOwner(event.target.value)}
                  >
                    <option value="all">Todos</option>
                    {processOwners.map((owner) => (
                      <option key={owner}>{owner}</option>
                    ))}
                  </SearchablePeopleSelect>
                </label>
                {reminderFilter.control}
              </section>
              <div className="crm-filter-period">
                <DateRangeFilter
                  value={period}
                  onChange={onPeriodChange}
                  label="Datas das demandas em produção"
                  showClear={false}
                />
                <button
                  type="button"
                  className="secondary-button"
                  aria-label="Limpar todos os filtros"
                  onClick={() => {
                    setQuery("");
                    setProcessOwner("all");
                    setVersionFilter("all");
                    reminderFilter.setMode("all");
                    onClearPeriod();
                  }}
                >
                  Limpar
                </button>
                <div className="operation-board-footer filter-row-summary">
                  <strong>{processRecords.length} demanda(s)</strong>
                  <div
                    className="commercial-view-switch segmented"
                    role="tablist"
                    aria-label="Visualização do dev board"
                  >
                    <button
                      className={view === "list" ? "active" : ""}
                      onClick={() => setView("list")}
                    >
                      <List size={15} /> Lista
                    </button>
                    <button
                      className={view === "kanban" ? "active" : ""}
                      onClick={() => setView("kanban")}
                    >
                      <Columns3 size={15} /> Kanban
                    </button>
                  </div>
                </div>
              </div>
            </section>
          </div>
          <ProcessView
            columns={stages}
            colors={configured.processColors}
            releases={
              versionFilter === "all"
                ? activeReleases
                : selectedRelease
                  ? [selectedRelease]
                  : []
            }
            busy={busy}
            items={processRecords}
            view={view}
            canEdit={canEdit}
            canDelete={canDelete}
            onOpen={open}
            onDelete={remove}
            onMove={(item, stage, versionId) =>
              void moveCard(item, stage, versionId)
            }
            onCreateTask={
              canManage && taskModule && customers && taskUser
                ? (releaseId) =>
                    setCreatingTaskIn(
                      activeReleases.find(
                        (release) => release.id === releaseId,
                      ) ?? null,
                    )
                : undefined
            }
            onOpenRelease={(releaseId) =>
              setViewingRelease(
                activeReleases.find((release) => release.id === releaseId) ??
                  null,
              )
            }
          />
          {selected && selectedDetail && (
            <DevelopmentDrawerV2
              parentModule={taskModule}
              stages={stages}
              item={selected}
              detail={withLiveSource(selectedDetail, taskModule)}
              releases={activeReleases}
              employees={employees}
              canEdit={canEdit}
              canDelete={canDelete}
              busy={busy}
              user={user}
              onClose={() => setSelected(null)}
              onDelete={() => void remove(selected)}
              onSave={save}
              onChangeSla={(taskId, slaPolicyId, version) =>
                void operate(
                  { action: "changeTaskSla", taskId, slaPolicyId, version },
                  "SLA recalculado.",
                )
              }
            />
          )}
        </>
      )}
      {editingRelease && (
        <DevelopmentReleaseModal
          release={editingRelease === "new" ? undefined : editingRelease}
          busy={busy}
          onClose={() => setEditingRelease(null)}
          onCreate={saveRelease}
          pendingTasks={
            editingRelease === "new" ? 0 : pendingTaskCount(editingRelease.id)
          }
          onConclude={(title, plannedAt, notes, color) =>
            editingRelease === "new"
              ? Promise.resolve()
              : concludeRelease(editingRelease, {
                  title,
                  plannedAt,
                  notes,
                  color,
                })
          }
        />
      )}
      {creatingTaskIn && taskModule && customers && taskUser && (
        <CreateTaskModal
          module={taskModule}
          customers={customers}
          user={taskUser}
          departmentIds={taskModule.departments
            .filter((department) => department.active)
            .map((department) => department.id)}
          initialDepartmentId={
            taskModule.departments.find(
              (department) =>
                department.active &&
                department.name.toLocaleLowerCase("pt-BR") ===
                  "desenvolvimento",
            )?.id
          }
          busy={busy}
          attachmentsOnly={!!createdTaskPending}
          onClose={() => {
            setCreatingTaskIn(null);
            setCreatedTaskPending(null);
          }}
          onSubmit={async (payload, files, onUploaded) => {
            let created: { id?: string } | null = createdTaskPending;
            if (!created) {
              const result = await operate(
                { action: "createTask", ...payload },
                "Tarefa criada.",
              );
              if (!result || !result.id) return;
              const newId = result.id;
              created = { id: newId };
              // A tarefa nasce na versão escolhida, na primeira coluna do board.
              const sent = await operate(
                {
                  action: "sendTaskToDevelopment",
                  taskId: newId,
                  developmentVersionId: creatingTaskIn.id,
                  version: 1,
                },
                "Tarefa adicionada à versão " + creatingTaskIn.title + ".",
              );
              if (!sent) {
                setCreatingTaskIn(null);
                return;
              }
            }
            if (
              created.id &&
              files.length > 0 &&
              uploadAttachments &&
              !(await uploadAttachments(
                created.id,
                files,
                undefined,
                onUploaded,
              ))
            ) {
              setCreatedTaskPending(created);
              return;
            }
            setCreatingTaskIn(null);
            setCreatedTaskPending(null);
          }}
        />
      )}
      {viewingRelease && (
        <DevelopmentReleaseTasksModal
          release={viewingRelease}
          stages={stages}
          items={releaseItems(viewingRelease)}
          tasks={taskModule?.tasks ?? []}
          pendingTasks={pendingTaskCount(viewingRelease.id)}
          canManage={canManage}
          busy={busy}
          onClose={() => setViewingRelease(null)}
          onOpen={(item) => {
            setViewingRelease(null);
            // A gaveta da demanda fica no board: sai das configurações para abri-la.
            setSettingsTab(null);
            open(item);
          }}
          onEdit={() => {
            setEditingRelease(viewingRelease);
            setViewingRelease(null);
          }}
          onConclude={() => void concludeRelease(viewingRelease)}
        />
      )}
      {movingPending && selectedRelease && (
        <MovePendingModal
          from={selectedRelease}
          releases={activeReleases}
          busy={busy}
          onClose={() => setMovingPending(false)}
          onMove={async (targetId) => {
            const result = await operate(
              {
                action: "moveDevelopmentTasks",
                developmentVersionId: selectedRelease.id,
                targetVersionId: targetId,
              },
              "Tarefas pendentes movidas para a nova versão.",
            );
            if (result) {
              setMovingPending(false);
              setVersionFilter(targetId);
            }
          }}
        />
      )}
    </section>
  );
}

type DevelopmentSettingsTab = "columns" | "versions";

function DevelopmentSettings({
  tab,
  onTab,
  onBack,
  columns,
  occupiedColumns,
  colors,
  onSaveColumns,
  canConfigureColumns,
  releases,
  canCreate,
  busy,
  onNewVersion,
  onEditVersion,
  taskCount,
  onViewTasks,
}: {
  tab: DevelopmentSettingsTab;
  onTab: (tab: DevelopmentSettingsTab) => void;
  onBack: () => void;
  columns: string[];
  occupiedColumns: ReadonlyMap<string, number>;
  colors?: Record<string, string>;
  onSaveColumns: (columns: DevelopmentColumnOption[]) => Promise<boolean>;
  canConfigureColumns: boolean;
  releases: WorkItem[];
  canCreate: boolean;
  busy: boolean;
  onNewVersion: () => void;
  onEditVersion: (release: WorkItem) => void;
  taskCount: (release: WorkItem) => number;
  onViewTasks: (release: WorkItem) => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);

  return (
    <section aria-labelledby="development-settings-title">
      <header className="page-header module-page-header">
        <div className="module-page-title">
          <button
            type="button"
            className="icon-button"
            onClick={onBack}
            aria-label="Voltar para Desenvolvimento"
            title="Voltar para Desenvolvimento"
          >
            <ArrowLeft size={18} aria-hidden="true" />
          </button>
          <span className="module-page-title-icon">
            <Settings size={21} aria-hidden="true" />
          </span>
          <div className="module-page-copy">
            <h1 ref={heading} tabIndex={-1} id="development-settings-title">
              Configurações de Desenvolvimento
            </h1>
          </div>
        </div>
      </header>
      <nav
        className="customer-catalog-tabs"
        aria-label="Configurações de Desenvolvimento"
      >
        <button
          type="button"
          className={tab === "columns" ? "active" : ""}
          aria-pressed={tab === "columns"}
          onClick={() => onTab("columns")}
        >
          Colunas
        </button>
        <button
          type="button"
          className={tab === "versions" ? "active" : ""}
          aria-pressed={tab === "versions"}
          onClick={() => onTab("versions")}
        >
          Versões
        </button>
      </nav>
      {tab === "columns" ? (
        <section className="agenda-catalog-card">
          <div className="agenda-catalog-head">
            <div>
              <h2>Colunas do Kanban</h2>
              <p>Crie etapas e arraste para definir a ordem no quadro.</p>
            </div>
          </div>
          {canConfigureColumns ? (
            <DevelopmentColumnEditor
              columns={columns}
              occupiedColumns={occupiedColumns}
              colors={colors}
              busy={busy}
              onSave={onSaveColumns}
            />
          ) : (
            <Empty text="Seu perfil pode consultar as versões. A edição das colunas exige permissão no quadro." />
          )}
        </section>
      ) : (
        <section className="agenda-catalog-card">
          <div className="agenda-catalog-head">
            <div>
              <h2>Versões</h2>
              <p>
                Gerencie os nomes, as datas previstas e os status das versões.
              </p>
            </div>
            {canCreate && (
              <button
                type="button"
                className="primary-button"
                disabled={busy}
                onClick={onNewVersion}
              >
                <Plus size={16} aria-hidden="true" /> Nova versão
              </button>
            )}
          </div>
          {releases.length === 0 ? (
            <Empty text="Nenhuma versão cadastrada." />
          ) : (
            <div className="agenda-catalog-list development-release-settings">
              <PaginatedItems label="versões">
                {releases.map((release) => {
                  const detail = readRelease(release.description);
                  const plannedDate = detail?.plannedAt
                    .slice(0, 10)
                    .match(/^(\d{4})-(\d{2})-(\d{2})$/);
                  return (
                    <article key={release.id}>
                      <span className="agenda-list-icon">
                        <span
                          className="development-version-dot"
                          style={{ backgroundColor: detail?.color }}
                          aria-hidden="true"
                        />
                      </span>
                      <span className="agenda-list-data">
                        <strong>{release.title}</strong>
                        <small>
                          {plannedDate
                            ? "Previsão " +
                              [
                                plannedDate[3],
                                plannedDate[2],
                                plannedDate[1],
                              ].join("/")
                            : "Sem previsão definida"}
                        </small>
                      </span>
                      <b
                        className={`status-pill ${detail?.status === "Concluída" ? "development-status-concluded" : ""}`}
                      >
                        {detail?.status ?? "Planejada"}
                      </b>
                      <button
                        type="button"
                        className="secondary-button development-view-tasks"
                        onClick={() => onViewTasks(release)}
                        aria-label={`Ver tarefas da versão ${release.title}`}
                      >
                        <ClipboardList size={15} aria-hidden="true" /> Ver
                        tarefas
                        <b>{taskCount(release)}</b>
                      </button>
                      <button
                        type="button"
                        className="catalog-icon-button"
                        disabled={busy}
                        onClick={() => onEditVersion(release)}
                        aria-label={"Editar versão " + release.title}
                        title="Editar versão"
                      >
                        <Pencil size={15} aria-hidden="true" />
                      </button>
                    </article>
                  );
                })}
              </PaginatedItems>
            </div>
          )}
        </section>
      )}
    </section>
  );
}

function DevelopmentColumnEditor({
  columns,
  occupiedColumns,
  colors,
  busy,
  onSave,
}: {
  columns: string[];
  occupiedColumns: ReadonlyMap<string, number>;
  busy: boolean;
  colors?: Record<string, string>;
  onSave: (columns: DevelopmentColumnOption[]) => Promise<boolean>;
}) {
  const [rows, setRows] = useState(() =>
    columns.map((name, id) => {
      const color = colors?.[name];
      return {
        id,
        name,
        originalName: name,
        color: validDevelopmentColumnColor(color)
          ? color
          : defaultDevelopmentColumnColor,
      };
    }),
  );
  const nextId = useRef(columns.length);
  const [error, setError] = useState("");
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState<string>(developmentColors[0][1]);
  const draggedColumn = useRef<number | null>(null);

  function move(index: number, target: number) {
    if (target < 0 || target >= rows.length) return;
    setRows((current) => {
      const next = [...current];
      const [column] = next.splice(index, 1);
      next.splice(target, 0, column);
      return next;
    });
  }

  function addColumn() {
    const name = newName.trim();
    if (!name || busy) return;
    if (
      rows.some(
        (row) =>
          row.name.trim().toLocaleLowerCase("pt-BR") ===
          name.toLocaleLowerCase("pt-BR"),
      )
    ) {
      setError("Use um nome diferente para cada coluna.");
      return;
    }
    const id = nextId.current++;
    setRows((current) => [
      ...current,
      { id, name, originalName: "", color: newColor },
    ]);
    setNewName("");
    setError("");
  }

  return (
    <form
      className="development-columns-editor"
      onSubmit={async (event) => {
        event.preventDefault();
        if (busy) return;
        const names = rows.map(({ name }) => name.trim());
        if (!names.length || names.some((name) => !name || name.length > 80)) {
          setError(
            "Preencha todos os nomes. Cada coluna pode ter até 80 caracteres.",
          );
          return;
        }
        const uniqueNames = new Set(
          names.map((name) => name.toLocaleLowerCase("pt-BR")),
        );
        if (uniqueNames.size !== names.length) {
          setError("Use um nome diferente para cada coluna.");
          return;
        }
        setError("");
        if (
          await onSave(
            rows.map(({ color }, index) => ({ name: names[index], color })),
          )
        ) {
          setRows((current) =>
            current.map((row, index) => ({
              ...row,
              name: names[index],
              originalName: names[index],
            })),
          );
        }
      }}
    >
      <section aria-label="Etapas do Kanban">
        <div className="development-stage-add">
          <input
            aria-label="Nome da nova etapa"
            placeholder="Nome da nova etapa"
            value={newName}
            maxLength={80}
            disabled={busy}
            onChange={(event) => setNewName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                addColumn();
              }
            }}
          />
          <DevelopmentColorPalette
            label="Cor da nova etapa"
            value={newColor}
            onChange={setNewColor}
            disabled={busy}
          />
          <button
            type="button"
            className="primary-button"
            disabled={busy || !newName.trim()}
            onClick={addColumn}
          >
            <Plus size={16} aria-hidden="true" /> Adicionar etapa
          </button>
        </div>
        <ol
          className="development-column-fields"
          aria-label="Ordem das colunas"
        >
          {rows.map((row, index) => {
            const count = occupiedColumns.get(row.originalName) ?? 0;
            const label = row.name || "coluna " + (index + 1);
            return (
              <li
                key={row.id}
                className="development-column-field"
                onDragOver={(event) => {
                  if (!busy && draggedColumn.current !== null)
                    event.preventDefault();
                }}
                onDrop={(event) => {
                  if (busy || draggedColumn.current === null) return;
                  event.preventDefault();
                  const from = rows.findIndex(
                    (entry) => entry.id === draggedColumn.current,
                  );
                  draggedColumn.current = null;
                  if (from >= 0 && from !== index) move(from, index);
                }}
              >
                <button
                  type="button"
                  className="development-stage-grip"
                  draggable={!busy}
                  disabled={busy}
                  aria-label={"Reordenar " + label}
                  aria-keyshortcuts="ArrowUp ArrowDown"
                  title="Arraste ou use as setas do teclado para reordenar"
                  onKeyDown={(event) => {
                    if (event.key !== "ArrowUp" && event.key !== "ArrowDown")
                      return;
                    event.preventDefault();
                    move(index, index + (event.key === "ArrowUp" ? -1 : 1));
                  }}
                  onDragStart={(event) => {
                    draggedColumn.current = row.id;
                    event.dataTransfer.setData("text/plain", String(row.id));
                    event.dataTransfer.effectAllowed = "move";
                  }}
                  onDragEnd={() => {
                    draggedColumn.current = null;
                  }}
                >
                  <GripVertical size={17} aria-hidden="true" />
                </button>
                <div className="development-column-name">
                  <input
                    id={"development-column-" + row.id}
                    value={row.name}
                    onChange={(event) => {
                      const name = event.target.value;
                      setRows((current) =>
                        current.map((entry) =>
                          entry.id === row.id ? { ...entry, name } : entry,
                        ),
                      );
                      setError("");
                    }}
                    disabled={busy}
                    readOnly={count > 0}
                    maxLength={80}
                    required
                    placeholder="Nome da coluna"
                    aria-label={"Nome da coluna " + (index + 1)}
                    aria-describedby={
                      count ? "development-column-count-" + row.id : undefined
                    }
                  />
                  {count > 0 && (
                    <small id={"development-column-count-" + row.id}>
                      {count === 1
                        ? "1 demanda nesta coluna"
                        : count + " demandas nesta coluna"}
                    </small>
                  )}
                </div>
                <input
                  type="color"
                  className="development-column-color"
                  value={row.color}
                  disabled={busy}
                  title={"Cor de " + label}
                  aria-label={"Cor de " + label}
                  onChange={(event) => {
                    const color = event.target.value;
                    setRows((current) =>
                      current.map((entry) =>
                        entry.id === row.id ? { ...entry, color } : entry,
                      ),
                    );
                  }}
                />
                <div className="development-column-controls">
                  <button
                    type="button"
                    className="catalog-icon-button delete"
                    disabled={busy || count > 0 || rows.length === 1}
                    onClick={() => {
                      setRows((current) =>
                        current.filter((entry) => entry.id !== row.id),
                      );
                      setError("");
                    }}
                    title="Remover coluna"
                    aria-label={"Remover " + label}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
      </section>
      {occupiedColumns.size > 0 && (
        <p className="development-column-note">
          Mova as demandas de uma coluna antes de renomeá-la ou removê-la.
        </p>
      )}
      {error && (
        <p className="development-column-note" role="alert">
          {error}
        </p>
      )}
      <div className="development-column-footer">
        <button type="submit" className="primary-button" disabled={busy}>
          Salvar colunas
        </button>
      </div>
    </form>
  );
}

function DevelopmentCard({
  item,
  canEdit,
  canDelete,
  onOpen,
  onDelete,
  onDragStart,
  onDragEnd,
  inLastStage = false,
}: {
  item: WorkItem;
  inLastStage?: boolean;
  canEdit: boolean;
  canDelete: boolean;
  onOpen: () => void;
  onDelete: () => void;
  onDragStart?: (event: DragEvent<HTMLElement>) => void;
  onDragEnd?: (event: DragEvent<HTMLElement>) => void;
}) {
  const detail = readDevelopment(item.description)!;
  const deletable = canDelete && !isTaskItem(item);
  const assignee = developmentAssignee(item, detail) || "Sem responsável";
  const daysSinceUpdate = Math.max(
    0,
    Math.floor((Date.now() - Date.parse(item.updated_at)) / 86_400_000),
  );
  const updateAge = !Number.isFinite(daysSinceUpdate)
    ? "—"
    : daysSinceUpdate === 0
      ? "Hoje"
      : "Há " + daysSinceUpdate + (daysSinceUpdate === 1 ? " dia" : " dias");
  return (
    <article
      data-reminder-entity-id={item.id}
      className={
        "development-card-shell development-card-compact" +
        (detail.completed || inLastStage ? " is-completed" : "")
      }
      draggable={Boolean(canEdit && onDragStart)}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
    >
      <div
        className="development-card"
        role="button"
        tabIndex={0}
        onClick={onOpen}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onOpen();
          }
        }}
      >
        <span className="development-card-code">
          {detail.sourceProtocol || item.id.slice(0, 8)}
        </span>
        <strong className="development-card-title">{item.title}</strong>
        <small className="development-card-client">
          {item.customer_name || "Demanda interna"}
        </small>
        <footer className="development-card-meta">
          <span className="development-card-assignee" title={assignee}>
            <UserRound size={14} aria-hidden="true" />
            <span className="sr-only">Responsável: </span>
            <span className="development-card-assignee-name">{assignee}</span>
          </span>
          <span className="development-card-updated" title="Última atualização">
            <Clock3 size={13} aria-hidden="true" />
            <span className="sr-only">Última atualização: </span>
            {updateAge}
          </span>
        </footer>
      </div>
      {(canEdit || deletable) && (
        <span className="development-card-actions">
          {canEdit && (
            <button
              type="button"
              onClick={onOpen}
              title="Editar detalhes"
              aria-label="Editar detalhes"
            >
              <Pencil size={14} />
            </button>
          )}
          {deletable && (
            <button
              type="button"
              className="delete"
              onClick={onDelete}
              title="Excluir demanda"
              aria-label="Excluir demanda"
            >
              <Trash2 size={14} />
            </button>
          )}
        </span>
      )}
    </article>
  );
}

function ProcessView({
  columns,
  colors,
  releases,
  items,
  view,
  busy,
  canEdit,
  canDelete,
  onOpen,
  onDelete,
  onMove,
  onOpenRelease,
  onCreateTask,
}: {
  columns: string[];
  colors?: Record<string, string>;
  releases: WorkItem[];
  items: WorkItem[];
  view: "list" | "kanban";
  busy: boolean;
  canEdit: boolean;
  canDelete: boolean;
  onOpen: (item: WorkItem) => void;
  onDelete: (item: WorkItem) => void;
  onMove: (item: WorkItem, stage: string, versionId?: string) => void;
  onOpenRelease?: (releaseId: string) => void;
  onCreateTask?: (releaseId: string) => void;
}) {
  const dragged = useRef<{ id: string; row: string; stage: string } | null>(
    null,
  );
  const active = items.flatMap((item) => {
    const detail = readDevelopment(item.description);
    if (
      !detail?.processStage ||
      ["Aguardando triagem", "Finalizada"].includes(detail.processStage)
    )
      return [];
    return [{ ...detail, item }];
  });

  if (view === "list") {
    return (
      <section className="development-list">
        <div className="development-list-head">
          <span>Demanda</span>
          <span>Cliente</span>
          <span>Processo</span>
          <span>Atualização</span>
          <span>Ações</span>
        </div>
        {active.length === 0 ? (
          <Empty />
        ) : (
          <PaginatedItems label="registros">
            {active.map(({ item, processStage }) => (
              <DevelopmentListRow
                key={item.id}
                item={item}
                secondary={item.customer_name || "Interno"}
                stage={processStage}
                owner={displayDate(item.updated_at)}
                canEdit={canEdit}
                canDelete={canDelete}
                onOpen={() => onOpen(item)}
                onDelete={() => onDelete(item)}
              />
            ))}
          </PaginatedItems>
        )}
      </section>
    );
  }

  const { rows, stageTotals } = groupDevelopmentBoard(
    active,
    releases,
    columns,
  );
  const releaseColors = new Map(
    releases.map((release) => [
      "release:" + release.id,
      readRelease(release.description)?.color,
    ]),
  );
  const canMove = canEdit && !busy;
  // Na mesma versão move de coluna; para outra versão, só em linhas de versão cadastrada
  // (a tarefa sempre fica com uma versão).
  const isDropTarget = (row: string, stage: string) =>
    canMove &&
    Boolean(dragged.current) &&
    (dragged.current?.row === row
      ? dragged.current.stage !== stage
      : row.startsWith("release:"));
  const clearDropTargets = (card: HTMLElement) => {
    card
      .closest(".development-version-scroll")
      ?.querySelectorAll(".drag-over")
      .forEach((cell) => cell.classList.remove("drag-over"));
    dragged.current = null;
  };

  return (
    <section
      className="development-board development-version-scroll"
      aria-label="Kanban de Desenvolvimento por versão"
      tabIndex={0}
      style={{ "--development-stage-count": columns.length } as CSSProperties}
    >
      <div
        className="development-version-board"
        role="table"
        aria-label="Demandas por versão e etapa"
      >
        <div
          role="row"
          className="development-version-row development-version-head"
        >
          <div role="columnheader" className="development-version-label">
            <Layers size={17} aria-hidden="true" />
            Versão
          </div>
          {columns.map((stage, index) => (
            <div
              role="columnheader"
              className="development-version-stage"
              key={stage}
            >
              <span
                className="development-version-dot"
                aria-hidden="true"
                style={
                  validDevelopmentColumnColor(colors?.[stage])
                    ? { backgroundColor: colors[stage] }
                    : undefined
                }
              />
              <span>{stage}</span>
              <b aria-label={stageTotals[index] + " demandas"}>
                {stageTotals[index]}
              </b>
            </div>
          ))}
        </div>
        {rows.map((row) => (
          <div role="row" className="development-version-row" key={row.key}>
            <div
              role="rowheader"
              className="development-version-label"
              style={
                {
                  "--development-version-color":
                    row.key === "unversioned"
                      ? "#64748b"
                      : (releaseColors.get(row.key) ?? developmentColors[0][1]),
                } as CSSProperties
              }
            >
              {row.key.startsWith("release:") && onOpenRelease ? (
                <button
                  type="button"
                  className="development-version-open"
                  onClick={() =>
                    onOpenRelease(row.key.slice("release:".length))
                  }
                  title="Ver tarefas da versão"
                >
                  <span
                    className="development-version-dot"
                    aria-hidden="true"
                  />
                  <span>
                    <strong>
                      {/^\d/.test(row.title)
                        ? "Versão " + row.title
                        : row.title}
                    </strong>
                    <small>
                      {row.total} {row.total === 1 ? "demanda" : "demandas"}
                    </small>
                  </span>
                </button>
              ) : (
                <>
                  <span
                    className="development-version-dot"
                    aria-hidden="true"
                  />
                  <div>
                    <strong>
                      {/^\d/.test(row.title)
                        ? "Versão " + row.title
                        : row.title}
                    </strong>
                    <small>
                      {row.total} {row.total === 1 ? "demanda" : "demandas"}
                    </small>
                  </div>
                </>
              )}
              {row.key.startsWith("release:") && onCreateTask && (
                <button
                  type="button"
                  className="development-version-add"
                  onClick={() => onCreateTask(row.key.slice("release:".length))}
                  title="Nova tarefa nesta versão"
                  aria-label={"Nova tarefa na versão " + row.title}
                >
                  <Plus size={16} aria-hidden="true" />
                </button>
              )}
            </div>
            {columns.map((stage, index) => (
              <div
                key={stage}
                role="cell"
                className="development-version-cell"
                onDragOver={(event) => {
                  if (!isDropTarget(row.key, stage)) return;
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "move";
                  event.currentTarget.classList.add("drag-over");
                }}
                onDragLeave={(event) => {
                  if (
                    !(event.relatedTarget instanceof Node) ||
                    !event.currentTarget.contains(event.relatedTarget)
                  ) {
                    event.currentTarget.classList.remove("drag-over");
                  }
                }}
                onDrop={(event) => {
                  event.currentTarget.classList.remove("drag-over");
                  if (!isDropTarget(row.key, stage)) return;
                  const id = readKanbanDrop(event, "workItemId");
                  const item = rows
                    .flatMap((entry) => entry.cells.flat())
                    .find((entry) => entry.id === id);
                  const origin = dragged.current;
                  if (item && origin && origin.id === id)
                    onMove(
                      item,
                      stage,
                      origin.row === row.key
                        ? undefined
                        : row.key.slice("release:".length),
                    );
                  dragged.current = null;
                }}
              >
                {row.cells[index].length === 0 ? (
                  <span
                    className="development-version-empty"
                    aria-label="Nenhuma demanda"
                  >
                    —
                  </span>
                ) : (
                  <PaginatedItems mode="kanban" label="cards">
                    {row.cells[index].map((item) => (
                      <DevelopmentCard
                        key={item.id}
                        item={item}
                        canEdit={canEdit}
                        canDelete={canDelete}
                        inLastStage={index === columns.length - 1}
                        onOpen={() => onOpen(item)}
                        onDelete={() => onDelete(item)}
                        onDragStart={
                          canMove
                            ? (event) => {
                                dragged.current = {
                                  id: item.id,
                                  row: row.key,
                                  stage,
                                };
                                beginKanbanDrag(event, "workItemId", item.id);
                              }
                            : undefined
                        }
                        onDragEnd={(event) =>
                          clearDropTargets(event.currentTarget)
                        }
                      />
                    ))}
                  </PaginatedItems>
                )}
              </div>
            ))}
          </div>
        ))}
      </div>
      {rows.length === 0 && (
        <Empty text="Nenhuma demanda para os filtros selecionados." />
      )}
    </section>
  );
}

function VersionView({
  items,
  releases,
  canCreate,
  canEdit,
  canDelete,
  onCreate,
  onEdit,
  onDelete,
  onOpen,
}: {
  items: WorkItem[];
  releases: WorkItem[];
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  onCreate: () => void;
  onEdit: (item: WorkItem) => void;
  onDelete: (item: WorkItem) => void;
  onOpen: (item: WorkItem) => void;
}) {
  return (
    <section className="version-list panel version-list-refined">
      <header>
        <div>
          <span className="eyebrow">LIBERAÇÕES · TI</span>
          <h2>Versões em validação</h2>
          <p>Organize as entregas, pontos de teste e previsão de publicação.</p>
        </div>
        {canCreate && (
          <button className="primary-button" onClick={onCreate}>
            <Plus size={16} /> Nova versão
          </button>
        )}
      </header>
      {releases.length === 0 ? (
        <Empty text="Cadastre a primeira versão para encaminhar demandas." />
      ) : (
        <div className="version-release-grid">
          {releases.map((release) => {
            const detail = readRelease(release.description)!;
            const related = items.filter(
              (item) =>
                readDevelopment(item.description)?.versionName ===
                release.title,
            );
            const validated = related.filter((item) => {
              const task = readDevelopment(item.description);
              return task ? countsAsValidated(task) : false;
            }).length;
            return (
              <article className="version-release" key={release.id}>
                <div className="version-release-head">
                  <span className="version-mark">
                    <GitBranch size={19} />
                  </span>
                  <span className="version-release-title">
                    <b>{release.title}</b>
                    <small>
                      {detail.plannedAt
                        ? `Previsão ${displayDate(detail.plannedAt)}`
                        : "Sem previsão definida"}
                    </small>
                  </span>
                  <em
                    className={
                      detail.status === "Liberada"
                        ? "is-tested"
                        : detail.status === "Suspensa"
                          ? "is-suspended"
                          : ""
                    }
                  >
                    {detail.status ?? "Planejada"}
                  </em>
                  <span className="development-inline-actions">
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => onEdit(release)}
                        title="Editar versão"
                        aria-label="Editar versão"
                      >
                        <Pencil size={15} />
                      </button>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        className="delete"
                        onClick={() => onDelete(release)}
                        title="Excluir versão"
                        aria-label="Excluir versão"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </span>
                </div>
                <div className="version-release-meta">
                  <span>
                    <b>{related.length}</b>
                    <small>Demandas</small>
                  </span>
                  <span>
                    <b>{validated}</b>
                    <small>Validadas</small>
                  </span>
                  <span>
                    <b>{Math.max(0, related.length - validated)}</b>
                    <small>Pendentes</small>
                  </span>
                </div>
                {detail.notes && (
                  <p className="version-release-notes">{detail.notes}</p>
                )}
                <div className="version-release-tasks">
                  <strong className="version-task-heading">
                    Pontos da versão
                  </strong>
                  {related.length === 0 ? (
                    <small>Nenhuma tarefa encaminhada ainda.</small>
                  ) : (
                    <>
                      {related.map((item) => {
                        const task = readDevelopment(item.description);
                        return (
                          <div
                            data-reminder-entity-id={item.id}
                            className="version-row-shell"
                            key={item.id}
                          >
                            <button
                              className="version-row"
                              onClick={() => onOpen(item)}
                            >
                              <span>
                                <b>{item.title}</b>
                                <small>
                                  {task?.sourceProtocol || "Demanda TI"}
                                </small>
                              </span>
                              <span>
                                {task
                                  ? versionKanbanStage(task)
                                  : "Etapa não identificada"}
                              </span>
                              <ChevronRight size={17} />
                            </button>
                            <span className="development-inline-actions">
                              {canEdit && (
                                <button
                                  type="button"
                                  onClick={() => onOpen(item)}
                                  title="Editar demanda"
                                >
                                  <Pencil size={14} />
                                </button>
                              )}
                              {canDelete && (
                                <button
                                  type="button"
                                  className="delete"
                                  onClick={() => onDelete(item)}
                                  title="Excluir demanda"
                                >
                                  <Trash2 size={14} />
                                </button>
                              )}
                            </span>
                          </div>
                        );
                      })}
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

function DevelopmentListRow({
  item,
  secondary,
  stage,
  owner,
  canEdit,
  canDelete,
  onOpen,
  onDelete,
}: {
  item: WorkItem;
  secondary: string;
  stage: string;
  owner: string;
  canEdit: boolean;
  canDelete: boolean;
  onOpen: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="development-list-row" data-reminder-entity-id={item.id}>
      <button className="development-list-main" onClick={onOpen}>
        <span>
          <b>{item.title}</b>
          <small>
            {readDevelopment(item.description)?.sourceProtocol ||
              "Demanda manual"}
          </small>
        </span>
        <span>{secondary}</span>
        <span>{stage}</span>
        <span>{owner}</span>
        <ChevronRight size={17} />
      </button>
      <span className="development-inline-actions">
        {canEdit && (
          <button type="button" onClick={onOpen} title="Editar demanda">
            <Pencil size={14} />
          </button>
        )}
        {canDelete && !isTaskItem(item) && (
          <button
            type="button"
            className="delete"
            onClick={onDelete}
            title="Excluir demanda"
          >
            <Trash2 size={14} />
          </button>
        )}
      </span>
    </div>
  );
}

function DevelopmentDrawer({
  item,
  detail,
  employees,
  canEdit,
  busy,
  user,
  onClose,
  onSave,
}: {
  item: WorkItem;
  detail: DevelopmentData;
  employees: Props["employees"];
  canEdit: boolean;
  busy: boolean;
  user: Props["user"];
  onClose: () => void;
  onSave: (
    item: WorkItem,
    detail: DevelopmentData,
    success: string,
  ) => Promise<{ id?: string } | false>;
}) {
  const [version, setVersion] = useState(detail.versionName ?? "");
  const [executor, setExecutor] = useState(detail.executor ?? "");
  const [developmentType, setDevelopmentType] = useState<
    "Bug" | "Novo desenvolvimento"
  >(detail.developmentType ?? "Bug");
  const [documentationUrl, setDocumentationUrl] = useState(
    detail.documentationUrl ?? "",
  );
  const [releaseNotes, setReleaseNotes] = useState(detail.releaseNotes ?? "");
  const [comment, setComment] = useState("");
  const update = (next: DevelopmentData, success: string) =>
    void onSave(item, next, success);
  const approveTriage = () =>
    update(
      stamp(
        { ...detail, triageStage: "Em análise" },
        "Triagem iniciada.",
        user.displayName,
      ),
      "Tarefa movida para análise da triagem.",
    );
  const forwardAdjustment = () =>
    update(
      stamp(
        { ...detail, processStage: "Ajuste", developmentType, executor },
        `Encaminhada para ${developmentType.toLocaleLowerCase("pt-BR")} com responsável ${executor || "não definido"}.`,
        user.displayName,
      ),
      "Tarefa encaminhada para ajuste.",
    );
  const finish = () =>
    update(
      stamp(
        { ...detail, processStage: "Finalizada" },
        "Tarefa finalizada pelo time de desenvolvimento.",
        user.displayName,
      ),
      "Tarefa finalizada com sucesso.",
    );
  const publishVersion = () => {
    if (!version.trim()) return;
    update(
      stamp(
        {
          ...detail,
          processStage: "Em validação",
          versionName: version.trim(),
          documentationUrl,
          releaseNotes,
          versionState: "Em validação",
        },
        `Versão ${version.trim()} enviada para validação.`,
        user.displayName,
      ),
      "Versão enviada para validação.",
    );
  };
  const inProduction = () =>
    update(
      stamp(
        { ...detail, processStage: "Em produção", versionState: "Liberada" },
        "Correção marcada como disponível em produção. Coordenação deve orientar o cliente.",
        user.displayName,
      ),
      "Correção liberada e coordenação notificada.",
    );
  return (
    <div
      className="drawer-backdrop"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
    >
      <aside className="drawer development-drawer">
        <header className="drawer-head simple">
          <div>
            <span className="eyebrow">
              DESENVOLVIMENTO · {detail.processStage}
            </span>
            <h2>{item.title}</h2>
            <p>
              {detail.sourceProtocol
                ? `Origem: ${detail.sourceProtocol}`
                : "Demanda cadastrada diretamente na triagem"}
            </p>
          </div>
          <button className="icon-button" onClick={onClose}>
            <X size={20} />
          </button>
        </header>
        <div className="development-drawer-content">
          <section className="development-info-grid">
            <div>
              <span>Triagem</span>
              <strong>{detail.triageStage}</strong>
            </div>
            <div>
              <span>Processo</span>
              <strong>{detail.processStage}</strong>
            </div>
            <div>
              <span>Cliente</span>
              <strong>{item.customer_name || "Interno"}</strong>
            </div>
            <div>
              <span>Solicitante</span>
              <strong>{item.owner || "Não informado"}</strong>
            </div>
          </section>
          <section className="development-description">
            <span>DESCRIÇÃO DA SOLICITAÇÃO</span>
            <p>
              {detail.sourceTaskId
                ? "Tarefa recebida da operação corporativa. Consulte a tarefa de origem para evidências e comentários."
                : (detail as DevelopmentData & { manualDescription?: string })
                    .manualDescription || "Sem detalhes adicionais."}
            </p>
          </section>
          {canEdit && (
            <section className="development-actions">
              <div>
                <span className="eyebrow">AÇÕES DO FLUXO</span>
                <h3>
                  {detail.processStage === "Aguardando triagem"
                    ? "Triagem da demanda"
                    : "Execução e publicação"}
                </h3>
              </div>
              {detail.processStage === "Aguardando triagem" && (
                <div className="drawer-actions">
                  <button
                    className="secondary-button"
                    disabled={busy || detail.triageStage === "Em análise"}
                    onClick={approveTriage}
                  >
                    Iniciar análise
                  </button>
                  <button
                    className="primary-button"
                    disabled={busy}
                    onClick={forwardAdjustment}
                  >
                    <Send size={15} /> Encaminhar para ajuste
                  </button>
                  <button
                    className="secondary-button danger-action"
                    disabled={busy}
                    onClick={finish}
                  >
                    Finalizar tarefa
                  </button>
                </div>
              )}
              {["Ajuste", "Desenvolvimento", "Correção"].includes(
                detail.processStage,
              ) && (
                <div className="drawer-actions">
                  <button
                    className="secondary-button"
                    disabled={busy}
                    onClick={() =>
                      update(
                        stamp(
                          { ...detail, processStage: "Desenvolvimento" },
                          "Tarefa assumida no desenvolvimento.",
                          user.displayName,
                        ),
                        cardMovedMessage(item.title, "Desenvolvimento"),
                      )
                    }
                  >
                    <Code2 size={15} /> Em desenvolvimento
                  </button>
                  <button
                    className="secondary-button"
                    disabled={busy}
                    onClick={() =>
                      update(
                        stamp(
                          { ...detail, processStage: "Correção" },
                          "Tarefa movida para correção.",
                          user.displayName,
                        ),
                        cardMovedMessage(item.title, "Correção"),
                      )
                    }
                  >
                    Correção
                  </button>
                  <button
                    className="primary-button"
                    disabled={busy}
                    onClick={finish}
                  >
                    <CheckCircle2 size={15} /> Finalizar tarefa
                  </button>
                </div>
              )}
              {detail.processStage !== "Aguardando triagem" &&
                detail.processStage !== "Finalizada" && (
                  <div className="development-version-action">
                    <label>
                      Subir versão
                      <input
                        value={version}
                        onChange={(event) => setVersion(event.target.value)}
                        placeholder="Ex.: 4.32.0"
                      />
                    </label>
                    <button
                      className="secondary-button"
                      disabled={busy}
                      onClick={publishVersion}
                    >
                      <Tag size={15} /> Subir versão
                    </button>
                    <button
                      className="primary-button"
                      disabled={busy}
                      onClick={inProduction}
                    >
                      <Rocket size={15} /> Já em produção
                    </button>
                  </div>
                )}
            </section>
          )}
          <section className="development-history">
            <header>
              <span className="eyebrow">HISTÓRICO</span>
              <h3>Movimentações da demanda</h3>
            </header>
            <CommentHistory variant="history" label="movimentações">
              {detail.history.length === 0 ? (
                <p>Nenhuma movimentação registrada.</p>
              ) : (
                detail.history
                  .slice()
                  .reverse()
                  .map((entry, index) => (
                    <article key={`${entry.at}-${index}`}>
                      <i />
                      <div>
                        <b>
                          <CommentContent text={entry.text} />
                        </b>
                        <small>
                          {entry.by || "Sistema"} · {displayDate(entry.at)}
                        </small>
                      </div>
                    </article>
                  ))
              )}
            </CommentHistory>
          </section>
        </div>
      </aside>
    </div>
  );
}

function DevelopmentReleaseTasksModal({
  release,
  stages,
  items,
  tasks,
  pendingTasks,
  canManage,
  busy,
  onClose,
  onOpen,
  onEdit,
  onConclude,
}: {
  release: WorkItem;
  stages: string[];
  items: WorkItem[];
  tasks: TaskModuleData["tasks"];
  pendingTasks: number;
  canManage: boolean;
  busy: boolean;
  onClose: () => void;
  onOpen: (item: WorkItem) => void;
  onEdit: () => void;
  onConclude: () => void;
}) {
  const detail = readRelease(release.description);
  const stageIndex = (item: WorkItem) => {
    const index = stages.indexOf(
      readDevelopment(item.description)?.processStage ?? "",
    );
    return index < 0 ? stages.length : index;
  };
  const sorted = [...items].sort(
    (a, b) => stageIndex(a) - stageIndex(b) || a.title.localeCompare(b.title),
  );
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
    >
      <section
        className="modal development-release-modal development-release-tasks"
        role="dialog"
        aria-modal="true"
        aria-label={"Tarefas da versão " + release.title}
      >
        <div className="modal-head">
          <div>
            <span className="eyebrow">VERSÃO</span>
            <h2>{release.title}</h2>
            <p>
              {detail?.plannedAt
                ? "Previsão " + displayDate(detail.plannedAt)
                : "Sem previsão definida"}
              {" · "}
              {detail?.status ?? "Planejada"}
              {" · "}
              {items.length} {items.length === 1 ? "demanda" : "demandas"}
              {pendingTasks > 0 && ` · ${pendingTasks} em aberto`}
            </p>
          </div>
          <button type="button" className="icon-button" onClick={onClose}>
            <X size={19} />
          </button>
        </div>
        <div className="form-grid">
          {sorted.length === 0 ? (
            <div className="wide development-release-empty">
              <Empty text="Nenhuma demanda nesta versão." />
            </div>
          ) : (
            <div className="wide development-release-task-table">
              <div className="development-release-task-head" aria-hidden="true">
                <span>Demanda</span>
                <span>Entrega</span>
                <span>Coluna</span>
                <span>Status</span>
              </div>
              <ul className="development-release-task-list">
                {sorted.map((item) => {
                  const info = readDevelopment(item.description);
                  const task = tasks.find((entry) => entry.id === item.id);
                  const finished =
                    Boolean(task?.completedAt) && !task?.cancelled;
                  // Entrega: prazo do SLA quando existe, senão a data de entrega da tarefa.
                  const dueRaw = task?.slaDueAt ?? task?.dueAt ?? null;
                  const due = dueRaw ? new Date(dueRaw) : null;
                  const overdue = Boolean(
                    due &&
                    !Number.isNaN(due.getTime()) &&
                    !task?.completedAt &&
                    !task?.cancelled &&
                    due.getTime() < Date.now(),
                  );
                  const meta = [
                    {
                      label: "Responsável",
                      value: task?.assigneeName ?? item.owner,
                    },
                    { label: "Criada por", value: task?.creatorName },
                    {
                      label: "Cliente",
                      value: task?.customerName ?? item.customer_name,
                    },
                  ].filter((entry) => entry.value);
                  return (
                    <li key={item.id}>
                      <button type="button" onClick={() => onOpen(item)}>
                        <span className="development-release-task-main">
                          <small>
                            {info?.sourceProtocol}
                            {task?.priorityName && (
                              <em
                                style={{
                                  color: task.priorityColor || undefined,
                                }}
                              >
                                {task.priorityName}
                              </em>
                            )}
                          </small>
                          <strong>{item.title}</strong>
                          <span className="development-release-task-meta">
                            {meta.length === 0
                              ? "Sem responsável"
                              : meta.map((entry) => (
                                  <span key={entry.label}>
                                    {entry.label}: <b>{entry.value}</b>
                                  </span>
                                ))}
                          </span>
                        </span>
                        <span
                          className={`development-release-task-due ${overdue ? "is-overdue" : ""}`}
                        >
                          <b>
                            {due && !Number.isNaN(due.getTime())
                              ? new Intl.DateTimeFormat("pt-BR", {
                                  dateStyle: "short",
                                }).format(due)
                              : "Sem data"}
                          </b>
                          {overdue && <em>Atrasada</em>}
                        </span>
                        <span className="development-release-task-stage">
                          {info?.processStage}
                        </span>
                        <span
                          className={`status-pill ${finished ? "development-status-concluded" : ""}`}
                        >
                          {finished ? "Concluída" : item.status || "Em aberto"}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          <div className="form-actions wide">
            <button type="button" onClick={onClose}>
              Fechar
            </button>
            {canManage && (
              <>
                <button type="button" onClick={onEdit} disabled={busy}>
                  <Pencil size={15} /> Editar versão
                </button>
                {/* Versão já concluída só pode ser consultada ou editada. */}
                {detail?.status !== "Concluída" && (
                  <button
                    type="button"
                    className="development-conclude-button"
                    onClick={onConclude}
                    disabled={busy}
                  >
                    <CheckCircle2 size={16} /> Concluir versão
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

function MovePendingModal({
  from,
  releases,
  busy,
  onClose,
  onMove,
}: {
  from: WorkItem;
  releases: WorkItem[];
  busy: boolean;
  onClose: () => void;
  onMove: (targetId: string) => Promise<void>;
}) {
  const [targetId, setTargetId] = useState("");
  const targets = releases.filter((release) => release.id !== from.id);
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
    >
      <section
        className="modal development-release-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Mover tarefas pendentes"
      >
        <div className="modal-head">
          <div>
            <span className="eyebrow">VERSÃO {from.title}</span>
            <h2>Mover tarefas pendentes</h2>
            <p>
              As tarefas ainda não concluídas desta versão passam, com a mesma
              coluna, para a versão escolhida. As concluídas ficam onde estão.
            </p>
          </div>
          <button type="button" className="icon-button" onClick={onClose}>
            <X size={19} />
          </button>
        </div>
        <form
          className="form-grid"
          onSubmit={(event) => {
            event.preventDefault();
            if (targetId) void onMove(targetId);
          }}
        >
          <label className="wide">
            Versão de destino *
            <select
              required
              value={targetId}
              onChange={(event) => setTargetId(event.target.value)}
            >
              <option value="">Selecione a versão</option>
              {targets.map((release) => (
                <option key={release.id} value={release.id}>
                  {release.title}
                </option>
              ))}
            </select>
            {targets.length === 0 && (
              <small>Cadastre outra versão para mover as tarefas.</small>
            )}
          </label>
          <div className="form-actions wide">
            <button type="button" onClick={onClose}>
              Cancelar
            </button>
            <button
              className="primary-button compact-save"
              disabled={busy || !targetId}
            >
              Mover pendentes
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function DevelopmentReleaseModal({
  release,
  busy,
  onClose,
  onCreate,
  pendingTasks,
  onConclude,
}: {
  release?: WorkItem;
  busy: boolean;
  onClose: () => void;
  onCreate: (
    title: string,
    plannedAt: string,
    notes: string,
    status: DevelopmentRelease["status"],
    color: string,
  ) => Promise<void>;
  pendingTasks: number;
  onConclude: (
    title: string,
    plannedAt: string,
    notes: string,
    color: string,
  ) => Promise<void>;
}) {
  const initial = release ? readRelease(release.description) : null;
  const [title, setTitle] = useState(release?.title ?? "");
  const [plannedAt, setPlannedAt] = useState(
    initial?.plannedAt?.slice(0, 10) ?? "",
  );
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [color, setColor] = useState(initial?.color ?? developmentColors[0][1]);
  const [status, setStatus] = useState<DevelopmentRelease["status"]>(
    initial?.status ?? "Planejada",
  );
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
    >
      <section
        className="modal development-release-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Planejar liberação"
      >
        <div className="modal-head">
          <div>
            <span className="eyebrow">
              {release ? "EDITAR VERSÃO" : "NOVA VERSÃO"}
            </span>
            <h2>{release ? "Atualizar liberação" : "Planejar liberação"}</h2>
            <p>
              Cadastre a data, o contexto e atualize o status da versão durante
              todo o ciclo.
            </p>
          </div>
          <button type="button" className="icon-button" onClick={onClose}>
            <X size={19} />
          </button>
        </div>
        <form
          className="form-grid"
          onSubmit={(event) => {
            event.preventDefault();
            void onCreate(title, plannedAt, notes, status, color);
          }}
        >
          <label className="wide">
            Título da versão *
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              required
              placeholder="Ex.: 2026.08.1"
            />
          </label>
          <label>
            Data prevista *
            <input
              type="date"
              value={plannedAt}
              onChange={(event) => setPlannedAt(event.target.value)}
              required
            />
          </label>
          <label>
            Status da versão
            <select
              value={status}
              className={
                status === "Concluída" ? "development-status-concluded" : ""
              }
              onChange={(event) =>
                setStatus(event.target.value as DevelopmentRelease["status"])
              }
            >
              <option>Planejada</option>
              <option>Em validação</option>
              <option>Liberada</option>
              <option>Em produção</option>
              <option>Suspensa</option>
              <option>Concluída</option>
            </select>
          </label>
          <fieldset className="wide development-release-color">
            <legend>Cor da versão</legend>
            <DevelopmentColorPalette
              label="Cor da versão"
              value={color}
              onChange={setColor}
              disabled={busy}
            />
          </fieldset>
          <label className="wide">
            Observação
            <textarea
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              rows={4}
              placeholder="Resumo da versão e pontos previstos."
            />
          </label>
          <div className="form-actions wide">
            <button type="button" onClick={onClose}>
              Cancelar
            </button>
            {release && !(status === "Concluída" && pendingTasks === 0) && (
              <button
                type="button"
                className="development-conclude-button"
                disabled={busy || !title.trim() || !plannedAt}
                onClick={() => void onConclude(title, plannedAt, notes, color)}
              >
                <CheckCircle2 size={16} /> Concluir versão
              </button>
            )}
            <button
              className="primary-button compact-save"
              disabled={busy || !title.trim() || !plannedAt}
            >
              <Rocket size={16} />{" "}
              {release ? "Salvar alterações" : "Cadastrar versão"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function DevelopmentDrawerV2({
  parentModule,
  stages,
  item,
  detail,
  releases,
  employees,
  canEdit,
  canDelete,
  busy,
  user,
  onClose,
  onDelete,
  onSave,
  onChangeSla,
}: {
  parentModule?: TaskModuleData | null;
  stages: string[];
  item: WorkItem;
  detail: DevelopmentData;
  releases: WorkItem[];
  employees: Props["employees"];
  canEdit: boolean;
  canDelete: boolean;
  busy: boolean;
  user: Props["user"];
  onClose: () => void;
  onDelete: () => void;
  onSave: (
    item: WorkItem,
    detail: DevelopmentData,
    success: string,
  ) => Promise<{ id?: string } | false>;
  onChangeSla?: (
    taskId: string,
    slaPolicyId: string | null,
    version: number,
  ) => void;
}) {
  const developers = employees.filter(isDevelopmentEmployee);
  const [executor, setExecutor] = useState(detail.executor ?? "");
  const [version, setVersion] = useState(detail.versionName ?? "");
  const [doc, setDoc] = useState(detail.documentationUrl ?? "");
  const [points, setPoints] = useState(detail.releaseNotes ?? "");
  const [comment, setComment] = useState("");
  const [activityTab, setActivityTab] = useState<"comments" | "history">(
    "comments",
  );
  const [commentLimit, setCommentLimit] = useState(6);
  const [historyLimit, setHistoryLimit] = useState(8);
  const [evidenceText, setEvidenceText] = useState("");
  const editSectionRef = useRef<HTMLElement | null>(null);
  const save = (next: DevelopmentData, message: string, notice = message) =>
    void onSave(item, stamp(next, message, user.displayName), notice);
  const openEditor = () => {
    const section = editSectionRef.current;
    if (!section) return;
    section.scrollIntoView({ behavior: "smooth", block: "start" });
    window.requestAnimationFrame(() =>
      section
        .querySelector<HTMLElement>("select, input:not([readonly]), textarea")
        ?.focus({ preventScroll: true }),
    );
  };
  const [parentOpen, setParentOpen] = useState(false);
  const parentTask = parentModule?.tasks.find(
    (task) => task.id === detail.sourceTaskId,
  );
  const snapshot = detail.sourceSnapshot;
  return (
    <div
      className="drawer-backdrop"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
    >
      <aside
        className="drawer development-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={item.title}
      >
        <header className="drawer-head simple">
          <div>
            <span className="eyebrow">TI · {detail.processStage}</span>
            <h2>{item.title}</h2>
            <p>
              {detail.sourceProtocol
                ? `Tarefa matriz ${detail.sourceProtocol}`
                : "Demanda interna"}
            </p>
          </div>
          <div className="development-drawer-head-actions">
            {canEdit && (
              <button
                type="button"
                className="secondary-button"
                onClick={openEditor}
              >
                <Pencil size={15} /> Editar
              </button>
            )}
            {canDelete && (
              <button
                type="button"
                className="danger-button"
                disabled={busy}
                onClick={onDelete}
              >
                <Trash2 size={15} /> Excluir
              </button>
            )}
            <button
              className="icon-button"
              onClick={onClose}
              aria-label="Fechar"
            >
              <X size={20} />
            </button>
          </div>
        </header>
        <div className="development-drawer-content">
          <div className="development-drawer-main">
            <section className="development-description">
              <span>TAREFA MATRIZ</span>
              <p>{snapshot?.description || "Sem descrição disponível."}</p>
              <div className="development-source-meta">
                <span>{snapshot?.type || "Sem tipo"}</span>
                <span>{snapshot?.status || "Sem status"}</span>
                <span>{snapshot?.priority || "Sem prioridade"}</span>
              </div>
              {snapshot?.attachments?.length ? (
                <div className="comment-attachments">
                  {snapshot.attachments.map((file, index) => (
                    <FilePreview
                      key={`${file.url}-${index}`}
                      url={file.url || ""}
                      name={file.fileName || "Evidência"}
                    />
                  ))}
                </div>
              ) : (
                <small>Sem fotos ou vídeos anexados.</small>
              )}
              {detail.sourceTaskId && (
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => {
                    if (parentTask) setParentOpen(true);
                    else
                      window.location.href = `/?mod=tasks&task=${detail.sourceTaskId}`;
                  }}
                >
                  <ClipboardList size={15} /> Acessar tarefa completa
                </button>
              )}
            </section>
            <section className="development-history development-activity">
              <div
                className="development-activity-tabs"
                role="tablist"
                aria-label="Atividade da demanda"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activityTab === "comments"}
                  onClick={() => setActivityTab("comments")}
                >
                  <MessageSquareText size={16} /> Comentários{" "}
                  <span>{(detail.comments ?? []).length}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activityTab === "history"}
                  onClick={() => setActivityTab("history")}
                >
                  <History size={16} /> Histórico{" "}
                  <span>{detail.history.length}</span>
                </button>
              </div>
              <div
                className="development-activity-panel"
                role="tabpanel"
                hidden={activityTab !== "comments"}
              >
                <div className="development-comment-list">
                  {(detail.comments ?? []).length === 0 ? (
                    <div className="development-activity-empty">
                      <MessageSquareText size={32} />
                      <strong>Nenhum comentário registrado.</strong>
                      <span>
                        Registre o primeiro comentário para iniciar o
                        acompanhamento.
                      </span>
                    </div>
                  ) : (
                    <>
                      {(detail.comments ?? []).length > commentLimit && (
                        <button
                          type="button"
                          className="development-see-more"
                          onClick={() => setCommentLimit((value) => value + 6)}
                        >
                          <ChevronDown size={15} /> Ver comentários anteriores (
                          {(detail.comments ?? []).length - commentLimit})
                        </button>
                      )}
                      {(detail.comments ?? [])
                        .slice(-commentLimit)
                        .map((entry, index) => (
                          <article
                            key={`${entry.at}-${index}`}
                            className={
                              entry.author === user.displayName ? "own" : ""
                            }
                          >
                            <span className="development-avatar">
                              {initialsOf(entry.author)}
                            </span>
                            <div>
                              <header>
                                <b>{entry.author}</b>
                                <time>{displayDate(entry.at)}</time>
                              </header>
                              <p>
                                <CommentContent text={entry.text} />
                              </p>
                            </div>
                          </article>
                        ))}
                    </>
                  )}
                </div>
                <div
                  data-comment-composer="true"
                  className="enterprise-comment-form"
                >
                  <CommentInput
                    disabled={!canEdit || busy}
                    data-comment-input="true"
                    value={comment}
                    onChange={(event) => setComment(event.target.value)}
                    placeholder="Escreva uma mensagem…"
                    rows={2}
                  />
                  <button
                    className="primary-button"
                    disabled={!canEdit || busy || !comment.trim()}
                    onClick={() => {
                      save(
                        {
                          ...detail,
                          comments: [
                            ...(detail.comments ?? []),
                            {
                              text: comment,
                              author: user.displayName,
                              at: new Date().toISOString(),
                            },
                          ],
                        },
                        "Comentário registrado e disponibilizado aos participantes.",
                        "",
                      );
                      setComment("");
                    }}
                  >
                    <MessageSquareText size={15} /> Comentar
                  </button>
                </div>
              </div>
              <div
                className="development-activity-panel"
                role="tabpanel"
                hidden={activityTab !== "history"}
              >
                <div className="development-history-list">
                  {detail.history
                    .slice()
                    .reverse()
                    .slice(0, historyLimit)
                    .map((entry, index) => (
                      <article key={`${entry.at}-h-${index}`}>
                        <i />
                        <div>
                          <b>
                            <CommentContent text={entry.text} />
                          </b>
                          <small>
                            {entry.by || "Sistema"} · {displayDate(entry.at)}
                          </small>
                        </div>
                      </article>
                    ))}
                  {detail.history.length > historyLimit && (
                    <button
                      type="button"
                      className="development-see-more"
                      onClick={() => setHistoryLimit((value) => value + 8)}
                    >
                      <ChevronDown size={15} /> Ver mais histórico (
                      {detail.history.length - historyLimit})
                    </button>
                  )}
                </div>
              </div>
            </section>
          </div>
          <div className="development-drawer-side">
            <section className="development-info-grid">
              <div>
                <span>Responsável TI</span>
                {canEdit && detail.processStage !== "Aguardando triagem" ? (
                  <select
                    aria-label="Responsável TI"
                    value={detail.executor ?? ""}
                    disabled={busy}
                    onChange={(event) =>
                      save(
                        { ...detail, executor: event.target.value },
                        event.target.value
                          ? `Responsável alterado para ${event.target.value}.`
                          : "Responsável removido.",
                      )
                    }
                  >
                    <option value="">A definir</option>
                    {detail.executor &&
                      !developers.some(
                        (employee) => employee.displayName === detail.executor,
                      ) && <option>{detail.executor}</option>}
                    {developers.map((employee) => (
                      <option value={employee.displayName} key={employee.id}>
                        {employee.displayName}
                      </option>
                    ))}
                  </select>
                ) : (
                  <strong>{detail.executor ?? "A definir"}</strong>
                )}
              </div>
              <div>
                <span>Etapa do Kanban</span>
                {canEdit ? (
                  <select
                    value={detail.processStage}
                    disabled={busy}
                    onChange={(event) =>
                      save(
                        {
                          ...detail,
                          processStage: event.target
                            .value as DevelopmentData["processStage"],
                          triageStage:
                            event.target.value === "Aguardando triagem"
                              ? "Recebida"
                              : detail.triageStage,
                        },
                        cardMovedMessage(item.title, event.target.value),
                      )
                    }
                  >
                    <option>Aguardando triagem</option>
                    {stages.map((stage) => (
                      <option key={stage}>{stage}</option>
                    ))}
                    <option>Finalizada</option>
                  </select>
                ) : (
                  <strong>{detail.processStage}</strong>
                )}
              </div>
              {parentTask && parentModule && (
                <div>
                  <span>Política de SLA</span>
                  {canEdit && onChangeSla ? (
                    <select
                      aria-label="Política de SLA"
                      value={parentTask.slaPolicyId ?? ""}
                      disabled={busy}
                      onChange={(event) =>
                        onChangeSla(
                          parentTask.id,
                          event.target.value || null,
                          parentTask.version,
                        )
                      }
                    >
                      <option value="">Sem SLA</option>
                      {parentModule.slaPolicies
                        .filter((policy) => policy.active)
                        .map((policy) => (
                          <option value={policy.id} key={policy.id}>
                            {policy.name}
                          </option>
                        ))}
                    </select>
                  ) : (
                    <strong>
                      {parentModule.slaPolicies.find(
                        (policy) => policy.id === parentTask.slaPolicyId,
                      )?.name ?? "Sem SLA"}
                    </strong>
                  )}
                </div>
              )}
            </section>
            {canEdit && detail.processStage === "Aguardando triagem" && (
              <section ref={editSectionRef} className="development-actions">
                <h3>Triagem e encaminhamento</h3>
                <div className="lead-control-grid">
                  <label>
                    Responsável do TI
                    <SearchablePeopleSelect
                      searchLabel="Responsável do TI"
                      value={executor}
                      onChange={(event) => setExecutor(event.target.value)}
                    >
                      <option value="">Selecionar colaborador</option>
                      {developers.map((employee) => (
                        <option value={employee.displayName} key={employee.id}>
                          {employee.displayName}
                        </option>
                      ))}
                    </SearchablePeopleSelect>
                  </label>
                </div>
                <div className="drawer-actions">
                  <button
                    className="secondary-button"
                    disabled={busy}
                    onClick={() =>
                      save(
                        { ...detail, triageStage: "Em análise" },
                        "Triagem iniciada.",
                      )
                    }
                  >
                    Iniciar análise
                  </button>
                  <button
                    className="primary-button"
                    disabled={busy || !executor}
                    onClick={() =>
                      save(
                        {
                          ...detail,
                          triageStage: "Em análise",
                          processStage: "Ajuste",
                          executor,
                        },
                        "Encaminhada para ajuste.",
                      )
                    }
                  >
                    <Send size={15} /> Enviar para ajuste
                  </button>
                </div>
              </section>
            )}
            {canEdit && detail.processStage !== "Aguardando triagem" && (
              <section
                ref={editSectionRef}
                className="development-actions development-publication"
              >
                <h3>Publicação</h3>
                <div className="development-publication-fields">
                  <label>
                    Versão vinculada
                    <select
                      value={
                        releases.find((release) =>
                          detail.versionId
                            ? release.id === detail.versionId
                            : release.title === detail.versionName,
                        )?.id ?? ""
                      }
                      disabled={busy}
                      onChange={(event) => {
                        // Só vincula a versão: a demanda continua na coluna em que está.
                        const release = releases.find(
                          (entry) => entry.id === event.target.value,
                        );
                        setVersion(release?.title ?? "");
                        save(
                          {
                            ...detail,
                            versionId: release?.id,
                            versionName: release?.title ?? "",
                            documentationUrl: doc,
                            releaseNotes: points,
                          },
                          release
                            ? `Versão ${release.title} vinculada à demanda.`
                            : "Versão removida da demanda.",
                        );
                      }}
                    >
                      <option value="">Sem versão</option>
                      {releases.map((release) => (
                        <option value={release.id} key={release.id}>
                          {release.title}
                          {readRelease(release.description)?.status
                            ? ` · ${readRelease(release.description)?.status}`
                            : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Documentação
                    <input
                      value={doc}
                      onChange={(event) => setDoc(event.target.value)}
                      placeholder="https://..."
                    />
                  </label>
                  <label className="development-publication-wide">
                    Pontos da versão
                    <textarea
                      value={points}
                      onChange={(event) => setPoints(event.target.value)}
                      rows={4}
                      placeholder="Liste os pontos que serão liberados nesta versão."
                    />
                  </label>
                </div>
                {releases.length === 0 && (
                  <small>
                    Cadastre uma versão na etapa Versão antes de publicar.
                  </small>
                )}
                <footer className="development-publication-footer">
                  {detail.versionName ? (
                    <label className="checkbox-label">
                      <input
                        type="checkbox"
                        checked={detail.tested ?? false}
                        onChange={(event) =>
                          save(
                            {
                              ...detail,
                              tested: event.target.checked,
                              testComment: detail.testComment ?? "",
                            },
                            event.target.checked
                              ? `Versão testada por ${user.displayName}.`
                              : "Teste da versão reaberto.",
                          )
                        }
                      />{" "}
                      Marcar como testada por {user.displayName}
                    </label>
                  ) : (
                    <span />
                  )}
                  <button
                    className="primary-button"
                    disabled={busy || !detail.versionName}
                    onClick={() =>
                      save(
                        {
                          ...detail,
                          processStage: "Em produção",
                          versionState: "Liberada",
                        },
                        "Funcionalidade liberada em produção.",
                      )
                    }
                  >
                    <Rocket size={15} /> Já em produção
                  </button>
                </footer>
              </section>
            )}
            {detail.processStage !== "Aguardando triagem" && (
              <DevelopmentEvidenceChecklist
                detail={detail}
                busy={busy}
                canEdit={canEdit}
                userName={user.displayName}
                value={evidenceText}
                onValue={setEvidenceText}
                onSave={save}
              />
            )}
          </div>
        </div>
      </aside>
      {parentOpen && parentTask && parentModule && (
        <TaskDetail
          task={parentTask}
          module={parentModule}
          customers={[]}
          user={{
            email: "",
            displayName: user.displayName,
            role: user.role,
            department: "",
            isCoordinator: user.isCoordinator,
          }}
          canManage={false}
          canEdit={false}
          canRemind={false}
          canSchedule={false}
          startEditing={false}
          has={() => false}
          busy={false}
          onClose={() => setParentOpen(false)}
          operate={async () => false}
          onSendToDevelopment={async () => false}
          uploadAttachments={async () => false}
          deleteAttachment={async () => false}
        />
      )}{" "}
    </div>
  );
}

export function LinkedDevelopmentDrawer({
  item,
  taskModule,
  user,
  onClose,
}: {
  item: WorkItem;
  taskModule: TaskModuleData;
  user: Props["user"];
  onClose: () => void;
}) {
  const detail = readDevelopment(item.description);
  if (!detail) return null;
  return (
    <DevelopmentDrawerV2
      parentModule={taskModule}
      stages={processColumns.map((column) => column.name)}
      item={item}
      detail={withLiveSource(detail, taskModule)}
      releases={[]}
      employees={[]}
      canEdit={false}
      canDelete={false}
      busy={false}
      user={user}
      onClose={onClose}
      onDelete={() => undefined}
      onSave={async () => false}
    />
  );
}

function DevelopmentEvidenceChecklist({
  detail,
  busy,
  canEdit,
  userName,
  value,
  onValue,
  onSave,
}: {
  detail: DevelopmentData;
  busy: boolean;
  canEdit: boolean;
  userName: string;
  value: string;
  onValue: (value: string) => void;
  onSave: (next: DevelopmentData, message: string) => void;
}) {
  const entries = detail.testEvidence ?? [];
  const add = () => {
    const title = value.trim();
    if (title.length < 3) return;
    onSave(
      {
        ...detail,
        testEvidence: [
          ...entries,
          {
            id: crypto.randomUUID(),
            title,
            done: false,
            author: userName,
            at: new Date().toISOString(),
          },
        ],
      },
      `Evidência de teste adicionada: ${title}.`,
    );
    onValue("");
  };
  return (
    <section className="development-test-evidence">
      <header>
        <div>
          <span className="eyebrow">VALIDAÇÃO DE TESTES</span>
          <h3>Checklist de evidências</h3>
          <p>Registre cada cenário validado antes da conclusão da entrega.</p>
        </div>
        <b>
          {entries.filter((entry) => entry.done).length}/{entries.length}
        </b>
      </header>
      {canEdit && (
        <div className="development-evidence-entry">
          <input
            value={value}
            onChange={(event) => onValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                add();
              }
            }}
            placeholder="Ex.: Fluxo validado no ambiente de testes"
          />
          <button
            className="secondary-button"
            disabled={busy || value.trim().length < 3}
            onClick={add}
          >
            <Plus size={15} /> Adicionar
          </button>
        </div>
      )}
      <div className="development-evidence-list">
        {entries.length === 0 ? (
          <p>Nenhuma evidência registrada.</p>
        ) : (
          <>
            {entries.map((entry) => (
              <label className={entry.done ? "done" : ""} key={entry.id}>
                <input
                  type="checkbox"
                  checked={entry.done}
                  disabled={!canEdit || busy}
                  onChange={(event) =>
                    onSave(
                      {
                        ...detail,
                        testEvidence: entries.map((current) =>
                          current.id === entry.id
                            ? { ...current, done: event.target.checked }
                            : current,
                        ),
                      },
                      `${event.target.checked ? "Evidência concluída" : "Evidência reaberta"}: ${entry.title}.`,
                    )
                  }
                />
                <span>
                  <strong>{entry.title}</strong>
                  <small>
                    {entry.author} · {displayDate(entry.at)}
                  </small>
                </span>
                {canEdit && (
                  <button
                    type="button"
                    className="delete"
                    onClick={() =>
                      onSave(
                        {
                          ...detail,
                          testEvidence: entries.filter(
                            (current) => current.id !== entry.id,
                          ),
                        },
                        `Evidência removida: ${entry.title}.`,
                      )
                    }
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </label>
            ))}
          </>
        )}
      </div>
    </section>
  );
}

function Empty({
  text = "Nenhuma tarefa nesta visualização.",
}: {
  text?: string;
}) {
  return (
    <div className="development-empty">
      <ClipboardList size={22} />
      <p>{text}</p>
    </div>
  );
}
