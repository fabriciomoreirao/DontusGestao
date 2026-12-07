"use client";
import PaginatedItems from "@/app/PaginatedItems";

import CommentHistory from "@/app/CommentHistory";
import CommentInput, { CommentContent } from "@/app/CommentInput";

import { TaskDetail, type TaskModuleData } from "@/app/TasksModule";
import FilePreview from "@/app/FilePreview";
import { beginKanbanDrag, readKanbanDrop } from "@/lib/kanban-drag";

import SearchablePeopleSelect from "@/app/SearchablePeopleSelect";

import { useReminderFilter } from "@/app/ReminderFilters";

import {
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Code2,
  Columns3,
  FileText,
  GitBranch,
  List,
  MessageSquareText,
  Pencil,
  Plus,
  Rocket,
  Send,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { createPortal } from "react-dom";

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
  versionState?:
    "Aguardando validação" | "Em validação" | "Liberada" | "Suspensa";
  history: DevelopmentHistory[];
};
type DevelopmentRelease = {
  kind: "developmentRelease";
  plannedAt: string;
  notes: string;
  status?:
    | "Planejada"
    | "Em testes"
    | "Em validação"
    | "Liberada"
    | "Em produção"
    | "Suspensa";
  testedBy?: string;
  testedAt?: string;
  bugReports: Array<{ text: string; author: string; at: string }>;
};

type Props = {
  taskModule?: TaskModuleData | null;
  items: WorkItem[];
  employees: Array<{ id: string; displayName: string; department?: string }>;
  user: { displayName: string; role: string; isCoordinator: boolean };
  canEdit: boolean;
  canCreate: boolean;
  busy: boolean;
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
// Tarefas de tipos marcados como Desenvolvimento entram nos quadros como cards, sem cópia:
// o card aponta para a própria tarefa e mover o card muda a etapa na tarefa.
const TASK_ITEM_TYPE = "Tarefa";
const isTaskItem = (item: WorkItem) => item.record_type === TASK_ITEM_TYPE;
function developmentTaskItems(module?: TaskModuleData | null): WorkItem[] {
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
        triageStage: task.developmentTriageStage || "Recebida",
        processStage: task.developmentStage,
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
function readRelease(raw: string): DevelopmentRelease | null {
  try {
    const parsed = JSON.parse(raw) as Partial<DevelopmentRelease>;
    return parsed.kind === "developmentRelease"
      ? {
          kind: "developmentRelease",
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

const displayDate = (value: string) =>
  new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
const versionKanbanStage = (detail: DevelopmentData) => detail.processStage;
const countsAsValidated = (detail: DevelopmentData) =>
  detail.tested === true ||
  ["Em validação", "Em produção", "Finalizada"].includes(detail.processStage);

export default function DevelopmentModule({
  items,
  taskModule,
  employees,
  user,
  canEdit,
  canCreate,
  busy,
  operate,
}: Props) {
  const [selectedTab, setTab] = useState<"triage" | "process" | "version">(
    "triage",
  );
  // Triagem e Versões são do coordenador do setor Desenvolvimento; os demais veem só o processo.
  const canTriage = taskModule?.canTriageDevelopment ?? false;
  const tab = canTriage ? selectedTab : "process";
  const [view, setView] = useState<"list" | "kanban">("kanban");
  const [selected, setSelected] = useState<WorkItem | null>(null);
  const [triageTaskId, setTriageTaskId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [configuring, setConfiguring] = useState(false);
  const settings = items.find(
    (item) =>
      item.module === "ti" && item.record_type === "Configuração de Kanban",
  );
  let configured: { triage?: string[]; process?: string[] } = {};
  try {
    configured = JSON.parse(settings?.description || "{}");
  } catch {
    /* defaults */
  }
  const taskItems = useMemo(
    () => developmentTaskItems(taskModule),
    [taskModule],
  );
  const boardItems = useMemo(
    () => [...items, ...taskItems],
    [items, taskItems],
  );
  const triageStages = [
    ...new Set([
      "Recebida",
      "Sugestões aprovadas",
      ...(configured.triage || ["Em análise"]),
      ...boardItems.flatMap((item) => {
        const detail = readDevelopment(item.description);
        return detail?.processStage === "Aguardando triagem"
          ? [detail.triageStage]
          : [];
      }),
      "Concluído",
    ]),
  ];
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
  const [editingRelease, setEditingRelease] = useState<WorkItem | "new" | null>(
    null,
  );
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
  const releases = useMemo(
    () =>
      items.filter(
        (item) => item.module === "ti" && readRelease(item.description),
      ),
    [items],
  );
  const filteredRecords = useMemo(
    () =>
      records.filter((item) => {
        const detail = readDevelopment(item.description)!;
        const needle = query.trim().toLocaleLowerCase("pt-BR");
        return (
          reminderFilter.matches({ entityId: item.id, title: item.title }) &&
          (!needle ||
            `${item.title} ${item.customer_name} ${item.owner} ${detail.sourceProtocol} ${detail.versionName || ""}`
              .toLocaleLowerCase("pt-BR")
              .includes(needle))
        );
      }),
    [records, query, reminderFilter.matches],
  );
  const visibleReleases = releases.filter(
    (release) =>
      (!query.trim() && reminderFilter.mode === "all") ||
      filteredRecords.some(
        (item) =>
          readDevelopment(item.description)?.versionName === release.title,
      ),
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
            .map(
              (item) =>
                readDevelopment(item.description)?.executor || item.owner,
            )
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
            (item) =>
              (readDevelopment(item.description)?.executor || item.owner) ===
              processOwner,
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
    lane: "triage" | "process",
  ) => {
    const detail = readDevelopment(item.description);
    if (!detail || !canEdit) return;
    const next =
      lane === "triage"
        ? target === "Concluído"
          ? { ...detail, processStage: "Finalizada" as const }
          : {
              ...detail,
              processStage: "Aguardando triagem",
              triageStage: target as DevelopmentData["triageStage"],
            }
        : {
            ...detail,
            processStage: target as DevelopmentData["processStage"],
          };
    if (
      lane === "triage"
        ? target === "Concluído"
          ? detail.processStage === "Finalizada"
          : detail.triageStage === target
        : detail.processStage === target
    )
      return;
    if (isTaskItem(item)) {
      await operate(
        {
          action: "moveTaskDevelopment",
          taskId: item.id,
          developmentStage: next.processStage,
          developmentTriageStage: next.triageStage ?? "",
          version: item.version,
        },
        `Tarefa movida para ${target}.`,
      );
      return;
    }
    await save(
      item,
      stamp(next, `Movida para ${target} pelo kanban.`, user.displayName),
      `Demanda movida para ${target}.`,
    );
  };
  const open = (item: WorkItem) => {
    if (isTaskItem(item)) {
      // Na triagem, o coordenador faz a triagem aqui mesmo; nos demais casos abre a tarefa.
      if (
        canTriage &&
        readDevelopment(item.description)?.processStage === "Aguardando triagem"
      ) {
        setTriageTaskId(item.id);
        return;
      }
      window.location.href = `/?mod=tasks&task=${item.id}`;
      return;
    }
    setSelected(item);
  };
  const triageTask = taskModule?.tasks.find((task) => task.id === triageTaskId);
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
  const create = async (title: string, description: string) => {
    const detail = stamp(
      initialDevelopment(),
      "Tarefa incluída manualmente na triagem.",
      user.displayName,
    );
    const result = await operate(
      {
        action: "createWorkItem",
        module: "ti",
        recordType: "Tarefa de desenvolvimento",
        title,
        owner: "Triagem de Desenvolvimento",
        team: "TI",
        priority: "P3",
        amountCents: 0,
        description: JSON.stringify({
          ...detail,
          manualDescription: description,
        }),
      },
      "Tarefa adicionada à triagem de desenvolvimento.",
    );
    if (result) setCreating(false);
  };
  const saveRelease = async (
    title: string,
    plannedAt: string,
    notes: string,
    status: DevelopmentRelease["status"],
  ) => {
    const detail: DevelopmentRelease = {
      kind: "developmentRelease",
      plannedAt,
      notes,
      status,
      bugReports: [],
    };
    const current = editingRelease !== "new" ? editingRelease : null;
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

  return (
    <section className="development-module">
      <header className="development-heading module-page-header">
        <div className="module-page-title">
          <span className="module-page-title-icon">
            <Code2 size={21} />
          </span>
          <span className="module-page-copy">
            <span className="eyebrow">OPERAÇÃO · TI</span>
            <h1>Desenvolvimento</h1>
            <p>Triagem, execução, correções e versões em uma visão única.</p>
          </span>
        </div>
        <div className="module-page-actions">
          {canTriage && canEdit && (settings || canCreate) && (
            <button
              className="secondary-button"
              onClick={() => setConfiguring(true)}
            >
              Configurar etapas dos kanbans
            </button>
          )}
          {canTriage && canCreate && (
            <>
              <button
                className="primary-button"
                onClick={() => setCreating(true)}
              >
                <Plus size={17} /> Nova demanda
              </button>
            </>
          )}
        </div>
      </header>
      <nav className="development-tabs">
        {canTriage && (
          <button
            className={tab === "triage" ? "active" : ""}
            onClick={() => setTab("triage")}
          >
            <ClipboardList size={16} /> 1. Triagem{" "}
            <b>
              {
                records.filter(
                  (item) =>
                    (readDevelopment(item.description)?.processStage ?? "") ===
                    "Aguardando triagem",
                ).length
              }
            </b>
          </button>
        )}
        <button
          className={tab === "process" ? "active" : ""}
          onClick={() => setTab("process")}
        >
          <Code2 size={16} /> {canTriage ? "2. Processo" : "Dev board"}{" "}
          <b>
            {
              records.filter((item) => {
                const stage = readDevelopment(item.description)?.processStage;
                return (
                  stage && !["Aguardando triagem", "Finalizada"].includes(stage)
                );
              }).length
            }
          </b>
        </button>
        {canTriage && (
          <button
            className={tab === "version" ? "active" : ""}
            onClick={() => setTab("version")}
          >
            <Rocket size={16} /> 3. Versão <b>{releases.length}</b>
          </button>
        )}
        <span className="development-view-toggle">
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
        </span>
      </nav>
      <section className="development-process-filter panel reminder-filter-toolbar">
        <label className="development-search">
          <span>Buscar demanda</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Título, cliente, protocolo ou versão"
          />
        </label>
        {reminderFilter.control}
        {tab === "process" && (
          <label>
            Responsável pela demanda
            <SearchablePeopleSelect
              searchLabel="Responsável pela demanda"
              value={processOwner}
              onChange={(event) => setProcessOwner(event.target.value)}
            >
              <option value="all">Todos os responsáveis</option>
              {processOwners.map((owner) => (
                <option key={owner}>{owner}</option>
              ))}
            </SearchablePeopleSelect>
          </label>
        )}
        <span>
          {(tab === "process" ? processRecords : filteredRecords).length}{" "}
          demanda(s)
        </span>
        <button
          type="button"
          className="secondary-button operation-filter-clear"
          aria-label="Limpar todos os filtros"
          onClick={() => {
            setQuery("");
            setProcessOwner("all");
            reminderFilter.setMode("all");
          }}
        >
          Limpar
        </button>
      </section>
      {tab === "triage" && (
        <TriageView
          stages={triageStages}
          items={filteredRecords}
          view={view}
          canEdit={canEdit}
          canDelete={canDelete}
          onOpen={open}
          onDelete={remove}
          onMove={(item, stage) => void moveCard(item, stage, "triage")}
        />
      )}
      {tab === "process" && (
        <ProcessView
          columns={stages.map((name) => ({ name, tone: "blue" }))}
          items={processRecords}
          view={view}
          canEdit={canEdit}
          canDelete={canDelete}
          onOpen={open}
          onDelete={remove}
          onMove={(item, stage) => void moveCard(item, stage, "process")}
        />
      )}
      {tab === "version" && (
        <VersionView
          items={filteredRecords}
          releases={visibleReleases}
          canCreate={canCreate}
          canEdit={canEdit}
          canDelete={canDelete}
          onCreate={() => setEditingRelease("new")}
          onEdit={setEditingRelease}
          onDelete={remove}
          onOpen={open}
        />
      )}
      {triageTask && (
        <TaskTriageDrawer
          task={triageTask}
          firstStage={stages[0] ?? "Ajuste"}
          releases={releases}
          employees={employees}
          busy={busy}
          operate={operate}
          onClose={() => setTriageTaskId(null)}
        />
      )}
      {selected && selectedDetail && (
        <DevelopmentDrawerV2
          parentModule={taskModule}
          stages={stages}
          item={selected}
          detail={withLiveSource(selectedDetail, taskModule)}
          releases={releases}
          employees={employees}
          canEdit={canEdit}
          canDelete={canDelete}
          busy={busy}
          user={user}
          onClose={() => setSelected(null)}
          onDelete={() => void remove(selected)}
          onSave={save}
        />
      )}
      {selected &&
        selectedDetail?.processStage === "Aguardando triagem" &&
        canEdit && (
          <DevelopmentTriageCompletePortal
            busy={busy}
            onComplete={() =>
              void save(
                selected,
                stamp(
                  { ...selectedDetail, processStage: "Finalizada" },
                  "Tarefa concluída diretamente na triagem.",
                  user.displayName,
                ),
                "Tarefa concluída sem encaminhamento ao time de TI.",
              )
            }
          />
        )}
      {configuring && (
        <div className="modal-backdrop">
          <section className="modal">
            <header className="modal-head">
              <h2>Etapas dos kanbans</h2>
              <button
                className="icon-button"
                onClick={() => setConfiguring(false)}
              >
                <X />
              </button>
            </header>
            <form
              className="form-grid"
              onSubmit={async (event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                const split = (key: string) => [
                  ...new Set(
                    String(form.get(key) || "")
                      .split("\n")
                      .map((value) => value.trim())
                      .filter(Boolean),
                  ),
                ];
                const description = JSON.stringify({
                  kind: "developmentKanbanSettings",
                  triage: split("triage"),
                  process: split("process"),
                });
                const payload = settings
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
                    };
                if (await operate(payload, "Etapas atualizadas."))
                  setConfiguring(false);
              }}
            >
              <label className="wide">
                Triagem (uma etapa por linha)
                <textarea
                  name="triage"
                  rows={5}
                  defaultValue={triageStages
                    .filter((stage) => stage !== "Concluído")
                    .join("\n")}
                />
                <small>
                  Recebida e Sugestões aprovadas são etapas padrão. Etapas com
                  demandas são preservadas.
                </small>
              </label>
              <label className="wide">
                Processo (uma etapa por linha)
                <textarea
                  name="process"
                  required
                  rows={6}
                  defaultValue={stages.join("\n")}
                />
              </label>
              <button className="primary-button" disabled={busy}>
                Salvar etapas
              </button>
            </form>
          </section>
        </div>
      )}
      {creating && (
        <DevelopmentCreateModal
          busy={busy}
          onClose={() => setCreating(false)}
          onCreate={create}
        />
      )}
      {editingRelease && (
        <DevelopmentReleaseModal
          release={editingRelease === "new" ? undefined : editingRelease}
          busy={busy}
          onClose={() => setEditingRelease(null)}
          onCreate={saveRelease}
        />
      )}
    </section>
  );
}

function DevelopmentTriageCompletePortal({
  busy,
  onComplete,
}: {
  busy: boolean;
  onComplete: () => void;
}) {
  const [target, setTarget] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setTarget(
      document.querySelector<HTMLElement>(
        ".development-drawer .development-actions .drawer-actions",
      ),
    );
  }, []);
  return target
    ? createPortal(
        <button
          className="secondary-button development-complete-direct"
          disabled={busy}
          onClick={onComplete}
        >
          <CheckCircle2 size={15} /> Concluir
        </button>,
        target,
      )
    : null;
}

function DevelopmentCard({
  item,
  canEdit,
  canDelete,
  onOpen,
  onDelete,
  onDragStart,
}: {
  item: WorkItem;
  canEdit: boolean;
  canDelete: boolean;
  onOpen: () => void;
  onDelete: () => void;
  onDragStart?: (event: DragEvent<HTMLElement>) => void;
}) {
  const detail = readDevelopment(item.description)!;
  const deletable = canDelete && !isTaskItem(item);
  const daysInStage = Math.max(
    0,
    Math.floor((Date.now() - new Date(item.updated_at).getTime()) / 86_400_000),
  );
  return (
    <article
      data-reminder-entity-id={item.id}
      className="development-card-shell"
      draggable={canEdit}
      onDragStart={onDragStart}
    >
      {canEdit && (
        <span className="kanban-drag-hint" aria-hidden="true">
          ⋮⋮
        </span>
      )}
      <div
        className="development-card"
        role="button"
        tabIndex={0}
        onClick={onOpen}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") onOpen();
        }}
      >
        <span className="development-card-code">
          {detail.sourceProtocol || item.id.slice(0, 8)}
        </span>
        <strong>{item.title}</strong>
        <small>{item.customer_name || "Demanda interna"}</small>
        <footer>
          <span>{detail.processStage}</span>
          <em>{daysInStage} dia(s) na etapa</em>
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

function TriageView({
  stages,
  items,
  view,
  canEdit,
  canDelete,
  onOpen,
  onDelete,
  onMove,
}: {
  stages: string[];
  items: WorkItem[];
  view: "list" | "kanban";
  canEdit: boolean;
  canDelete: boolean;
  onOpen: (item: WorkItem) => void;
  onDelete: (item: WorkItem) => void;
  onMove: (item: WorkItem, stage: string) => void;
}) {
  const stageOf = (item: WorkItem) => {
    const detail = readDevelopment(item.description)!;
    return detail.processStage === "Finalizada"
      ? "Concluído"
      : detail.sourceDepartment === "Sugestões" &&
          detail.triageStage === "Recebida"
        ? "Sugestões aprovadas"
        : detail.triageStage;
  };
  const visible = items.filter((item) =>
    ["Aguardando triagem", "Finalizada"].includes(
      readDevelopment(item.description)!.processStage,
    ),
  );
  if (view === "kanban")
    return (
      <section className="development-board triage-board">
        {stages.map((stage) => (
          <DevelopmentColumn
            key={stage}
            title={stage}
            items={visible.filter((item) => stageOf(item) === stage)}
            canEdit={canEdit}
            canDelete={canDelete}
            onOpen={onOpen}
            onDelete={onDelete}
            onDropItem={(id, target) => {
              const item = items.find((item) => item.id === id);
              if (item) onMove(item, target);
            }}
          />
        ))}
      </section>
    );
  return (
    <section className="development-list">
      <div className="development-list-head">
        <span>Demanda</span>
        <span>Origem</span>
        <span>Etapa da triagem</span>
        <span>Responsável</span>
        <span>Ações</span>
      </div>
      {visible.length ? (
        <>
          <PaginatedItems label="registros">
            {visible.map((item) => (
              <DevelopmentListRow
                key={item.id}
                item={item}
                secondary={item.customer_name || "Interno"}
                stage={stageOf(item)}
                owner={item.owner}
                canEdit={canEdit}
                canDelete={canDelete}
                onOpen={() => onOpen(item)}
                onDelete={() => onDelete(item)}
              />
            ))}
          </PaginatedItems>
        </>
      ) : (
        <Empty />
      )}
    </section>
  );
}

function ProcessView({
  columns,
  items,
  view,
  canEdit,
  canDelete,
  onOpen,
  onDelete,
  onMove,
}: {
  columns: Array<{ name: string; tone: string }>;
  items: WorkItem[];
  view: "list" | "kanban";
  canEdit: boolean;
  canDelete: boolean;
  onOpen: (item: WorkItem) => void;
  onDelete: (item: WorkItem) => void;
  onMove: (item: WorkItem, stage: string) => void;
}) {
  if (view === "kanban") {
    const activeBoard = items.filter((item) => {
      const stage = readDevelopment(item.description)?.processStage;
      return stage && !["Aguardando triagem", "Finalizada"].includes(stage);
    });
    return (
      <section className="development-board process-board">
        {columns.map((column) => (
          <DevelopmentColumn
            key={column.name}
            title={column.name}
            tone={column.tone}
            items={activeBoard.filter(
              (item) =>
                readDevelopment(item.description)?.processStage === column.name,
            )}
            canEdit={canEdit}
            canDelete={canDelete}
            onOpen={onOpen}
            onDelete={onDelete}
            onDropItem={(id, stage) => {
              const item = items.find((entry) => entry.id === id);
              if (item) onMove(item, stage);
            }}
          />
        ))}
      </section>
    );
  }
  const active = items.filter((item) => {
    const stage = readDevelopment(item.description)?.processStage;
    return stage && !["Aguardando triagem", "Finalizada"].includes(stage);
  });
  if (view === "list")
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
          <>
            <PaginatedItems label="registros">
              {active.map((item) => (
                <DevelopmentListRow
                  key={item.id}
                  item={item}
                  secondary={item.customer_name || "Interno"}
                  stage={
                    readDevelopment(item.description)?.processStage || "Ajuste"
                  }
                  owner={displayDate(item.updated_at)}
                  canEdit={canEdit}
                  canDelete={canDelete}
                  onOpen={() => onOpen(item)}
                  onDelete={() => onDelete(item)}
                />
              ))}
            </PaginatedItems>
          </>
        )}
      </section>
    );
  return (
    <section className="development-board process-board">
      {columns.map((column) => (
        <DevelopmentColumn
          key={column.name}
          title={column.name}
          tone={column.tone}
          items={active.filter(
            (item) =>
              readDevelopment(item.description)?.processStage === column.name,
          )}
          canEdit={canEdit}
          canDelete={canDelete}
          onOpen={onOpen}
          onDelete={onDelete}
        />
      ))}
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

function DevelopmentColumn({
  title,
  items,
  tone,
  canEdit = false,
  canDelete = false,
  onOpen,
  onDelete = () => undefined,
  onDropItem,
}: {
  title: string;
  items: WorkItem[];
  tone?: string;
  canEdit?: boolean;
  canDelete?: boolean;
  onOpen: (item: WorkItem) => void;
  onDelete?: (item: WorkItem) => void;
  onDropItem?: (id: string, stage: string) => void;
}) {
  return (
    <section
      className={`development-column ${tone ?? ""}`}
      onDragOver={(event) => {
        if (canEdit && onDropItem) {
          event.preventDefault();
          event.currentTarget.classList.add("drag-over");
        }
      }}
      onDragLeave={(event) => event.currentTarget.classList.remove("drag-over")}
      onDrop={(event) => {
        event.preventDefault();
        event.currentTarget.classList.remove("drag-over");
        const id = readKanbanDrop(event, "workItemId");
        if (id) onDropItem?.(id, title);
      }}
    >
      <header>
        <span>{title}</span>
        <b>{items.length}</b>
      </header>
      <div>
        {items.length ? (
          <>
            <PaginatedItems mode="kanban" label="cards">
              {items.map((item) => (
                <DevelopmentCard
                  item={item}
                  canEdit={canEdit}
                  canDelete={canDelete}
                  onOpen={() => onOpen(item)}
                  onDelete={() => void onDelete(item)}
                  onDragStart={(event) => {
                    event.dataTransfer.effectAllowed = "move";
                    beginKanbanDrag(event, "workItemId", item.id);
                  }}
                  key={item.id}
                />
              ))}
            </PaginatedItems>
          </>
        ) : (
          <p>Arraste um card para esta etapa.</p>
        )}
      </div>
    </section>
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
                        "Tarefa movida para desenvolvimento.",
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
                        "Tarefa movida para correção.",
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
            <CommentHistory>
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

function DevelopmentCreateModal({
  busy,
  onClose,
  onCreate,
}: {
  busy: boolean;
  onClose: () => void;
  onCreate: (title: string, description: string) => Promise<void>;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
    >
      <section
        className="modal development-create-modal"
        role="dialog"
        aria-modal="true"
      >
        <header className="modal-head">
          <div>
            <span className="eyebrow">NOVA DEMANDA</span>
            <h2>Adicionar à triagem</h2>
            <p>A tarefa será incluída na primeira etapa da triagem.</p>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            aria-label="Fechar"
          >
            <X size={19} />
          </button>
        </header>
        <form
          className="form-grid"
          onSubmit={(event) => {
            event.preventDefault();
            void onCreate(title, description);
          }}
        >
          <label className="wide">
            Título *
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              required
              autoFocus
              placeholder="Resumo da demanda"
            />
          </label>
          <label className="wide">
            Descrição
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={5}
              placeholder="Contexto, impacto e evidências."
            />
          </label>
          <div className="form-actions wide">
            <button
              type="button"
              className="secondary-button"
              onClick={onClose}
            >
              Cancelar
            </button>
            <button className="primary-button" disabled={busy || !title.trim()}>
              <Plus size={16} /> Adicionar à triagem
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
}: {
  release?: WorkItem;
  busy: boolean;
  onClose: () => void;
  onCreate: (
    title: string,
    plannedAt: string,
    notes: string,
    status: DevelopmentRelease["status"],
  ) => Promise<void>;
}) {
  const initial = release ? readRelease(release.description) : null;
  const [title, setTitle] = useState(release?.title ?? "");
  const [plannedAt, setPlannedAt] = useState(
    initial?.plannedAt?.slice(0, 10) ?? "",
  );
  const [notes, setNotes] = useState(initial?.notes ?? "");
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
            void onCreate(title, plannedAt, notes, status);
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
              onChange={(event) =>
                setStatus(event.target.value as DevelopmentRelease["status"])
              }
            >
              <option>Planejada</option>
              <option>Em validação</option>
              <option>Liberada</option>
              <option>Em produção</option>
              <option>Suspensa</option>
            </select>
          </label>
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
}) {
  const [executor, setExecutor] = useState(detail.executor ?? "");
  const [kind, setKind] = useState<"Bug" | "Novo desenvolvimento">(
    detail.developmentType ?? "Bug",
  );
  const [version, setVersion] = useState(detail.versionName ?? "");
  const [doc, setDoc] = useState(detail.documentationUrl ?? "");
  const [points, setPoints] = useState(detail.releaseNotes ?? "");
  const [comment, setComment] = useState("");
  const [evidenceText, setEvidenceText] = useState("");
  const [showVersionPicker, setShowVersionPicker] = useState(false);
  const editSectionRef = useRef<HTMLElement | null>(null);
  const save = (next: DevelopmentData, message: string) =>
    void onSave(item, stamp(next, message, user.displayName), message);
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
      <aside className="drawer development-drawer">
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
            <button className="icon-button" onClick={onClose}>
              <X size={20} />
            </button>
          </div>
        </header>
        <div className="development-drawer-content">
          <section className="development-info-grid">
            <div>
              <span>Tipo</span>
              <strong>{detail.developmentType ?? "A definir"}</strong>
            </div>
            <div>
              <span>Responsável TI</span>
              <strong>{detail.executor ?? "A definir"}</strong>
            </div>
            <div>
              <span>Cliente</span>
              <strong>{item.customer_name || "Interno"}</strong>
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
                      `Tarefa movida para ${event.target.value}.`,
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
          </section>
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
          {canEdit && detail.processStage === "Aguardando triagem" && (
            <section ref={editSectionRef} className="development-actions">
              <h3>Triagem e encaminhamento</h3>
              <div className="lead-control-grid">
                <label>
                  Tipo
                  <select
                    value={kind}
                    onChange={(event) =>
                      setKind(
                        event.target.value as "Bug" | "Novo desenvolvimento",
                      )
                    }
                  >
                    <option>Bug</option>
                    <option>Novo desenvolvimento</option>
                  </select>
                </label>
                <label>
                  Responsável do TI
                  <SearchablePeopleSelect
                    searchLabel="Responsável do TI"
                    value={executor}
                    onChange={(event) => setExecutor(event.target.value)}
                  >
                    <option value="">Selecionar colaborador</option>
                    {employees.map((employee) => (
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
                        developmentType: kind,
                        executor,
                      },
                      `Encaminhada para ${kind.toLocaleLowerCase("pt-BR")}.`,
                    )
                  }
                >
                  <Send size={15} /> Enviar para ajuste
                </button>
              </div>
            </section>
          )}
          {canEdit && detail.processStage !== "Aguardando triagem" && (
            <section ref={editSectionRef} className="development-actions">
              <h3>Publicação</h3>
              <div className="lead-control-grid">
                <label>
                  Versão vinculada
                  <input
                    readOnly
                    value={version || "Nenhuma versão selecionada"}
                  />
                </label>
                <label>
                  Documentação
                  <input
                    value={doc}
                    onChange={(event) => setDoc(event.target.value)}
                    placeholder="https://..."
                  />
                </label>
                <label className="wide">
                  Pontos da versão
                  <textarea
                    value={points}
                    onChange={(event) => setPoints(event.target.value)}
                    rows={3}
                    placeholder="Liste os pontos que serão liberados."
                  />
                </label>
              </div>
              <div className="drawer-actions">
                <button
                  className="secondary-button"
                  disabled={busy || releases.length === 0}
                  onClick={() => setShowVersionPicker(true)}
                >
                  <Tag size={15} /> Subir versão
                </button>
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
              </div>
              {releases.length === 0 && (
                <small>
                  Cadastre uma versão na etapa Versão antes de publicar.
                </small>
              )}
              {detail.versionName && (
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
              )}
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
          <section className="development-history">
            <header>
              <span className="eyebrow">COMENTÁRIOS E HISTÓRICO</span>
              <h3>Participantes da demanda</h3>
            </header>
            <div
              data-comment-composer="true"
              className="enterprise-comment-form"
            >
              <CommentInput
                disabled={!canEdit || busy}
                data-comment-input="true"
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                placeholder="Comentário, resposta ou relato de bug..."
                rows={3}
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
                  );
                  setComment("");
                }}
              >
                <MessageSquareText size={15} /> Comentar
              </button>
            </div>
            <CommentHistory>
              {(detail.comments ?? [])
                .slice()
                .reverse()
                .map((entry, index) => (
                  <article key={`${entry.at}-${index}`}>
                    <i />
                    <div>
                      <b>{entry.author}</b>
                      <small>{displayDate(entry.at)}</small>
                      <p>
                        <CommentContent text={entry.text} />
                      </p>
                    </div>
                  </article>
                ))}
            </CommentHistory>
            <CommentHistory>
              {detail.history
                .slice()
                .reverse()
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
            </CommentHistory>
          </section>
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
      {showVersionPicker && (
        <DevelopmentVersionPicker
          releases={releases}
          selected={version}
          busy={busy}
          onClose={() => setShowVersionPicker(false)}
          onPublish={(selectedVersion) => {
            setVersion(selectedVersion);
            save(
              {
                ...detail,
                processStage: "Em validação",
                versionName: selectedVersion,
                documentationUrl: doc,
                releaseNotes: points,
                versionState: "Em validação",
              },
              `Versão ${selectedVersion} enviada para teste.`,
            );
            setShowVersionPicker(false);
          }}
        />
      )}
    </div>
  );
}

// Triagem de uma tarefa que chegou ao Desenvolvimento: o coordenador lê a demanda, define
// tipo, responsável do TI e versão, e envia para a primeira coluna do processo.
function TaskTriageDrawer({
  task,
  firstStage,
  releases,
  employees,
  busy,
  operate,
  onClose,
}: {
  task: TaskModuleData["tasks"][number];
  firstStage: string;
  releases: WorkItem[];
  employees: Props["employees"];
  busy: boolean;
  operate: Props["operate"];
  onClose: () => void;
}) {
  const [kind, setKind] = useState<"Bug" | "Novo desenvolvimento">("Bug");
  const [assigneeId, setAssigneeId] = useState("");
  const [versionId, setVersionId] = useState(task.developmentVersionId ?? "");
  const comments = task.comments ?? [];
  const sendToProcess = async () => {
    const result = await operate(
      {
        action: "triageTaskDevelopment",
        taskId: task.id,
        assigneeUserId: assigneeId,
        developmentType: kind,
        developmentStage: firstStage,
        developmentVersionId: versionId || null,
        version: task.version,
      },
      `Triagem concluída. Tarefa enviada para ${firstStage}.`,
    );
    if (result) onClose();
  };
  return (
    <div
      className="drawer-backdrop"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
    >
      <aside className="drawer development-drawer">
        <header className="drawer-head simple">
          <div>
            <span className="eyebrow">TI · Triagem</span>
            <h2>{task.title}</h2>
            <p>
              Tarefa {task.protocol} · enviada por {task.creatorName}
            </p>
          </div>
          <div className="development-drawer-head-actions">
            <button className="icon-button" onClick={onClose}>
              <X size={20} />
            </button>
          </div>
        </header>
        <div className="development-drawer-content">
          <section className="development-info-grid">
            <div>
              <span>Cliente</span>
              <strong>{task.customerName || "Interno"}</strong>
            </div>
            <div>
              <span>Prioridade</span>
              <strong>{task.priorityName}</strong>
            </div>
            <div>
              <span>Tipo da tarefa</span>
              <strong>{task.typeName}</strong>
            </div>
            <div>
              <span>Etapa da triagem</span>
              <strong>{task.developmentTriageStage || "Recebida"}</strong>
            </div>
          </section>
          <section className="development-description">
            <span>DESCRIÇÃO DA TAREFA</span>
            <p>{task.description || "Sem descrição."}</p>
            {task.attachments?.length ? (
              <div className="comment-attachments">
                {task.attachments.map((file) => (
                  <FilePreview
                    key={file.id}
                    url={file.url}
                    name={file.fileName || "Anexo"}
                  />
                ))}
              </div>
            ) : (
              <small>Sem anexos.</small>
            )}
            {comments.length > 0 && (
              <div className="development-triage-comments">
                <span>COMENTÁRIOS</span>
                {comments.map((comment) => (
                  <p key={comment.id}>
                    <b>{comment.authorName}:</b> {comment.body}
                  </p>
                ))}
              </div>
            )}
            <button
              className="secondary-button"
              type="button"
              onClick={() => {
                window.location.href = `/?mod=tasks&task=${task.id}`;
              }}
            >
              <ClipboardList size={15} /> Abrir tarefa completa
            </button>
          </section>
          <section className="development-actions">
            <h3>Triagem e encaminhamento</h3>
            <div className="lead-control-grid">
              <label>
                Tipo
                <select
                  value={kind}
                  onChange={(event) =>
                    setKind(
                      event.target.value as "Bug" | "Novo desenvolvimento",
                    )
                  }
                >
                  <option>Bug</option>
                  <option>Novo desenvolvimento</option>
                </select>
              </label>
              <label>
                Responsável do TI
                <SearchablePeopleSelect
                  searchLabel="Responsável do TI"
                  value={assigneeId}
                  onChange={(event) => setAssigneeId(event.target.value)}
                >
                  <option value="">Selecionar colaborador</option>
                  {employees.map((employee) => (
                    <option value={employee.id} key={employee.id}>
                      {employee.displayName}
                    </option>
                  ))}
                </SearchablePeopleSelect>
              </label>
              <label>
                Versão
                <select
                  value={versionId}
                  onChange={(event) => setVersionId(event.target.value)}
                >
                  <option value="">Sem versão</option>
                  {releases.map((release) => (
                    <option value={release.id} key={release.id}>
                      {release.title}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="drawer-actions">
              <button
                className="primary-button"
                disabled={busy || !assigneeId}
                onClick={() => void sendToProcess()}
              >
                <Send size={15} /> Enviar para o processo
              </button>
            </div>
          </section>
        </div>
      </aside>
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

function DevelopmentVersionPicker({
  releases,
  selected,
  busy,
  onClose,
  onPublish,
}: {
  releases: WorkItem[];
  selected: string;
  busy: boolean;
  onClose: () => void;
  onPublish: (version: string) => void;
}) {
  const [value, setValue] = useState(selected);
  return (
    <div
      className="modal-backdrop nested-modal development-version-picker"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
    >
      <section className="modal development-release-modal">
        <div className="modal-head">
          <div>
            <span className="eyebrow">PUBLICAÇÃO</span>
            <h2>Selecionar versão</h2>
            <p>
              Escolha em qual versão cadastrada esta entrega será
              disponibilizada para testes.
            </p>
          </div>
          <button type="button" className="icon-button" onClick={onClose}>
            <X size={19} />
          </button>
        </div>
        <div className="form-grid">
          <label className="wide">
            Versão cadastrada *
            <select
              value={value}
              onChange={(event) => setValue(event.target.value)}
              autoFocus
            >
              <option value="">Selecionar versão...</option>
              {releases
                .filter((release) =>
                  ["Planejada", "Em validação"].includes(
                    readRelease(release.description)?.status || "Planejada",
                  ),
                )
                .map((release) => (
                  <option value={release.title} key={release.id}>
                    {release.title}
                  </option>
                ))}
            </select>
          </label>
          <div className="form-actions wide">
            <button type="button" onClick={onClose}>
              Cancelar
            </button>
            <button
              type="button"
              className="primary-button"
              disabled={busy || !value}
              onClick={() => onPublish(value)}
            >
              <Tag size={15} /> Confirmar e subir versão
            </button>
          </div>
        </div>
      </section>
    </div>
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
