"use client";

import {
  Check,
  Copy,
  CopyPlus,
  GripVertical,
  Lock,
  Pencil,
  Plus,
  Save,
  Search,
  StickyNote,
  Trash2,
  Users,
  X,
} from "lucide-react";
import {
  FormEvent,
  useMemo,
  useState,
  type CSSProperties,
  type DragEvent,
} from "react";
import RecordOptionsMenu from "@/app/RecordOptionsMenu";
import "./notes-board.css";

export type Note = {
  id: string;
  title: string;
  content: string;
  color: string;
  sortOrder: number;
  updatedAt: string;
  visibility: "public" | "private";
  author: string;
  canEdit: boolean;
  departmentId?: string | null;
  customerId?: string | null;
  customerCode?: string;
};

export type NotesModuleData = {
  notes: Note[];
  departments?: { id: string; name: string }[];
};
type OperationResult = { id?: string } | false;
type Operate = (
  payload: Record<string, unknown>,
  success: string,
) => Promise<OperationResult>;
export type EditorState = {
  id: string | null;
  title: string;
  content: string;
  color: string;
  visibility: "public" | "private";
  departmentId?: string | null;
  customerId?: string | null;
  customerCode?: string;
};

const DEFAULT_COLOR = "#7c3aed";
const emptyEditor = (): EditorState => ({
  id: null,
  title: "",
  content: "",
  color: DEFAULT_COLOR,
  visibility: "private",
});
const noteDate = (value: string) =>
  new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
  }).format(new Date(value));

export default function NotesModule({
  module,
  busy,
  operate,
  canCreate = true,
}: {
  canCreate?: boolean;
  module: NotesModuleData;
  busy: boolean;
  operate: Operate;
}) {
  const [query, setQuery] = useState("");
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [viewing, setViewing] = useState<Note | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [scope, setScope] = useState<"all" | "private" | "public">("all");
  const visibleNotes = useMemo(() => {
    const term = query.trim().toLocaleLowerCase("pt-BR");
    return module.notes.filter(
      (note) =>
        (scope === "all" || note.visibility === scope) &&
        (!term ||
          (note.title + " " + note.content + " " + note.author)
            .toLocaleLowerCase("pt-BR")
            .includes(term)),
    );
  }, [module.notes, query, scope]);

  const scopes = [
    ["all", "Todas", module.notes.length],
    [
      "private",
      "Privadas",
      module.notes.filter((note) => note.visibility === "private").length,
    ],
    [
      "public",
      "Públicas",
      module.notes.filter((note) => note.visibility === "public").length,
    ],
  ] as const;
  // Só dá para reorganizar as anotações que a pessoa pode editar.
  const canReorder = module.notes.filter((note) => note.canEdit).length > 1;

  const copyNote = async (note: Note) => {
    try {
      await navigator.clipboard.writeText(note.title + "\n\n" + note.content);
      setCopiedId(note.id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      setCopiedId(null);
    }
  };

  const reorder = async (targetId: string) => {
    if (!draggedId || draggedId === targetId || busy) return;
    const ordered = [...module.notes];
    const from = ordered.findIndex((note) => note.id === draggedId);
    const to = ordered.findIndex((note) => note.id === targetId);
    if (from < 0 || to < 0) return;
    const [moved] = ordered.splice(from, 1);
    ordered.splice(to, 0, moved);
    const result = await operate(
      {
        action: "reorderNotes",
        noteIds: ordered.filter((note) => note.canEdit).map((note) => note.id),
      },
      "Anotações reorganizadas com sucesso.",
    );
    if (result) setDraggedId(null);
  };

  const saveNote = async (payload: EditorState) => {
    const result = await operate(
      {
        action: "saveNote",
        id: payload.id,
        title: payload.title,
        description: payload.content,
        color: payload.color,
        status: payload.visibility,
        departmentId: payload.departmentId || null,
        customerId: payload.customerId || null,
        customerCode: payload.customerCode || "",
      },
      payload.id
        ? "Anotação atualizada com sucesso."
        : "Anotação criada com sucesso.",
    );
    if (result) setEditor(null);
  };

  return (
    <>
      <header className="page-header notes-header module-page-header">
        <div className="module-page-title">
          <span className="module-page-title-icon">
            <StickyNote size={21} />
          </span>
          <span className="module-page-copy">
            <span className="eyebrow">MÓDULO PESSOAL</span>
            <h1>Anotações</h1>
            <p>
              {module.notes.length}{" "}
              {module.notes.length === 1 ? "anotação" : "anotações"} · arraste
              os cartões para reorganizar.
            </p>
          </span>
        </div>
        <div className="module-page-actions">
          {canCreate && (
            <button
              className="primary-button"
              onClick={() => setEditor(emptyEditor())}
            >
              <Plus size={17} /> Nova anotação
            </button>
          )}
        </div>
      </header>

      <div className="notes-bar">
        <label className="notes-bar-search">
          <Search size={17} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Buscar anotações"
            placeholder="Buscar por título, conteúdo ou autor"
          />
        </label>
        <div
          className="notes-bar-scopes"
          role="group"
          aria-label="Filtrar anotações"
        >
          {scopes.map(([value, label, count]) => (
            <button
              key={value}
              type="button"
              aria-pressed={scope === value}
              onClick={() => setScope(value)}
            >
              {label} <span>{count}</span>
            </button>
          ))}
        </div>
      </div>

      {visibleNotes.length === 0 ? (
        <div className="notes-empty">
          <StickyNote size={30} />
          <strong>
            {module.notes.length
              ? "Nenhuma anotação encontrada"
              : "Comece sua coleção de anotações"}
          </strong>
          <p>
            {module.notes.length
              ? "Tente outra palavra na busca ou outro filtro."
              : "Registre informações, modelos e lembretes importantes para o seu dia."}
          </p>
          {!module.notes.length && canCreate && (
            <button
              className="primary-button"
              onClick={() => setEditor(emptyEditor())}
            >
              <Plus size={16} /> Criar primeira anotação
            </button>
          )}
        </div>
      ) : (
        <section className="notes-board" aria-label="Anotações">
          {visibleNotes.map((note) => (
            <NoteCard
              key={note.id}
              note={note}
              busy={busy}
              dragging={draggedId === note.id}
              copied={copiedId === note.id}
              movable={canReorder && note.canEdit}
              onEdit={() =>
                note.canEdit
                  ? setEditor({
                      id: note.id,
                      title: note.title,
                      content: note.content,
                      color: note.color,
                      visibility: note.visibility,
                      departmentId: note.departmentId,
                      customerId: note.customerId,
                      customerCode: note.customerCode,
                    })
                  : setViewing(note)
              }
              onCopy={() => void copyNote(note)}
              onDuplicate={() =>
                void operate(
                  { action: "duplicateNote", id: note.id },
                  "Anotação duplicada com sucesso.",
                )
              }
              onDelete={() =>
                void operate(
                  { action: "deleteNote", id: note.id },
                  "Anotação excluída com sucesso.",
                )
              }
              onDragStart={(event) => {
                if (busy) return;
                event.dataTransfer.effectAllowed = "move";
                setDraggedId(note.id);
              }}
              onDragEnd={() => setDraggedId(null)}
              onDrop={() => void reorder(note.id)}
            />
          ))}
        </section>
      )}

      {viewing && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) =>
            event.currentTarget === event.target && setViewing(null)
          }
        >
          <section
            className="modal note-editor"
            role="dialog"
            aria-modal="true"
            aria-label="Visualizar anotação pública"
          >
            <header className="modal-head">
              <div>
                <span className="eyebrow">
                  ANOTAÇÃO PÚBLICA · {viewing.author}
                </span>
                <h2>{viewing.title}</h2>
              </div>
              <button
                className="icon-button"
                aria-label="Fechar"
                onClick={() => setViewing(null)}
              >
                <X size={20} />
              </button>
            </header>
            <div className="note-view-content">
              {viewing.content || "Sem conteúdo."}
            </div>
            <div className="form-actions">
              <button
                className="secondary-button"
                onClick={() => void copyNote(viewing)}
              >
                <Copy size={15} />
                {copiedId === viewing.id ? "Copiado" : "Copiar conteúdo"}
              </button>
              <button
                className="primary-button"
                onClick={() => setViewing(null)}
              >
                Fechar
              </button>
            </div>
          </section>
        </div>
      )}
      {editor && (
        <NoteEditor
          departments={module.departments}
          editor={editor}
          busy={busy}
          onClose={() => setEditor(null)}
          onSave={saveNote}
        />
      )}
    </>
  );
}

function NoteCard({
  note,
  busy,
  dragging,
  copied,
  movable,
  onEdit,
  onCopy,
  onDuplicate,
  onDelete,
  onDragStart,
  onDragEnd,
  onDrop,
}: {
  note: Note;
  busy: boolean;
  dragging: boolean;
  copied: boolean;
  movable: boolean;
  onEdit: () => void;
  onCopy: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onDragStart: (event: DragEvent<HTMLElement>) => void;
  onDragEnd: () => void;
  onDrop: () => void;
}) {
  const prevent = (event: DragEvent<HTMLElement>) => event.preventDefault();
  return (
    <article
      className={`note-tile${dragging ? " dragging" : ""}`}
      style={{ "--note-color": note.color } as CSSProperties}
      draggable={!busy && movable}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragOver={prevent}
      onDrop={onDrop}
    >
      <header>
        <i className="note-tile-color" aria-hidden="true" />
        <h2>{note.title}</h2>
        <div className="note-tile-actions">
          {movable && (
            <span
              className="note-tile-grip"
              title="Arraste o card para reorganizar"
              aria-hidden="true"
            >
              <GripVertical size={16} />
            </span>
          )}
          <button
            type="button"
            className={copied ? "copied" : undefined}
            onClick={onCopy}
            title={copied ? "Copiado" : "Copiar anotação"}
            aria-label={`${copied ? "Copiado" : "Copiar"}: ${note.title}`}
          >
            {copied ? <Check size={17} /> : <Copy size={17} />}
          </button>
          {note.canEdit && (
            <RecordOptionsMenu label="" name={`Opções de ${note.title}`}>
              <button type="button" onClick={onEdit}>
                <Pencil size={17} /> Editar
              </button>
              <button type="button" disabled={busy} onClick={onDuplicate}>
                <CopyPlus size={17} /> Duplicar
              </button>
              <button
                type="button"
                className="note-tile-delete"
                disabled={busy}
                onClick={onDelete}
              >
                <Trash2 size={17} /> Excluir
              </button>
            </RecordOptionsMenu>
          )}
        </div>
      </header>
      <button
        type="button"
        className="note-tile-body"
        onClick={onEdit}
        aria-label={`${note.canEdit ? "Editar" : "Abrir"} ${note.title}`}
      >
        <span>{note.content.trim() || "Sem conteúdo."}</span>
      </button>
      <footer>
        {note.visibility === "public" ? (
          <Users size={14} aria-hidden="true" />
        ) : (
          <Lock size={14} aria-hidden="true" />
        )}
        <span>
          {note.visibility === "public"
            ? `Pública · ${note.author}`
            : "Privada · só você vê"}
        </span>
        <time dateTime={note.updatedAt} title="Última atualização">
          {noteDate(note.updatedAt)}
        </time>
      </footer>
    </article>
  );
}

export function NoteEditor({
  editor,
  busy,
  onClose,
  onSave,
  departments = [],
}: {
  departments?: { id: string; name: string }[];
  editor: EditorState;
  busy: boolean;
  onClose: () => void;
  onSave: (payload: EditorState) => void;
}) {
  const [visibility, setVisibility] = useState(editor.visibility);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    onSave({
      ...editor,
      departmentId: String(form.get("departmentId") || "") || null,
      id: editor.id,
      title: String(form.get("title") ?? ""),
      content: String(form.get("content") ?? ""),
      color: String(form.get("color") ?? DEFAULT_COLOR),
      visibility: String(form.get("visibility") ?? "private") as
        "public" | "private",
    });
  };
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
    >
      <div
        className="modal note-editor"
        role="dialog"
        aria-modal="true"
        aria-label={editor.id ? "Editar anotação" : "Nova anotação"}
      >
        <div className="modal-head">
          <div>
            <span className="eyebrow">ANOTAÇÕES</span>
            <h2>{editor.id ? "Editar anotação" : "Nova anotação"}</h2>
            <p>
              Defina se o conteúdo será privado ou compartilhado com a equipe.
            </p>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Fechar">
            <X size={20} />
          </button>
        </div>
        <form className="form-grid" onSubmit={submit}>
          <label className="wide">
            Título *
            <input
              name="title"
              defaultValue={editor.title}
              required
              maxLength={240}
              autoFocus
              placeholder="Título da anotação"
            />
          </label>
          <label>
            Visibilidade
            <select
              name="visibility"
              value={visibility}
              onChange={(event) =>
                setVisibility(event.target.value as "public" | "private")
              }
            >
              <option value="private">Privada · somente eu</option>
              <option value="public">Pública · equipe</option>
            </select>
          </label>
          {visibility === "public" && (
            <label>
              Compartilhar com
              <select
                name="departmentId"
                defaultValue={editor.departmentId || ""}
              >
                <option value="">Todos os setores</option>
                {departments.map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="wide">
            Conteúdo
            <textarea
              name="content"
              defaultValue={editor.content}
              rows={7}
              placeholder="Escreva sua anotação..."
            />
          </label>
          <label className="wide note-color-field">
            Cor
            <div>
              <input
                name="color"
                type="color"
                defaultValue={editor.color}
                aria-label="Selecionar cor da anotação"
              />
              <span>
                <strong>Selecionar cor do cartão</strong>
                <small>
                  Escolha qualquer cor para identificar esta anotação.
                </small>
              </span>
            </div>
          </label>
          <div className="form-actions wide">
            <button type="button" onClick={onClose}>
              Cancelar
            </button>
            <button className="primary-button" type="submit" disabled={busy}>
              <Save size={16} />{" "}
              {busy
                ? "Salvando..."
                : editor.id
                  ? "Salvar alterações"
                  : "Criar anotação"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
