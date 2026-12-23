"use client";
import { cardMovedMessage } from "@/lib/task-quick-notice";
import DateRangeFilter from "@/app/DateRangeFilter";
import PaginatedItems from "@/app/PaginatedItems";
import ReminderAction, { openAgendaComposer } from "@/app/ReminderAction";
import RecordOptionsMenu, { RecordCopyLink } from "@/app/RecordOptionsMenu";

import CustomerSelect from "@/app/CustomerSelect";

import { validateSuggestionFiles } from "@/lib/suggestion-upload";
import FilePreview from "@/app/FilePreview";
import CommentHistory from "@/app/CommentHistory";
import CommentInput, { CommentContent } from "@/app/CommentInput";

import { beginKanbanDrag, readKanbanDrop } from "@/lib/kanban-drag";

import { useReminderFilter } from "@/app/ReminderFilters";

import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Check,
  CheckCircle2,
  CircleDot,
  Columns3,
  CalendarDays,
  Layers,
  UsersRound,
  Send,
  Copy,
  Flag,
  Hash,
  List,
  FileText,
  MessageSquareText,
  Paperclip,
  Pencil,
  Plus,
  Settings2,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import {
  FormEvent,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import MediaUploadField from "@/app/MediaUploadField";

export type SuggestionPriority = {
  id: string;
  name: string;
  description: string;
  color: string;
  displayOrder: number;
  active: boolean;
};
export type SuggestionStatus = {
  id: string;
  name: string;
  description: string;
  kanbanColumn: string;
  color: string;
  displayOrder: number;
  isInitial: boolean;
  active: boolean;
};
export type SuggestionComment = {
  id: string;
  suggestionId: string;
  authorUserId: string;
  authorName: string;
  authorPhotoDataUrl: string;
  authorIsCoordinator: boolean;
  body: string;
  createdAt: string;
};
export type SuggestionAttachment = {
  id: string;
  fileName: string;
  url: string;
  contentType: string;
  sizeBytes: number;
  createdAt: string;
};
export type Suggestion = {
  id: string;
  number: number;
  protocol: string;
  name: string;
  description: string;
  customerId: string | null;
  customerName: string;
  responsibleUserId: string;
  responsibleName: string;
  responsibleEmail: string;
  responsiblePhotoDataUrl: string;
  responsibleIsCoordinator: boolean;
  priorityId: string;
  priorityName: string;
  priorityColor: string;
  statusId: string;
  statusName: string;
  statusColor: string;
  kanbanColumn: string;
  strategicClient: boolean;
  cancellationRisk: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  version: number;
  comments: SuggestionComment[];
  attachments: SuggestionAttachment[];
};
export type SuggestionModuleData = {
  priorities: SuggestionPriority[];
  statuses: SuggestionStatus[];
  suggestions: Suggestion[];
  currentUser: {
    id: string;
    name: string;
    email: string;
    photoDataUrl: string;
    isCoordinator: boolean;
  };
  canManageCatalogs: boolean;
};
type Customer = { id: string; trade_name: string; legal_name: string };
type OperationResult = { id?: string; createdProtocol?: string } | false;
type Operate = (
  payload: Record<string, unknown>,
  success: string,
) => Promise<OperationResult>;
const isSuggestionStatus = (
  item: SuggestionPriority | SuggestionStatus,
): item is SuggestionStatus => "kanbanColumn" in item;

const dateTime = (value: string) =>
  new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));

function Avatar({
  name,
  photo,
  small = false,
  coordinator = false,
}: {
  name: string;
  photo?: string;
  small?: boolean;
  coordinator?: boolean;
}) {
  return (
    <span className={`suggestion-avatar-wrap ${small ? "small" : ""}`}>
      {photo ? (
        <img
          className={`suggestion-avatar ${small ? "small" : ""}`}
          src={photo}
          alt=""
        />
      ) : (
        <span className={`suggestion-avatar fallback ${small ? "small" : ""}`}>
          {name
            .split(" ")
            .map((part) => part[0])
            .slice(0, 2)
            .join("")}
        </span>
      )}
      {coordinator && (
        <i className="coordinator-mark" title="Coordenador">
          <BadgeCheck size={11} />
        </i>
      )}
    </span>
  );
}

function FlagBadges({
  suggestion,
  compact = false,
}: {
  suggestion: Suggestion;
  compact?: boolean;
}) {
  if (!suggestion.strategicClient && !suggestion.cancellationRisk)
    return compact ? null : (
      <span className="suggestion-muted">Sem sinalizadores</span>
    );
  return (
    <span className="suggestion-flags">
      {suggestion.strategicClient && (
        <span className="suggestion-flag strategic" title="Cliente estratégico">
          <Sparkles size={12} />
          {!compact && "Cliente estratégico"}
        </span>
      )}
      {suggestion.cancellationRisk && (
        <span className="suggestion-flag risk" title="Risco de cancelamento">
          <ShieldAlert size={12} />
          {!compact && "Risco de cancelamento"}
        </span>
      )}
    </span>
  );
}

export default function SuggestionsModule({
  period,
  onPeriodChange,
  onClearPeriod,
  module,
  customers,
  canCreate,
  canEdit: canEditPermission,
  canDelete: canDeletePermission,
  busy,
  operate,
  uploadAttachments,
  onOpenSettings,
}: {
  period: string;
  onPeriodChange: (value: string) => void;
  onClearPeriod: () => void;
  module: SuggestionModuleData;
  customers: Customer[];
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  busy: boolean;
  operate: Operate;
  uploadAttachments: (
    suggestionId: string,
    files: File[],
    onUploaded?: (files: File[]) => void,
  ) => Promise<boolean>;
  onOpenSettings?: () => void;
}) {
  const canEdit = canEditPermission && module.currentUser.isCoordinator;
  const canDelete = canDeletePermission && module.currentUser.isCoordinator;
  const reminderFilter = useReminderFilter("suggestions");
  const [view, setView] = useState<"list" | "kanban">("kanban");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Suggestion | null>(null);
  const [createdProtocol, setCreatedProtocol] = useState("");
  const [savedDraft, setSavedDraft] = useState<{
    id: string;
    createdProtocol?: string;
  } | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(() =>
    typeof window === "undefined"
      ? null
      : new URLSearchParams(window.location.search).get("card"),
  );
  const selected =
    module.suggestions.find((entry) => entry.id === selectedId) ?? null;
  const activeStatuses = module.statuses
    .filter((entry) => entry.active)
    .sort((a, b) => a.displayOrder - b.displayOrder);
  const activePriorities = module.priorities
    .filter((entry) => entry.active)
    .sort((a, b) => a.displayOrder - b.displayOrder);
  const effectiveStatusFilter = activeStatuses.some(
    (entry) => entry.id === statusFilter,
  )
    ? statusFilter
    : "";
  const effectivePriorityFilter = activePriorities.some(
    (entry) => entry.id === priorityFilter,
  )
    ? priorityFilter
    : "";
  const filtered = useMemo(() => {
    const normalized = search.trim().toLocaleLowerCase("pt-BR");
    return module.suggestions.filter((entry) => {
      const matchesText =
        !normalized ||
        `${entry.protocol} ${entry.name} ${entry.description} ${entry.customerName} ${entry.responsibleName}`
          .toLocaleLowerCase("pt-BR")
          .includes(normalized);
      return (
        reminderFilter.matches({ entityId: entry.id, title: entry.name }) &&
        matchesText &&
        (!effectiveStatusFilter || entry.statusId === effectiveStatusFilter) &&
        (!effectivePriorityFilter ||
          entry.priorityId === effectivePriorityFilter)
      );
    });
  }, [
    module.suggestions,
    search,
    effectiveStatusFilter,
    effectivePriorityFilter,
    reminderFilter.matches,
  ]);

  const changeStatus = async (suggestion: Suggestion, statusId: string) => {
    if (!canEdit || suggestion.statusId === statusId) return;
    await operate(
      {
        action: "changeSuggestionStatus",
        id: suggestion.id,
        statusId,
        version: suggestion.version,
      },
      cardMovedMessage(
        suggestion.name,
        module.statuses.find((entry) => entry.id === statusId)?.name ??
          "outra etapa",
      ),
    );
  };
  const sendToDevelopment = async (suggestion: Suggestion) => {
    const copy = await operate(
      {
        action: "createWorkItem",
        module: "ti",
        recordType: "Tarefa de desenvolvimento",
        title: suggestion.name,
        customerName: suggestion.customerName,
        owner: suggestion.responsibleName,
        team: "Desenvolvimento",
        priority: "P3",
        amountCents: 0,
        description: JSON.stringify({
          kind: "developmentTask",
          sourceTaskId: suggestion.id,
          sourceProtocol: suggestion.protocol,
          sourceDepartment: "Sugestões",
          triageStage: "Sugestões aprovadas",
          processStage: "Aguardando triagem",
          sourceSnapshot: {
            description: suggestion.description,
            type: "Sugestão aprovada",
            priority: suggestion.priorityName,
            responsible: suggestion.responsibleName,
            comments: suggestion.comments.map((comment) => ({
              authorName: comment.authorName,
              body: comment.body,
              createdAt: comment.createdAt,
            })),
          },
          comments: suggestion.comments.map((comment) => ({
            text: comment.body,
            author: comment.authorName,
            at: comment.createdAt,
          })),
          history: [
            {
              text: `Sugestão ${suggestion.protocol} recebida para triagem.`,
              at: new Date().toISOString(),
              by: suggestion.responsibleName,
            },
          ],
        }),
        originType: "suggestion",
        originId: suggestion.id,
      },
      "Sugestão enviada para a triagem de Desenvolvimento.",
    );
    if (!copy) return false;
    const concluded = activeStatuses.find((entry) =>
      /conclu|finaliz|resolvid/i.test(`${entry.name} ${entry.kanbanColumn}`),
    );
    if (concluded) await changeStatus(suggestion, concluded.id);
    return copy;
  };

  const configured = activeStatuses.length > 0 && activePriorities.length > 0;
  return (
    <section className="suggestions-page">
      <div className="operation-board-panel">
        <header className="suggestions-header module-page-header">
          <div className="module-page-title">
            <span className="module-page-title-icon">
              <Sparkles size={21} />
            </span>
            <span className="module-page-copy">
              <span className="eyebrow">MÓDULO DE MELHORIAS</span>
              <h1>Sugestões</h1>
              <p>
                Registre ideias, acompanhe decisões e visualize a evolução de
                cada sugestão.
              </p>
            </span>
          </div>
          <div className="commercial-header-actions module-page-actions">
            {onOpenSettings && (
              <button
                className="icon-button commercial-settings-button"
                onClick={onOpenSettings}
                aria-label="Configurar Sugestões"
                title="Configurar Sugestões"
              >
                <Settings2 size={18} />
              </button>
            )}
            {canCreate && (
              <button
                className="primary-button"
                disabled={!configured}
                onClick={() => {
                  setSavedDraft(null);
                  setCreating(true);
                }}
              >
                <Plus size={17} /> Nova sugestão
              </button>
            )}
          </div>
        </header>

        <div className="operation-filter-panel standard-filter-row">
          <label>
            <span>Pesquisar</span>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Pesquisar por protocolo, nome, cliente ou descrição..."
            />
          </label>
          {reminderFilter.control}
          <label>
            <span>Status</span>
            <select
              value={effectiveStatusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="">Todos os status</option>
              {activeStatuses.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Prioridade</span>
            <select
              value={effectivePriorityFilter}
              onChange={(event) => setPriorityFilter(event.target.value)}
            >
              <option value="">Todas as prioridades</option>
              {activePriorities.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="operation-filter-bottom standard-filter-period suggestion-filter-footer">
          <DateRangeFilter
            value={period}
            onChange={onPeriodChange}
            label="Datas"
            showClear={false}
          />
          <button
            type="button"
            className="secondary-button operation-filter-clear"
            aria-label="Limpar todos os filtros"
            onClick={() => {
              onClearPeriod();
              setSearch("");
              setStatusFilter("");
              setPriorityFilter("");
              reminderFilter.setMode("all");
            }}
          >
            Limpar
          </button>
          <div className="suggestion-filter-summary">
            <span className="suggestion-result-count">
              {filtered.length} resultado{filtered.length === 1 ? "" : "s"}
            </span>
            <div
              className="commercial-view-switch segmented"
              role="group"
              aria-label="Visualização das sugestões"
            >
              <button
                className={view === "list" ? "active" : ""}
                aria-pressed={view === "list"}
                onClick={() => setView("list")}
              >
                <List size={16} /> Lista
              </button>
              <button
                className={view === "kanban" ? "active" : ""}
                aria-pressed={view === "kanban"}
                onClick={() => setView("kanban")}
              >
                <Columns3 size={16} /> Kanban
              </button>
            </div>
          </div>
        </div>
      </div>
      {!configured && (
        <div className="suggestion-setup-warning">
          <Settings2 size={20} />
          <span>
            <strong>Cadastros necessários</strong>
            <small>
              Configure ao menos uma prioridade e um status ativo em Cadastros ›
              Sugestões.
            </small>
          </span>
        </div>
      )}

      {view === "list" ? (
        <SuggestionList
          suggestions={filtered}
          canEdit={canEdit}
          canDelete={canDelete}
          canDeleteOthers={module.currentUser.isCoordinator}
          currentUserEmail={module.currentUser.email}
          onOpen={setSelectedId}
          onEdit={setEditing}
          onDelete={async (entry) => {
            const result = await operate(
              { action: "deleteSuggestion", id: entry.id },
              "Sugestão excluída com sucesso.",
            );
            if (result && selectedId === entry.id) setSelectedId(null);
          }}
        />
      ) : (
        <SuggestionKanban
          suggestions={filtered}
          statuses={activeStatuses}
          canEdit={canEdit}
          canDelete={canDelete}
          canDeleteOthers={module.currentUser.isCoordinator}
          currentUserEmail={module.currentUser.email}
          onOpen={setSelectedId}
          onEdit={setEditing}
          onDelete={async (entry) => {
            const result = await operate(
              { action: "deleteSuggestion", id: entry.id },
              "Sugestão excluída com sucesso.",
            );
            if (result && selectedId === entry.id) setSelectedId(null);
          }}
          onChangeStatus={changeStatus}
        />
      )}

      {creating && (
        <NewSuggestionModal
          module={module}
          customers={customers}
          busy={busy}
          savedProtocol={
            savedDraft?.createdProtocol || (savedDraft ? "Salva" : "")
          }
          onClose={() => {
            setCreating(false);
            if (savedDraft) setSelectedId(savedDraft.id);
          }}
          onSave={async (payload, files, onUploaded) => {
            const result =
              savedDraft ||
              (await operate(
                { action: "createSuggestion", ...payload },
                "Sugestão cadastrada com sucesso.",
              ));
            if (result && result.id) {
              setSavedDraft({
                id: result.id,
                createdProtocol: result.createdProtocol,
              });
              if (
                files.length &&
                !(await uploadAttachments(result.id, files, onUploaded))
              )
                return;
              setCreating(false);
              setSavedDraft(null);
              setCreatedProtocol(result.createdProtocol ?? "");
            }
          }}
        />
      )}
      {editing && canEdit && (
        <NewSuggestionModal
          module={module}
          customers={customers}
          busy={busy}
          initial={editing}
          onClose={() => setEditing(null)}
          onSave={async (payload, files, onUploaded) => {
            const result = await operate(
              {
                action: "updateSuggestion",
                requireConfirmation: true,
                id: editing.id,
                version: editing.version,
                ...payload,
              },
              "Sugestão atualizada com sucesso.",
            );
            if (result) {
              if (
                files.length &&
                !(await uploadAttachments(editing.id, files, onUploaded))
              )
                return;
              setEditing(null);
            }
          }}
        />
      )}
      {createdProtocol && (
        <SuggestionCreatedModal
          protocol={createdProtocol}
          onClose={() => setCreatedProtocol("")}
        />
      )}
      {selected && (
        <SuggestionDetailsModal
          onEdit={() => {
            setEditing(selected);
            setSelectedId(null);
          }}
          onRemoveAttachment={async (id) => {
            await operate(
              { action: "deleteSuggestionAttachment", id },
              "Anexo removido da sugestão.",
            );
          }}
          suggestion={selected}
          statuses={activeStatuses}
          priorities={activePriorities}
          currentUserId={module.currentUser.id}
          canEdit={canEdit}
          canDelete={canDelete}
          busy={busy}
          onClose={() => setSelectedId(null)}
          onDelete={async () => {
            const result = await operate(
              { action: "deleteSuggestion", id: selected.id },
              "Sugestão excluída com sucesso.",
            );
            if (result) setSelectedId(null);
          }}
          onStatus={(statusId) => changeStatus(selected, statusId)}
          onPriority={async (priorityId) => {
            if (!canEdit || priorityId === selected.priorityId) return;
            await operate(
              {
                action: "changeSuggestionPriority",
                id: selected.id,
                priorityId,
                version: selected.version,
              },
              "Prioridade atualizada.",
            );
          }}
          onSendToDevelopment={() => sendToDevelopment(selected)}
          onComment={async (body) => {
            return Boolean(
              await operate(
                { action: "addSuggestionComment", id: selected.id, body },
                "",
              ),
            );
          }}
          onUpdateComment={async (id, body) =>
            Boolean(
              await operate(
                { action: "updateSuggestionComment", id, body },
                "Comentário atualizado com sucesso.",
              ),
            )
          }
        />
      )}
    </section>
  );
}

function SuggestionCreatedModal({
  protocol,
  onClose,
}: {
  protocol: string;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(protocol);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };
  return (
    <div className="modal-backdrop">
      <div
        className="modal suggestion-created-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Sugestão criada com sucesso"
      >
        <div className="suggestion-created-icon">
          <CheckCircle2 size={34} />
        </div>
        <span className="eyebrow">CADASTRO CONCLUÍDO</span>
        <h2>Sugestão criada com sucesso</h2>
        <p>
          Use o protocolo abaixo para localizar e acompanhar esta solicitação.
        </p>
        <button
          type="button"
          className="suggestion-protocol-copy"
          onClick={() => void copy()}
        >
          <span>
            <small>Protocolo</small>
            <strong>{protocol}</strong>
          </span>
          {copied ? <Check size={18} /> : <Copy size={18} />}
        </button>
        <div className="modal-actions">
          <button type="button" className="primary-button" onClick={onClose}>
            Concluído
          </button>
        </div>
      </div>
    </div>
  );
}

function SuggestionList({
  suggestions,
  canEdit,
  canDelete,
  canDeleteOthers,
  currentUserEmail,
  onOpen,
  onEdit,
  onDelete,
}: {
  suggestions: Suggestion[];
  canEdit: boolean;
  canDelete: boolean;
  canDeleteOthers: boolean;
  currentUserEmail: string;
  onOpen: (id: string) => void;
  onEdit: (suggestion: Suggestion) => void;
  onDelete: (suggestion: Suggestion) => void;
}) {
  if (!suggestions.length)
    return (
      <div className="suggestion-empty panel">
        <Sparkles size={27} />
        <strong>Nenhuma sugestão encontrada</strong>
        <p>
          Quando uma sugestão for cadastrada, ela aparecerá aqui e no Kanban.
        </p>
      </div>
    );
  return (
    <div className="suggestion-table-wrap panel">
      <table className="suggestion-table">
        <thead>
          <tr>
            <th>Protocolo</th>
            <th>Sugestão</th>
            <th>Sinalizadores</th>
            <th>Prioridade</th>
            <th>Status</th>
            <th>Responsável</th>
            <th>Atualização</th>
            <th>Ações</th>
          </tr>
        </thead>
        <tbody>
          <PaginatedItems label="registros" table>
            {suggestions.map((entry) => (
              <tr
                data-reminder-entity-id={entry.id}
                key={entry.id}
                tabIndex={0}
                onClick={() => onOpen(entry.id)}
                onKeyDown={(event) => event.key === "Enter" && onOpen(entry.id)}
              >
                <td>
                  <strong className="suggestion-protocol">
                    <Hash size={13} />
                    {entry.protocol}
                  </strong>
                </td>
                <td>
                  <span className="suggestion-title-cell">
                    <strong>{entry.name}</strong>
                    <small>{entry.customerName}</small>
                  </span>
                </td>
                <td>
                  <FlagBadges suggestion={entry} compact />
                </td>
                <td>
                  <span
                    className="suggestion-color-badge"
                    style={
                      { "--badge-color": entry.priorityColor } as CSSProperties
                    }
                  >
                    {entry.priorityName}
                  </span>
                </td>
                <td>
                  <span
                    className="suggestion-color-badge"
                    style={
                      { "--badge-color": entry.statusColor } as CSSProperties
                    }
                  >
                    {entry.statusName}
                  </span>
                </td>
                <td>
                  <span className="suggestion-owner">
                    <Avatar
                      name={entry.responsibleName}
                      photo={entry.responsiblePhotoDataUrl}
                      small
                    />
                    <span>{entry.responsibleName}</span>
                  </span>
                </td>
                <td>
                  <time>{dateTime(entry.updatedAt)}</time>
                </td>
                <td>
                  {canEdit && (
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={`Editar ${entry.name}`}
                      onClick={(event) => {
                        event.stopPropagation();
                        onEdit(entry);
                      }}
                    >
                      <Pencil size={15} />
                    </button>
                  )}
                  {canDelete &&
                    (entry.responsibleEmail === currentUserEmail ||
                      canDeleteOthers) && (
                      <button
                        type="button"
                        className="icon-button danger-action"
                        aria-label={`Excluir ${entry.name}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          onDelete(entry);
                        }}
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                </td>
              </tr>
            ))}
          </PaginatedItems>
        </tbody>
      </table>
    </div>
  );
}

function SuggestionKanban({
  suggestions,
  statuses,
  canEdit,
  canDelete,
  canDeleteOthers,
  currentUserEmail,
  onOpen,
  onEdit,
  onDelete,
  onChangeStatus,
}: {
  suggestions: Suggestion[];
  statuses: SuggestionStatus[];
  canEdit: boolean;
  canDelete: boolean;
  canDeleteOthers: boolean;
  currentUserEmail: string;
  onOpen: (id: string) => void;
  onEdit: (suggestion: Suggestion) => void;
  onDelete: (suggestion: Suggestion) => void;
  onChangeStatus: (suggestion: Suggestion, statusId: string) => void;
}) {
  if (!statuses.length)
    return (
      <div className="suggestion-empty panel">
        <Columns3 size={27} />
        <strong>Kanban ainda não configurado</strong>
        <p>Cadastre o primeiro status para criar uma coluna.</p>
      </div>
    );
  return (
    <div className="suggestion-kanban">
      {statuses.map((status) => {
        const cards = suggestions.filter(
          (entry) => entry.statusId === status.id,
        );
        return (
          <section
            className="suggestion-kanban-column"
            key={status.id}
            onDragOver={(event) => canEdit && event.preventDefault()}
            onDrop={(event) => {
              if (!canEdit) return;
              const suggestion = suggestions.find(
                (entry) =>
                  entry.id === readKanbanDrop(event, "text/suggestion-id"),
              );
              if (suggestion) void onChangeStatus(suggestion, status.id);
            }}
          >
            <header style={{ "--column-color": status.color } as CSSProperties}>
              <span>
                <i />
                {status.kanbanColumn || status.name}
              </span>
              <b>{cards.length}</b>
            </header>
            <div className="suggestion-kanban-cards">
              <PaginatedItems mode="kanban" label="cards">
                {cards.map((entry) => (
                  <article
                    key={entry.id}
                    className={entry.cancellationRisk ? "risk-card" : ""}
                    data-reminder-entity-id={entry.id}
                    data-reminder-client-id={entry.customerId}
                    data-reminder-customer-name={entry.customerName}
                    draggable={canEdit}
                    onDragStart={(event) =>
                      beginKanbanDrag(event, "text/suggestion-id", entry.id)
                    }
                    onClick={() => onOpen(entry.id)}
                  >
                    <div className="suggestion-card-top">
                      <span>{entry.protocol}</span>
                      <span
                        className="suggestion-color-badge"
                        style={
                          {
                            "--badge-color": entry.priorityColor,
                          } as CSSProperties
                        }
                      >
                        {entry.priorityName}
                      </span>
                    </div>
                    <h3 title={entry.name}>{entry.name}</h3>
                    <p>{entry.description || "Sem descrição informada."}</p>
                    <FlagBadges suggestion={entry} />
                    <footer>
                      <span className="suggestion-owner">
                        <Avatar
                          name={entry.responsibleName}
                          photo={entry.responsiblePhotoDataUrl}
                          small
                        />
                        <span>{entry.responsibleName}</span>
                      </span>
                      <span className="suggestion-card-actions">
                        {entry.comments.length > 0 && (
                          <span>
                            <MessageSquareText size={13} />
                            {entry.comments.length}
                          </span>
                        )}
                        {canEdit && (
                          <button
                            type="button"
                            className="icon-button"
                            aria-label={`Editar ${entry.name}`}
                            onClick={(event) => {
                              event.stopPropagation();
                              onEdit(entry);
                            }}
                          >
                            <Pencil size={14} />
                          </button>
                        )}
                        {canDelete &&
                          (entry.responsibleEmail === currentUserEmail ||
                            canDeleteOthers) && (
                            <button
                              type="button"
                              className="icon-button danger-action"
                              aria-label={`Excluir ${entry.name}`}
                              onClick={(event) => {
                                event.stopPropagation();
                                onDelete(entry);
                              }}
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                      </span>
                    </footer>
                  </article>
                ))}
              </PaginatedItems>
              {cards.length === 0 && (
                <div className="suggestion-column-empty">
                  Nenhuma sugestão nesta etapa
                </div>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function NewSuggestionModal({
  module,
  customers,
  busy,
  initial,
  savedProtocol,
  onClose,
  onSave,
}: {
  module: SuggestionModuleData;
  customers: Customer[];
  busy: boolean;
  initial?: Suggestion;
  savedProtocol?: string;
  onClose: () => void;
  onSave: (
    payload: Record<string, unknown>,
    files: File[],
    onUploaded: (files: File[]) => void,
  ) => void;
}) {
  const priorities = module.priorities
    .filter((entry) => entry.active)
    .sort((a, b) => a.displayOrder - b.displayOrder);
  const initialStatus = module.statuses
    .filter((entry) => entry.active)
    .sort(
      (a, b) =>
        Number(b.isInitial) - Number(a.isInitial) ||
        a.displayOrder - b.displayOrder,
    )[0];
  const [strategicClient, setStrategicClient] = useState(
    initial?.strategicClient ?? false,
  );
  const [cancellationRisk, setCancellationRisk] = useState(
    initial?.cancellationRisk ?? false,
  );
  const [files, setFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState("");
  return (
    <div className="modal-backdrop">
      <form
        className="modal suggestion-create-modal"
        onSubmit={(event) => {
          event.preventDefault();
          try {
            validateSuggestionFiles(files);
            setFileError("");
          } catch (error) {
            setFileError(
              error instanceof Error ? error.message : "Confira os anexos.",
            );
            return;
          }
          const form = new FormData(event.currentTarget);
          onSave(
            {
              name: form.get("name"),
              description: form.get("description"),
              customerId: form.get("customerId") || null,
              priorityId: form.get("priorityId"),
              strategicClient,
              cancellationRisk,
            },
            files,
            (uploaded) =>
              setFiles((current) =>
                current.filter((file) => !uploaded.includes(file)),
              ),
          );
        }}
      >
        <div className="modal-header">
          <div>
            <span className="eyebrow">SUGESTÕES</span>
            <h2>{initial ? "Editar sugestão" : "Nova sugestão"}</h2>
            <p>
              {initial
                ? `Protocolo ${initial.protocol}`
                : "O protocolo será gerado automaticamente ao concluir o cadastro."}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar">
            <X size={20} />
          </button>
        </div>
        <div className="modal-body">
          {savedProtocol && (
            <p role="status">
              Sugestão {savedProtocol} salva. Reenvie os anexos pendentes para
              concluir.
            </p>
          )}
          <fieldset
            className="suggestion-draft-fields"
            disabled={!!savedProtocol || busy}
          >
            <div className="suggestion-auto-fields">
              <div>
                <Hash size={18} />
                <span>
                  <small>Protocolo</small>
                  <strong>Gerado automaticamente</strong>
                </span>
              </div>
              <div>
                <Avatar
                  name={module.currentUser.name}
                  photo={module.currentUser.photoDataUrl}
                  coordinator={module.currentUser.isCoordinator}
                  small
                />
                <span>
                  <small>Responsável</small>
                  <strong>{module.currentUser.name}</strong>
                </span>
              </div>
            </div>
            <label className="field span-2">
              <span>Nome da sugestão *</span>
              <input
                name="name"
                required
                maxLength={240}
                autoFocus
                defaultValue={initial?.name}
                placeholder="Descreva a melhoria em uma frase"
              />
            </label>
            <div className="form-grid suggestion-form-grid">
              <label className="field">
                <span>Cliente</span>
                <CustomerSelect
                  name="customerId"
                  defaultValue={initial?.customerId ?? ""}
                  customers={customers}
                  emptyLabel="Não vincular cliente"
                />
              </label>
              <label className="field">
                <span>Prioridade *</span>
                <select
                  name="priorityId"
                  required
                  defaultValue={initial?.priorityId ?? priorities[0]?.id ?? ""}
                >
                  <option value="" disabled>
                    Selecionar...
                  </option>
                  {priorities.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="suggestion-flag-options">
              <button
                type="button"
                className={strategicClient ? "selected strategic" : ""}
                onClick={() => setStrategicClient((current) => !current)}
              >
                <span className="flag-check">
                  {strategicClient && <Check size={14} />}
                </span>
                <Sparkles size={19} />
                <span>
                  <strong>Cliente estratégico</strong>
                  <small>Destaca a relevância comercial desta sugestão.</small>
                </span>
              </button>
              <button
                type="button"
                className={cancellationRisk ? "selected risk" : ""}
                onClick={() => setCancellationRisk((current) => !current)}
              >
                <span className="flag-check">
                  {cancellationRisk && <Check size={14} />}
                </span>
                <ShieldAlert size={19} />
                <span>
                  <strong>Risco de cancelamento</strong>
                  <small>
                    Sinaliza urgência relacionada à retenção do cliente.
                  </small>
                </span>
              </button>
            </div>
            <label className="field">
              <span>Descrição</span>
              <textarea
                name="description"
                maxLength={6000}
                rows={5}
                defaultValue={initial?.description}
                placeholder="Contexto, impacto esperado e detalhes da sugestão..."
              />
            </label>
          </fieldset>
          {fileError && (
            <p role="alert" className="goal-field-error">
              {fileError}
            </p>
          )}
          <MediaUploadField
            disabled={busy}
            className="suggestion-upload-field"
            label="Imagens, vídeos e arquivos"
            multiple
            accept=""
            selectedFiles={files}
            onRemoveFile={(index) =>
              setFiles((current) => current.filter((_, i) => i !== index))
            }
            selectedText={
              files.length
                ? `${files.length} arquivo(s) selecionado(s)`
                : undefined
            }
            hint="Até 10 arquivos, sem limite de tamanho no sistema. Imagens, vídeos, PDFs e documentos."
            onChange={(event) =>
              setFiles((current) => {
                const incoming = Array.from(event.target.files ?? []);
                return [
                  ...current,
                  ...incoming.filter(
                    (file) =>
                      !current.some(
                        (entry) =>
                          entry.name === file.name &&
                          entry.size === file.size &&
                          entry.lastModified === file.lastModified,
                      ),
                  ),
                ];
              })
            }
          />
          {initialStatus && (
            <div className="suggestion-initial-flow">
              <CircleDot size={17} style={{ color: initialStatus.color }} />
              <span>
                Ao criar, a sugestão entrará em{" "}
                <strong>
                  {initialStatus.kanbanColumn || initialStatus.name}
                </strong>
                .
              </span>
            </div>
          )}
        </div>
        <div className="modal-actions">
          <button type="button" className="secondary-button" onClick={onClose}>
            Cancelar
          </button>
          <button
            className="primary-button"
            disabled={
              busy || !priorities.length || (!initial && !initialStatus)
            }
          >
            <Plus size={17} />{" "}
            {savedProtocol
              ? "Reenviar anexos"
              : initial
                ? "Salvar alterações"
                : "Cadastrar sugestão"}
          </button>
        </div>
      </form>
    </div>
  );
}

function SuggestionDetailsModal({
  onEdit,
  onRemoveAttachment,
  suggestion,
  statuses,
  priorities,
  currentUserId,
  canEdit,
  canDelete,
  busy,
  onClose,
  onDelete,
  onStatus,
  onPriority,
  onSendToDevelopment,
  onComment,
  onUpdateComment,
}: {
  onEdit: () => void;
  onRemoveAttachment: (id: string) => Promise<void>;
  suggestion: Suggestion;
  statuses: SuggestionStatus[];
  priorities: SuggestionPriority[];
  currentUserId: string;
  canEdit: boolean;
  canDelete: boolean;
  busy: boolean;
  onClose: () => void;
  onDelete: () => void;
  onStatus: (statusId: string) => Promise<void>;
  onPriority: (priorityId: string) => Promise<void>;
  onSendToDevelopment: () => Promise<OperationResult>;
  onComment: (body: string) => Promise<boolean>;
  onUpdateComment: (id: string, body: string) => Promise<boolean>;
}) {
  const [comment, setComment] = useState("");
  const [editingCommentId, setEditingCommentId] = useState("");
  const [editingCommentBody, setEditingCommentBody] = useState("");
  const [attachmentPreview, setAttachmentPreview] =
    useState<SuggestionAttachment | null>(null);
  const recordContext = {
    module: "suggestions",
    entityId: suggestion.id,
    customerName: suggestion.customerName,
    title: suggestion.name,
    summary: suggestion.description,
  };
  const approved = /aprovad/i.test(
    `${suggestion.statusName} ${suggestion.kanbanColumn}`,
  );
  return (
    <div
      className="modal-backdrop suggestion-side-overlay"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <div
        className="modal suggestion-detail-modal suggestion-side-panel reference-suggestion-modal reference-record-modal"
        role="dialog"
        aria-modal="true"
        aria-label={suggestion.name}
        data-reminder-enhanced="true"
        data-detail-enhancement="disabled"
      >
        <div
          className="modal-header suggestion-detail-header reference-record-header"
          data-layout-owned="suggestion"
        >
          <span className="reference-record-icon">
            <MessageSquareText size={32} />
          </span>
          <div className="suggestion-detail-heading">
            <span className="eyebrow">{suggestion.protocol}</span>
            <h2 title={suggestion.name}>{suggestion.name}</h2>
          </div>
          <div className="suggestion-detail-actions">
            <RecordCopyLink module="suggestions" id={suggestion.id} />
            <RecordOptionsMenu name="Opções da sugestão">
              <ReminderAction context={recordContext} compact={false} />
              <button
                type="button"
                className="secondary-button agenda-detail-action"
                onClick={() => openAgendaComposer(recordContext)}
              >
                <CalendarDays size={19} />
                Agendar
              </button>
            </RecordOptionsMenu>
            <button
              type="button"
              className="icon-button reference-record-close"
              onClick={onClose}
              aria-label="Fechar"
            >
              <X size={20} />
            </button>
          </div>
        </div>
        <div className="modal-body suggestion-detail-body">
          <div className="suggestion-detail-summary">
            <div>
              <Layers className="record-summary-icon" size={26} />
              <small>Status</small>
              {canEdit ? (
                <select
                  aria-label="Status da sugestão"
                  value={suggestion.statusId}
                  disabled={busy}
                  onChange={(event) => void onStatus(event.target.value)}
                >
                  {statuses.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.name}
                    </option>
                  ))}
                </select>
              ) : (
                <span
                  className="suggestion-color-badge"
                  style={
                    { "--badge-color": suggestion.statusColor } as CSSProperties
                  }
                >
                  {suggestion.statusName}
                </span>
              )}
            </div>
            <div
              className="suggestion-priority-summary"
              style={
                {
                  "--priority-accent": suggestion.priorityColor,
                } as CSSProperties
              }
            >
              <Layers className="record-summary-icon" size={26} />
              <small>Prioridade</small>
              {canEdit ? (
                <select
                  aria-label="Prioridade da sugestão"
                  value={suggestion.priorityId}
                  disabled={busy}
                  onChange={(event) => void onPriority(event.target.value)}
                >
                  {!priorities.some(
                    (entry) => entry.id === suggestion.priorityId,
                  ) && (
                    <option value={suggestion.priorityId} disabled>
                      {suggestion.priorityName}
                    </option>
                  )}
                  {priorities.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.name}
                    </option>
                  ))}
                </select>
              ) : (
                <span
                  className="suggestion-color-badge"
                  style={
                    {
                      "--badge-color": suggestion.priorityColor,
                    } as CSSProperties
                  }
                >
                  {suggestion.priorityName}
                </span>
              )}
            </div>
            <div>
              <UserRound className="record-summary-icon" size={26} />
              <small>Cliente</small>
              <strong title={suggestion.customerName}>
                {suggestion.customerName || "Não informado"}
              </strong>
            </div>
            <div>
              <UsersRound className="record-summary-icon" size={26} />
              <small>Responsável</small>
              <span className="suggestion-owner">
                <Avatar
                  name={suggestion.responsibleName}
                  photo={suggestion.responsiblePhotoDataUrl}
                  coordinator={suggestion.responsibleIsCoordinator}
                  small
                />
                <strong title={suggestion.responsibleName}>
                  {suggestion.responsibleName}
                </strong>
              </span>
            </div>
          </div>
          <FlagBadges suggestion={suggestion} compact />
          <main className="suggestion-detail-main">
            <section className="suggestion-description">
              <div className="suggestion-description-heading">
                <h3>
                  <FileText size={25} />
                  Descrição da sugestão
                </h3>
                <small>Criada em {dateTime(suggestion.createdAt)}</small>
              </div>
              <p>{suggestion.description || "Nenhuma descrição informada."}</p>
            </section>
            <section className="suggestion-attachments">
              <h3>
                <Paperclip size={17} /> Anexos{" "}
                {canEdit && (
                  <button
                    className="secondary-button"
                    type="button"
                    onClick={onEdit}
                  >
                    Adicionar ou substituir
                  </button>
                )}
              </h3>
              {suggestion.attachments?.length ? (
                <div>
                  {suggestion.attachments.map((attachment) => (
                    <FilePreview
                      key={attachment.id}
                      url={attachment.url}
                      name={attachment.fileName}
                      disabled={busy}
                      onRemove={
                        canEdit
                          ? () => void onRemoveAttachment(attachment.id)
                          : undefined
                      }
                    />
                  ))}
                </div>
              ) : (
                <p className="suggestion-muted">Nenhum arquivo anexado.</p>
              )}
            </section>
            <section className="suggestion-comments">
              <div className="suggestion-comments-title">
                <span>
                  <MessageSquareText size={18} />
                  <strong>Comentários</strong>
                </span>
                <b>{suggestion.comments.length}</b>
              </div>
              <div className="suggestion-comment-list">
                <CommentHistory newestFirst={false}>
                  {suggestion.comments.length === 0 ? (
                    <p className="suggestion-muted">
                      Ainda não há comentários nesta sugestão.
                    </p>
                  ) : (
                    suggestion.comments.map((entry) => (
                      <article
                        data-reminder-entity-id={entry.id}
                        key={entry.id}
                      >
                        <Avatar
                          name={entry.authorName}
                          photo={entry.authorPhotoDataUrl}
                          coordinator={entry.authorIsCoordinator}
                          small
                        />
                        <div>
                          <header>
                            <strong>{entry.authorName}</strong>
                            <span>
                              <time>{dateTime(entry.createdAt)}</time>
                              {entry.authorUserId === currentUserId &&
                                editingCommentId !== entry.id && (
                                  <button
                                    type="button"
                                    className="icon-button"
                                    title="Editar comentário"
                                    onClick={() => {
                                      setEditingCommentId(entry.id);
                                      setEditingCommentBody(entry.body);
                                    }}
                                  >
                                    <Pencil size={13} />
                                  </button>
                                )}
                            </span>
                          </header>
                          {editingCommentId === entry.id ? (
                            <form
                              data-comment-composer="true"
                              className="suggestion-comment-edit"
                              onSubmit={async (event) => {
                                event.preventDefault();
                                if (
                                  await onUpdateComment(
                                    entry.id,
                                    editingCommentBody,
                                  )
                                )
                                  setEditingCommentId("");
                              }}
                            >
                              <CommentInput
                                disabled={busy}
                                data-comment-input="true"
                                value={editingCommentBody}
                                maxLength={3000}
                                rows={3}
                                onChange={(event) =>
                                  setEditingCommentBody(event.target.value)
                                }
                              />
                              <div>
                                <button
                                  type="button"
                                  className="secondary-button"
                                  onClick={() => setEditingCommentId("")}
                                >
                                  Cancelar
                                </button>
                                <button
                                  className="primary-button"
                                  disabled={busy || !editingCommentBody.trim()}
                                >
                                  Salvar
                                </button>
                              </div>
                            </form>
                          ) : (
                            <p>
                              <CommentContent text={entry.body} />
                            </p>
                          )}
                        </div>
                      </article>
                    ))
                  )}
                </CommentHistory>
              </div>
              <form
                data-comment-composer="true"
                className="suggestion-comment-form"
                onSubmit={async (event: FormEvent<HTMLFormElement>) => {
                  event.preventDefault();
                  if (await onComment(comment)) setComment("");
                }}
              >
                <CommentInput
                  disabled={busy}
                  data-comment-input="true"
                  value={comment}
                  onChange={(event) => setComment(event.target.value)}
                  maxLength={3000}
                  rows={3}
                  placeholder="Escreva um comentário para a equipe..."
                />
                <button
                  className="primary-button"
                  disabled={busy || !comment.trim()}
                >
                  <Send size={23} />
                  <span className="sr-only">Comentar</span>
                </button>
              </form>
            </section>
            {(canEdit || canDelete) && (
              <footer className="suggestion-side-actions suggestion-detail-footer">
                {" "}
                {approved && canEdit && (
                  <button
                    type="button"
                    className="primary-button"
                    disabled={busy}
                    onClick={() => void onSendToDevelopment()}
                    aria-label="Enviar para desenvolvimento"
                    title="Enviar para desenvolvimento"
                  >
                    <ArrowRight size={16} />
                    <span>Enviar para desenvolvimento</span>
                  </button>
                )}
                {canEdit && (
                  <button
                    type="button"
                    className="secondary-button"
                    disabled={busy}
                    onClick={onEdit}
                  >
                    <Pencil size={18} /> Editar
                  </button>
                )}
                {canDelete && (
                  <button
                    type="button"
                    className="secondary-button danger-action"
                    disabled={busy}
                    onClick={onDelete}
                  >
                    <Trash2 size={18} /> Excluir
                  </button>
                )}
              </footer>
            )}
          </main>
        </div>
        {attachmentPreview && (
          <div
            className="suggestion-media-backdrop"
            onMouseDown={(event) =>
              event.target === event.currentTarget && setAttachmentPreview(null)
            }
          >
            <section className="suggestion-media-preview">
              <header>
                <strong>{attachmentPreview.fileName}</strong>
                <button
                  type="button"
                  onClick={() => setAttachmentPreview(null)}
                >
                  <X size={20} />
                </button>
              </header>
              {attachmentPreview.contentType.startsWith("video/") ? (
                <video src={attachmentPreview.url} controls autoPlay />
              ) : (
                <img
                  src={attachmentPreview.url}
                  alt={attachmentPreview.fileName}
                />
              )}
              <a href={attachmentPreview.url} target="_blank" rel="noreferrer">
                Abrir arquivo original
              </a>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}

export function SuggestionCatalogsModule({
  module,
  busy,
  operate,
}: {
  module: SuggestionModuleData;
  busy: boolean;
  operate: Operate;
}) {
  const [section, setSection] = useState<"priorities" | "statuses">(
    "priorities",
  );
  const [editingPriority, setEditingPriority] = useState<
    SuggestionPriority | null | undefined
  >(undefined);
  const [editingStatus, setEditingStatus] = useState<
    SuggestionStatus | null | undefined
  >(undefined);
  const items = section === "priorities" ? module.priorities : module.statuses;
  return (
    <section className="suggestion-catalog-page">
      <header className="suggestions-header module-page-header">
        <div className="module-page-title">
          <span className="module-page-title-icon">
            <Settings2 size={21} />
          </span>
          <span className="module-page-copy">
            <span className="eyebrow">CADASTROS · SUGESTÕES</span>
            <h1>Sugestões</h1>
            <p>
              Configure as opções usadas no cadastro, nos filtros e nas colunas
              do Kanban.
            </p>
          </span>
        </div>
        <div className="module-page-actions">
          <button
            className="primary-button"
            onClick={() =>
              section === "priorities"
                ? setEditingPriority(null)
                : setEditingStatus(null)
            }
          >
            <Plus size={17} />{" "}
            {section === "priorities" ? "Nova prioridade" : "Novo status"}
          </button>
        </div>
      </header>
      <div className="suggestion-schema-strip">
        <span>
          <Hash size={16} />
          <small>ID</small>
          <strong>Protocolo automático</strong>
        </span>
        <span>
          <Sparkles size={16} />
          <small>Nome</small>
          <strong>Informado no cadastro</strong>
        </span>
        <span>
          <UserRound size={16} />
          <small>Responsável</small>
          <strong>Usuário criador</strong>
        </span>
        <span>
          <Flag size={16} />
          <small>Prioridade</small>
          <strong>Cadastro abaixo</strong>
        </span>
        <span>
          <CircleDot size={16} />
          <small>Status</small>
          <strong>Cadastro abaixo</strong>
        </span>
        <span>
          <Columns3 size={16} />
          <small>Kanban</small>
          <strong>Ordem configurável</strong>
        </span>
      </div>
      <div className="suggestion-catalog-tabs">
        <button
          className={section === "priorities" ? "active" : ""}
          onClick={() => setSection("priorities")}
        >
          <Flag size={16} /> Prioridades
        </button>
        <button
          className={section === "statuses" ? "active" : ""}
          onClick={() => setSection("statuses")}
        >
          <Columns3 size={16} /> Status e Kanban
        </button>
      </div>
      <div className="suggestion-catalog-list panel">
        <header>
          <span>
            {items.length} cadastro{items.length === 1 ? "" : "s"}
          </span>
          <small>
            As alterações são refletidas automaticamente no módulo Sugestões.
          </small>
        </header>
        <PaginatedItems label="registros">
          {items.map((item) => (
            <article data-reminder-entity-id={item.id} key={item.id}>
              <i style={{ background: item.color }} />
              <div className="suggestion-catalog-data">
                <strong>{item.name}</strong>
                <small>
                  {item.description ||
                    (isSuggestionStatus(item)
                      ? `Coluna: ${item.kanbanColumn}`
                      : `Ordem ${item.displayOrder}`)}
                </small>
              </div>
              {isSuggestionStatus(item) && item.isInitial && (
                <span className="suggestion-initial-badge">Etapa inicial</span>
              )}
              <span
                className={`status-pill ${item.active ? "positive" : "negative"}`}
              >
                {item.active ? "Ativo" : "Inativo"}
              </span>
              <button
                className="catalog-icon-button"
                onClick={() =>
                  isSuggestionStatus(item)
                    ? setEditingStatus(item)
                    : setEditingPriority(item)
                }
                aria-label={`Editar ${item.name}`}
              >
                <Pencil size={15} />
              </button>
              <button
                className="catalog-icon-button delete"
                onClick={() =>
                  void operate(
                    {
                      action: isSuggestionStatus(item)
                        ? "deleteSuggestionStatus"
                        : "deleteSuggestionPriority",
                      id: item.id,
                    },
                    `${isSuggestionStatus(item) ? "Status" : "Prioridade"} excluído com sucesso.`,
                  )
                }
                aria-label={`Excluir ${item.name}`}
              >
                <Trash2 size={15} />
              </button>
            </article>
          ))}
        </PaginatedItems>
      </div>
      {editingPriority !== undefined && (
        <SuggestionPriorityModal
          item={editingPriority}
          busy={busy}
          onClose={() => setEditingPriority(undefined)}
          onSave={async (payload) => {
            const result = await operate(
              {
                action: "saveSuggestionPriority",
                id: editingPriority?.id,
                ...payload,
              },
              editingPriority
                ? "Prioridade atualizada com sucesso."
                : "Prioridade cadastrada com sucesso.",
            );
            if (result) setEditingPriority(undefined);
          }}
        />
      )}
      {editingStatus !== undefined && (
        <SuggestionStatusModal
          item={editingStatus}
          busy={busy}
          onClose={() => setEditingStatus(undefined)}
          onSave={async (payload) => {
            const result = await operate(
              {
                action: "saveSuggestionStatus",
                id: editingStatus?.id,
                ...payload,
              },
              editingStatus
                ? "Status atualizado com sucesso."
                : "Status cadastrado com sucesso.",
            );
            if (result) setEditingStatus(undefined);
          }}
        />
      )}
    </section>
  );
}

function SuggestionPriorityModal({
  item,
  busy,
  onClose,
  onSave,
}: {
  item: SuggestionPriority | null;
  busy: boolean;
  onClose: () => void;
  onSave: (payload: Record<string, unknown>) => void;
}) {
  const [color, setColor] = useState(item?.color ?? "#2563eb");
  return (
    <CatalogConfigModal
      title={item ? "Editar prioridade" : "Nova prioridade"}
      description="Defina como a prioridade será exibida na lista e nos cards."
      onClose={onClose}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          onSave({
            name: form.get("name"),
            description: form.get("description"),
            color,
            displayOrder: Number(form.get("displayOrder")),
            active: form.get("active") === "on",
          });
        }}
      >
        <div className="modal-body">
          <label className="field">
            <span>Nome da prioridade *</span>
            <input
              name="name"
              defaultValue={item?.name ?? ""}
              required
              maxLength={80}
              autoFocus
              placeholder="Ex.: Alta"
            />
          </label>
          <label className="field">
            <span>Descrição *</span>
            <textarea
              name="description"
              defaultValue={item?.description ?? ""}
              required
              maxLength={600}
              rows={3}
              placeholder="Explique quando utilizar esta prioridade."
            />
          </label>
          <div className="form-grid">
            <ColorField color={color} onColor={setColor} />
            <label className="field">
              <span>Ordem de exibição</span>
              <input
                name="displayOrder"
                type="number"
                min={0}
                max={999}
                defaultValue={item?.displayOrder ?? 10}
              />
            </label>
          </div>
          <label className="check-row">
            <input
              name="active"
              type="checkbox"
              defaultChecked={item?.active ?? true}
            />
            <span>
              <strong>Cadastro ativo</strong>
              <small>Disponível para novas sugestões e filtros.</small>
            </span>
          </label>
        </div>
        <div className="modal-actions">
          <button type="button" className="secondary-button" onClick={onClose}>
            Cancelar
          </button>
          <button className="primary-button" disabled={busy}>
            <Check size={17} /> Salvar prioridade
          </button>
        </div>
      </form>
    </CatalogConfigModal>
  );
}

function SuggestionStatusModal({
  item,
  busy,
  onClose,
  onSave,
}: {
  item: SuggestionStatus | null;
  busy: boolean;
  onClose: () => void;
  onSave: (payload: Record<string, unknown>) => void;
}) {
  const [color, setColor] = useState(item?.color ?? "#2563eb");
  return (
    <CatalogConfigModal
      title={item ? "Editar status" : "Novo status"}
      description="O status também define uma etapa visual no Kanban."
      onClose={onClose}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          onSave({
            name: form.get("name"),
            description: form.get("description"),
            kanbanColumn: form.get("kanbanColumn"),
            color,
            displayOrder: Number(form.get("displayOrder")),
            isInitial: form.get("isInitial") === "on",
            active: form.get("active") === "on",
          });
        }}
      >
        <div className="modal-body">
          <label className="field">
            <span>Nome do status *</span>
            <input
              name="name"
              defaultValue={item?.name ?? ""}
              required
              maxLength={100}
              autoFocus
              placeholder="Ex.: Em análise"
            />
          </label>
          <label className="field">
            <span>Descrição *</span>
            <textarea
              name="description"
              defaultValue={item?.description ?? ""}
              required
              maxLength={600}
              rows={3}
              placeholder="Explique o significado deste status."
            />
          </label>
          <label className="field">
            <span>Título da coluna no Kanban *</span>
            <input
              name="kanbanColumn"
              defaultValue={item?.kanbanColumn ?? ""}
              required
              maxLength={100}
              placeholder="Ex.: Em análise"
            />
          </label>
          <div className="form-grid">
            <ColorField color={color} onColor={setColor} />
            <label className="field">
              <span>Ordem no Kanban</span>
              <input
                name="displayOrder"
                type="number"
                min={0}
                max={999}
                defaultValue={item?.displayOrder ?? 10}
              />
            </label>
          </div>
          <div className="suggestion-config-checks">
            <label className="check-row">
              <input
                name="isInitial"
                type="checkbox"
                defaultChecked={item?.isInitial ?? false}
              />
              <span>
                <strong>Etapa inicial</strong>
                <small>Novas sugestões entram automaticamente aqui.</small>
              </span>
            </label>
            <label className="check-row">
              <input
                name="active"
                type="checkbox"
                defaultChecked={item?.active ?? true}
              />
              <span>
                <strong>Cadastro ativo</strong>
                <small>Exibir no formulário e no Kanban.</small>
              </span>
            </label>
          </div>
        </div>
        <div className="modal-actions">
          <button type="button" className="secondary-button" onClick={onClose}>
            Cancelar
          </button>
          <button className="primary-button" disabled={busy}>
            <Check size={17} /> Salvar status
          </button>
        </div>
      </form>
    </CatalogConfigModal>
  );
}

function ColorField({
  color,
  onColor,
}: {
  color: string;
  onColor: (value: string) => void;
}) {
  return (
    <label className="field suggestion-color-field">
      <span>Cor de identificação</span>
      <span>
        <input
          type="color"
          value={color}
          onChange={(event) => onColor(event.target.value)}
        />
        <strong>{color.toUpperCase()}</strong>
      </span>
    </label>
  );
}

function CatalogConfigModal({
  title,
  description,
  onClose,
  children,
}: {
  title: string;
  description: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div className="modal-backdrop">
      <div className="modal suggestion-catalog-modal">
        <div className="modal-header">
          <div>
            <span className="eyebrow">CADASTROS · SUGESTÕES</span>
            <h2>{title}</h2>
            <p>{description}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
