"use client";

import PaginatedItems from "@/app/PaginatedItems";

import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  ExternalLink,
  Globe2,
  Info,
  ListFilter,
  LockKeyhole,
  MessageSquareText,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Star,
  Trash2,
  Trophy,
  UsersRound,
  X,
} from "lucide-react";
import { FormEvent, useEffect, useState, type CSSProperties } from "react";

type WorkItem = {
  id: string;
  module: string;
  title: string;
  owner: string;
  team: string;
  description: string;
  version: number;
  created_at: string;
};
type Employee = {
  id: string;
  displayName: string;
  departmentId: string | null;
  departmentName: string;
  departmentIds: string[];
  departmentNames: string[];
  photoDataUrl?: string;
  active: boolean;
};
type Department = { id: string; name: string; active: boolean };
type OperationResult = { id?: string } | false;
type Question = {
  id: string;
  text: string;
  type: "text" | "rating" | "choice";
  required: boolean;
  options: string[];
};
type Assignment = {
  employeeId: string;
  employeeName: string;
  token: string;
  active?: boolean;
};
type ResponseRow = {
  id: string;
  token: string;
  employeeId: string;
  employeeName: string;
  respondentName: string;
  submittedAt: string;
  ipAddress?: string;
  userAgent?: string;
  answers: Record<string, string>;
};
type Survey = {
  kind: "satisfactionSurvey";
  name: string;
  sectorId: string;
  sectorName: string;
  active: boolean;
  questions: Question[];
  assignments: Assignment[];
  responses: ResponseRow[];
  createdBy: string;
  groupId?: string;
  groupName?: string;
};
type ResultTab =
  "overview" | "answers" | "charts" | "ranking" | "comments" | "audit";

const parse = (value: string) => {
  try {
    const item = JSON.parse(value) as Survey;
    return item.kind === "satisfactionSurvey"
      ? {
          ...item,
          questions: item.questions ?? [],
          assignments: item.assignments ?? [],
          responses: (item.responses ?? []).map((response) => ({
            ...response,
            answers: response.answers ?? {},
          })),
        }
      : null;
  } catch {
    return null;
  }
};
const id = () => crypto.randomUUID();
const stamp = (value: string) =>
  new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
const linkFor = (token: string) => `${window.location.origin}/?survey=${token}`;
const initials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
const ratings = (survey: Survey, responses: ResponseRow[]) =>
  responses.flatMap((response) =>
    survey.questions
      .filter((question) => question.type === "rating")
      .map((question) => Number(response.answers[question.id]))
      .filter((value) => Number.isFinite(value) && value > 0),
  );
const average = (values: number[]) =>
  values.length
    ? values.reduce((sum, value) => sum + value, 0) / values.length
    : 0;
const sectorEmployees = (
  employees: Employee[],
  sectorId: string,
  sectorName: string,
) =>
  employees.filter(
    (employee) =>
      employee.active &&
      (employee.departmentId === sectorId ||
        employee.departmentIds?.includes(sectorId) ||
        employee.departmentName === sectorName ||
        employee.departmentNames?.includes(sectorName)),
  );
const syncSectorAssignments = (survey: Survey, employees: Employee[]) => {
  const members = sectorEmployees(
    employees,
    survey.sectorId,
    survey.sectorName,
  );
  const current = new Map(
    survey.assignments.map((assignment) => [assignment.employeeId, assignment]),
  );
  const memberIds = new Set(members.map((employee) => employee.id));
  const activeAssignments = members.map((employee) => {
    const existing = current.get(employee.id);
    return existing
      ? { ...existing, employeeName: employee.displayName, active: true }
      : {
          employeeId: employee.id,
          employeeName: employee.displayName,
          token: id(),
          active: true,
        };
  });
  const historical = survey.assignments
    .filter(
      (assignment) =>
        !memberIds.has(assignment.employeeId) &&
        survey.responses.some(
          (response) => response.employeeId === assignment.employeeId,
        ),
    )
    .map((assignment) => ({ ...assignment, active: false }));
  return {
    ...survey,
    groupId: undefined,
    groupName: undefined,
    assignments: [...activeAssignments, ...historical],
  };
};

export default function SatisfactionSurveysModule({
  items,
  employees,
  departments,
  currentUser,
  busy,
  canEdit,
  operate,
}: {
  items: WorkItem[];
  employees: Employee[];
  departments: Department[];
  currentUser: { displayName: string };
  busy: boolean;
  canEdit: boolean;
  operate: (
    payload: Record<string, unknown>,
    success: string,
  ) => Promise<OperationResult>;
}) {
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<WorkItem | null>(null);
  const [open, setOpen] = useState<WorkItem | null>(null);
  const surveys = items
    .filter((item) => item.module === "surveys")
    .map((item) => ({ item, survey: parse(item.description) }))
    .filter((entry): entry is { item: WorkItem; survey: Survey } =>
      Boolean(entry.survey),
    );
  const copy = async (token: string) =>
    navigator.clipboard?.writeText(linkFor(token));
  return (
    <section className="surveys-module">
      <header className="module-page-header">
        <div className="module-page-title">
          <span className="module-page-title-icon">
            <ClipboardCheck />
          </span>
          <span className="module-page-copy">
            <span className="eyebrow">ADMINISTRAÇÃO · EXPERIÊNCIA</span>
            <h1>Pesquisa de satisfação</h1>
            <p>
              Crie pesquisas por setor, distribua links individuais e acompanhe
              os resultados por colaborador.
            </p>
          </span>
        </div>
        {canEdit && (
          <button
            className="primary-button"
            type="button"
            onClick={() => setCreating(true)}
          >
            <Plus />
            Nova pesquisa
          </button>
        )}
      </header>
      <section className="survey-summary">
        <article>
          <ClipboardCheck />
          <span>
            <small>Pesquisas criadas</small>
            <strong>{surveys.length}</strong>
          </span>
        </article>
        <article>
          <ExternalLink />
          <span>
            <small>Links individuais</small>
            <strong>
              {surveys.reduce(
                (sum, entry) => sum + entry.survey.assignments.length,
                0,
              )}
            </strong>
          </span>
        </article>
        <article>
          <BarChart3 />
          <span>
            <small>Respostas recebidas</small>
            <strong>
              {surveys.reduce(
                (sum, entry) => sum + entry.survey.responses.length,
                0,
              )}
            </strong>
          </span>
        </article>
      </section>
      <section className="survey-grid">
        {surveys.length === 0 ? (
          <div className="survey-empty">
            <ClipboardCheck />
            <strong>Nenhuma pesquisa criada</strong>
            <p>Crie a pesquisa, vincule o setor e monte as perguntas.</p>
          </div>
        ) : (
          <PaginatedItems mode="cards" label="registros de satisfação">
            {surveys.map(({ item, survey }) => (
              <article key={item.id}>
                <header>
                  <span>
                    <small>{survey.sectorName}</small>
                    <h2>{survey.name}</h2>
                  </span>
                  <b className={survey.active ? "active" : "inactive"}>
                    {survey.active ? "Ativa" : "Inativa"}
                  </b>
                </header>
                <div>
                  <span>
                    <strong>{survey.questions.length}</strong>
                    <small>perguntas</small>
                  </span>
                  <span>
                    <strong>
                      {
                        survey.assignments.filter(
                          (entry) => entry.active !== false,
                        ).length
                      }
                    </strong>
                    <small>links ativos</small>
                  </span>
                  <span>
                    <strong>{survey.responses.length}</strong>
                    <small>respostas</small>
                  </span>
                </div>
                <footer>
                  <button type="button" onClick={() => setOpen(item)}>
                    Links e respostas <ExternalLink />
                  </button>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => setEditing(item)}
                      aria-label="Editar pesquisa"
                      title="Editar pesquisa"
                    >
                      <Pencil />
                    </button>
                  )}
                  {canEdit && (
                    <button
                      type="button"
                      className="delete"
                      onClick={() =>
                        void operate(
                          { action: "deleteWorkItem", id: item.id },
                          "Pesquisa excluída.",
                        )
                      }
                    >
                      <Trash2 />
                    </button>
                  )}
                </footer>
              </article>
            ))}
          </PaginatedItems>
        )}
      </section>
      {creating && (
        <SurveyBuilder
          employees={employees}
          departments={departments}
          currentUser={currentUser}
          busy={busy}
          onClose={() => setCreating(false)}
          onSave={async (survey) => {
            const result = await operate(
              {
                action: "createWorkItem",
                module: "surveys",
                recordType: "Pesquisa de satisfação",
                title: survey.name,
                customerName: "",
                owner: currentUser.displayName,
                team: survey.sectorName,
                status: "Ativa",
                priority: "P3",
                amountCents: 0,
                description: JSON.stringify(survey),
              },
              "Pesquisa criada e links individuais gerados para o setor.",
            );
            if (result) setCreating(false);
          }}
        />
      )}
      {editing && canEdit && (
        <SurveyBuilder
          initial={parse(editing.description)!}
          employees={employees}
          departments={departments}
          currentUser={currentUser}
          busy={busy}
          onClose={() => setEditing(null)}
          onSave={async (survey) => {
            const result = await operate(
              {
                action: "updateWorkItem",
                requireConfirmation: true,
                id: editing.id,
                title: survey.name,
                owner: editing.owner,
                amountCents: 0,
                version: editing.version,
                description: JSON.stringify(survey),
              },
              "Pesquisa atualizada.",
            );
            if (result) setEditing(null);
          }}
        />
      )}
      {open && (
        <SurveyDetail
          survey={parse(open.description)!}
          employees={employees}
          canEdit={canEdit}
          busy={busy}
          onClose={() => setOpen(null)}
          onCopy={copy}
          onSave={async (survey) => {
            const result = await operate(
              {
                action: "updateWorkItem",
                id: open.id,
                title: open.title,
                owner: open.owner,
                amountCents: 0,
                version: open.version,
                description: JSON.stringify(survey),
              },
              "Pesquisa atualizada.",
            );
            if (result)
              setOpen((current) =>
                current
                  ? {
                      ...current,
                      description: JSON.stringify(survey),
                      version: current.version + 1,
                    }
                  : current,
              );
          }}
        />
      )}
    </section>
  );
}

function SurveyBuilder({
  employees,
  departments,
  currentUser,
  busy,
  onClose,
  onSave,
  initial,
}: {
  employees: Employee[];
  departments: Department[];
  currentUser: { displayName: string };
  busy: boolean;
  onClose: () => void;
  onSave: (survey: Survey) => Promise<void>;
  initial?: Survey;
}) {
  const [questions, setQuestions] = useState<Question[]>(
    initial?.questions ?? [
      { id: id(), text: "", type: "rating", required: true, options: [] },
    ],
  );
  const [sectorId, setSectorId] = useState(initial?.sectorId ?? "");
  const selectedSector = departments.find(
    (department) => department.id === sectorId,
  );
  const selectedMembers = selectedSector
    ? sectorEmployees(employees, sectorId, selectedSector.name)
    : [];
  const update = (questionId: string, patch: Partial<Question>) =>
    setQuestions((current) =>
      current.map((question) =>
        question.id === questionId ? { ...question, ...patch } : question,
      ),
    );
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const sector = departments.find((entry) => entry.id === sectorId);
    if (
      !sector ||
      questions.some((question) => !question.text.trim()) ||
      selectedMembers.length === 0
    )
      return;
    const assignments = selectedMembers.map(
      (employee) =>
        initial?.assignments.find(
          (entry) => entry.employeeId === employee.id,
        ) ?? {
          employeeId: employee.id,
          employeeName: employee.displayName,
          token: id(),
          active: true,
        },
    );
    void onSave({
      kind: "satisfactionSurvey",
      name: String(form.get("name")),
      sectorId,
      sectorName: sector.name,
      active: initial?.active ?? true,
      questions,
      assignments,
      responses: initial?.responses ?? [],
      createdBy: initial?.createdBy ?? currentUser.displayName,
    });
  };
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
    >
      <section className="modal survey-builder">
        <header className="modal-head">
          <div>
            <span className="eyebrow">CONSTRUTOR DE PESQUISA</span>
            <h2>
              {initial
                ? "Editar pesquisa de satisfação"
                : "Nova pesquisa de satisfação"}
            </h2>
            <p>
              Cada colaborador ativo vinculado ao setor receberá um link público
              exclusivo.
            </p>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            aria-label="Fechar"
          >
            <X />
          </button>
        </header>
        <form onSubmit={submit}>
          <div className="survey-builder-body">
            <div className="form-grid">
              <label className="wide">
                Nome da pesquisa *
                <input name="name" required defaultValue={initial?.name} />
              </label>
              <label className="wide">
                Setor vinculado *
                <select
                  name="sectorId"
                  required
                  value={sectorId}
                  onChange={(event) => setSectorId(event.target.value)}
                >
                  <option value="">Selecionar setor</option>
                  {departments
                    .filter((entry) => entry.active)
                    .map((entry) => (
                      <option value={entry.id} key={entry.id}>
                        {entry.name}
                      </option>
                    ))}
                </select>
              </label>
            </div>
            <section
              className={`survey-group-preview ${sectorId && selectedMembers.length === 0 ? "empty" : ""}`}
            >
              <UsersRound />
              <span>
                <strong>
                  {sectorId
                    ? `${selectedMembers.length} colaborador(es) receberão links individuais`
                    : "Selecione o setor responsável pela pesquisa"}
                </strong>
                <small>
                  {selectedSector
                    ? selectedMembers.length
                      ? selectedMembers
                          .map((employee) => employee.displayName)
                          .join(" · ")
                      : "Este setor ainda não possui colaboradores ativos vinculados."
                    : "Os links serão criados automaticamente e identificados por colaborador."}
                </small>
              </span>
            </section>
            <section className="survey-question-list">
              <header>
                <strong>Perguntas</strong>
                <button
                  type="button"
                  onClick={() =>
                    setQuestions((current) => [
                      ...current,
                      {
                        id: id(),
                        text: "",
                        type: "text",
                        required: false,
                        options: [],
                      },
                    ])
                  }
                >
                  <Plus />
                  Adicionar pergunta
                </button>
              </header>
              {questions.map((question, index) => (
                <article key={question.id}>
                  <b>{index + 1}</b>
                  <input
                    value={question.text}
                    onChange={(event) =>
                      update(question.id, { text: event.target.value })
                    }
                    placeholder="Digite a pergunta"
                  />
                  <select
                    value={question.type}
                    onChange={(event) =>
                      update(question.id, {
                        type: event.target.value as Question["type"],
                      })
                    }
                  >
                    <option value="rating">Nota de 1 a 5</option>
                    <option value="text">Resposta em texto</option>
                    <option value="choice">Múltipla escolha</option>
                  </select>
                  {question.type === "choice" && (
                    <input
                      value={question.options.join(", ")}
                      onChange={(event) =>
                        update(question.id, {
                          options: event.target.value
                            .split(",")
                            .map((value) => value.trim())
                            .filter(Boolean),
                        })
                      }
                      placeholder="Opções separadas por vírgula"
                    />
                  )}
                  <label>
                    <input
                      type="checkbox"
                      checked={question.required}
                      onChange={(event) =>
                        update(question.id, { required: event.target.checked })
                      }
                    />
                    Obrigatória
                  </label>
                  <button
                    type="button"
                    disabled={questions.length === 1}
                    onClick={() =>
                      setQuestions((current) =>
                        current.filter((entry) => entry.id !== question.id),
                      )
                    }
                  >
                    <Trash2 />
                  </button>
                </article>
              ))}
            </section>
          </div>
          <footer className="form-actions">
            <button type="button" onClick={onClose}>
              Cancelar
            </button>
            <button
              className="primary-button"
              disabled={busy || !sectorId || selectedMembers.length === 0}
            >
              <Save />
              {initial ? "Salvar pesquisa" : "Criar pesquisa e links"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}

function SurveyDetail({
  survey,
  employees,
  canEdit,
  busy,
  onClose,
  onCopy,
  onSave,
}: {
  survey: Survey;
  employees: Employee[];
  canEdit: boolean;
  busy: boolean;
  onClose: () => void;
  onCopy: (token: string) => void;
  onSave: (survey: Survey) => Promise<void>;
}) {
  const [selectedToken, setSelectedToken] = useState("");
  const [analysisToken, setAnalysisToken] = useState("");
  const [tab, setTab] = useState<ResultTab>("overview");
  const [ipQuery, setIpQuery] = useState("");
  const assignment = survey.assignments.find(
    (entry) => entry.token === selectedToken,
  );
  const responses = assignment
    ? survey.responses.filter((response) => response.token === assignment.token)
    : [];
  const score = average(ratings(survey, responses));
  const allRanking = survey.assignments
    .map((entry) => {
      const list = survey.responses.filter(
        (response) => response.token === entry.token,
      );
      return {
        entry,
        count: list.length,
        score: average(ratings(survey, list)),
      };
    })
    .sort((a, b) => b.score - a.score || b.count - a.count);
  const employeePhoto = (employeeId: string) =>
    employees.find((employee) => employee.id === employeeId)?.photoDataUrl;
  const comments = responses.flatMap((response) =>
    survey.questions
      .filter(
        (question) =>
          question.type === "text" && response.answers[question.id]?.trim(),
      )
      .map((question) => ({
        response,
        question,
        text: response.answers[question.id],
      })),
  );
  const filteredAudit = responses.filter(
    (response) =>
      !ipQuery.trim() ||
      (response.ipAddress ?? "Não identificado").includes(ipQuery.trim()),
  );
  const distribution = [1, 2, 3, 4, 5].map((value) => ({
    value,
    count: ratings(survey, responses).filter((entry) => entry === value).length,
  }));
  const synchronized = syncSectorAssignments(survey, employees);
  const sectorOutdated =
    Boolean(survey.groupId) ||
    JSON.stringify(synchronized.assignments) !==
      JSON.stringify(survey.assignments);
  const activeAssignments = survey.assignments.filter(
    (entry) => entry.active !== false,
  );
  if (!assignment)
    return (
      <div className="drawer-backdrop survey-workspace-backdrop">
        <aside
          className="drawer survey-detail"
          role="dialog"
          aria-modal="true"
          aria-label={survey.name}
        >
          <header className="drawer-head">
            <div>
              <span className="eyebrow">PESQUISA · {survey.sectorName}</span>
              <h2>{survey.name}</h2>
              <p>
                {survey.responses.length} resposta(s) ·{" "}
                {activeAssignments.length} link(s) individual(is)
              </p>
            </div>
            <button
              type="button"
              className="icon-button"
              onClick={onClose}
              aria-label="Fechar"
            >
              <X />
            </button>
          </header>
          <div className="survey-detail-body">
            <div className="survey-detail-title">
              <div>
                <span className="eyebrow">COLABORADORES DO SETOR</span>
                <h3>Links individuais da pesquisa</h3>
              </div>
              <span className="survey-detail-actions">
                {canEdit && sectorOutdated && (
                  <button
                    type="button"
                    className="primary-button"
                    disabled={busy}
                    onClick={() => void onSave(synchronized)}
                  >
                    <RefreshCw />
                    Atualizar colaboradores
                  </button>
                )}
                {canEdit && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void onSave({ ...survey, active: !survey.active })
                    }
                  >
                    {survey.active ? "Desativar pesquisa" : "Ativar pesquisa"}
                  </button>
                )}
              </span>
            </div>
            <section
              className={`survey-sync-status ${sectorOutdated ? "warning" : ""}`}
            >
              <UsersRound />
              <span>
                <strong>{survey.sectorName}</strong>
                <small>
                  {sectorOutdated
                    ? "O cadastro do setor mudou. Atualize para gerar os links dos colaboradores atuais."
                    : "Todos os colaboradores ativos deste setor possuem um link individual."}
                </small>
              </span>
            </section>
            <section className="survey-analysis-selector">
              <div>
                <BarChart3 />
                <span>
                  <strong>Analisar respostas</strong>
                  <small>
                    Escolha um colaborador para abrir métricas, gráficos,
                    ranking, comentários e auditoria.
                  </small>
                </span>
              </div>
              <select
                value={analysisToken}
                onChange={(event) => setAnalysisToken(event.target.value)}
              >
                <option value="">Selecionar colaborador</option>
                {activeAssignments.map((entry) => (
                  <option key={entry.token} value={entry.token}>
                    {entry.employeeName} ·{" "}
                    {
                      survey.responses.filter(
                        (response) => response.token === entry.token,
                      ).length
                    }{" "}
                    resposta(s)
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="primary-button"
                disabled={!analysisToken}
                onClick={() => {
                  setSelectedToken(analysisToken);
                  setTab("overview");
                }}
              >
                Analisar respostas
              </button>
            </section>
            <section className="survey-employee-grid">
              {
                <PaginatedItems mode="cards" label="registros de satisfação">
                  {survey.assignments.map((entry) => {
                    const list = survey.responses.filter(
                      (response) => response.token === entry.token,
                    );
                    const employeeScore = average(ratings(survey, list));
                    const photo = employeePhoto(entry.employeeId);
                    return (
                      <article
                        key={entry.token}
                        className={entry.active === false ? "historical" : ""}
                      >
                        <header>
                          <span
                            className={`survey-avatar ${photo ? "has-photo" : ""}`}
                            style={
                              photo
                                ? { backgroundImage: `url("${photo}")` }
                                : undefined
                            }
                          >
                            {!photo && initials(entry.employeeName)}
                          </span>
                          <span>
                            <strong>{entry.employeeName}</strong>
                            <small>
                              {entry.active === false ? "Histórico · " : ""}
                              /pesquisa/{entry.token.slice(0, 8)}
                            </small>
                          </span>
                          <CheckCircle2 />
                        </header>
                        <div>
                          <span>
                            <strong>{list.length}</strong>
                            <small>respostas</small>
                          </span>
                          <span>
                            <strong>{employeeScore.toFixed(1)}</strong>
                            <small>nota média</small>
                          </span>
                        </div>
                        <button
                          type="button"
                          className="survey-link"
                          disabled={entry.active === false}
                          onClick={() => onCopy(entry.token)}
                        >
                          <ExternalLink />
                          pesquisa/{entry.token.slice(0, 8)}
                          <Copy />
                        </button>
                        <footer>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedToken(entry.token);
                              setTab("overview");
                            }}
                          >
                            <BarChart3 />
                            Analisar respostas
                          </button>
                        </footer>
                      </article>
                    );
                  })}
                </PaginatedItems>
              }
            </section>
          </div>
        </aside>
      </div>
    );
  return (
    <div className="drawer-backdrop survey-workspace-backdrop">
      <aside
        className="drawer survey-results"
        role="dialog"
        aria-modal="true"
        aria-label={`Resultados de ${assignment.employeeName}`}
      >
        <header className="drawer-head">
          <div>
            <button
              type="button"
              className="survey-back"
              onClick={() => setSelectedToken("")}
            >
              ←
            </button>
            <span>
              <h2>Resultados — {assignment.employeeName}</h2>
              <p>
                /pesquisa/{assignment.token.slice(0, 8)} · {responses.length}{" "}
                resposta(s)
              </p>
            </span>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            aria-label="Fechar"
          >
            <X />
          </button>
        </header>
        <nav className="survey-result-tabs">
          <button
            className={tab === "overview" ? "active" : ""}
            onClick={() => setTab("overview")}
          >
            <BarChart3 />
            Visão geral
          </button>
          <button
            className={tab === "answers" ? "active" : ""}
            onClick={() => setTab("answers")}
          >
            <ClipboardCheck />
            Respostas
          </button>
          <button
            className={tab === "charts" ? "active" : ""}
            onClick={() => setTab("charts")}
          >
            <RefreshCw />
            Gráficos
          </button>
          <button
            className={tab === "ranking" ? "active" : ""}
            onClick={() => setTab("ranking")}
          >
            <Trophy />
            Ranking
          </button>
          <button
            className={tab === "comments" ? "active" : ""}
            onClick={() => setTab("comments")}
          >
            <MessageSquareText />
            Comentários
          </button>
          <button
            className={tab === "audit" ? "active" : ""}
            onClick={() => setTab("audit")}
          >
            <Globe2 />
            Auditoria de IP
          </button>
        </nav>
        <div className="survey-results-body">
          {tab === "overview" && (
            <>
              <section className="survey-result-kpis">
                <article>
                  <Star />
                  <strong>{responses.length}</strong>
                  <small>Total de avaliações</small>
                </article>
                <article>
                  <Trophy />
                  <strong>{score.toFixed(1)}</strong>
                  <small>Média de avaliação (1–5)</small>
                </article>
                <article>
                  <UsersRound />
                  <strong>
                    {
                      new Set(
                        responses
                          .map((response) => response.ipAddress)
                          .filter(Boolean),
                      ).size
                    }
                  </strong>
                  <small>IPs únicos</small>
                </article>
                <article>
                  <span
                    className="survey-gauge"
                    style={
                      { "--score": `${(score / 5) * 100}%` } as CSSProperties
                    }
                  >
                    <b>{Math.round((score / 5) * 100)}%</b>
                  </span>
                  <small>Score geral</small>
                </article>
              </section>
              <section className="survey-distribution">
                <header>
                  <BarChart3 />
                  <strong>Distribuição das avaliações</strong>
                </header>
                {distribution
                  .slice()
                  .reverse()
                  .map((entry) => (
                    <div key={entry.value}>
                      <span>{entry.value} estrela(s)</span>
                      <i>
                        <b
                          style={{
                            width: `${responses.length ? (entry.count / responses.length) * 100 : 0}%`,
                          }}
                        />
                      </i>
                      <strong>{entry.count}</strong>
                    </div>
                  ))}
              </section>
            </>
          )}
          {tab === "answers" && (
            <section className="survey-answers">
              {responses.length === 0 ? (
                <div className="survey-no-response">
                  <ClipboardCheck />
                  <p>Nenhuma resposta recebida para este colaborador.</p>
                </div>
              ) : (
                <PaginatedItems label="registros de satisfação">
                  {responses
                    .slice()
                    .reverse()
                    .map((response, responseIndex) => (
                      <article key={response.id}>
                        <header>
                          <strong>
                            Resposta {responses.length - responseIndex}
                          </strong>
                          <time>{stamp(response.submittedAt)}</time>
                        </header>
                        {survey.questions.map((question) => (
                          <div key={question.id}>
                            <small>{question.text}</small>
                            <p>
                              {response.answers[question.id] ||
                                "Não respondida"}
                            </p>
                          </div>
                        ))}
                      </article>
                    ))}
                </PaginatedItems>
              )}
            </section>
          )}
          {tab === "charts" && (
            <section className="survey-chart-grid">
              <article>
                <header>
                  <strong>Composição</strong>
                  <small>Proporção de avaliações recebidas</small>
                </header>
                <div
                  className="survey-donut"
                  style={
                    {
                      "--positive": `${responses.length ? (distribution.filter((entry) => entry.value >= 4).reduce((sum, entry) => sum + entry.count, 0) / responses.length) * 360 : 0}deg`,
                    } as CSSProperties
                  }
                >
                  <span>
                    <strong>{score.toFixed(1)}</strong>
                    <small>média</small>
                  </span>
                </div>
                <footer>
                  <span className="good">● Ótimo</span>
                  <span className="mid">● Bom</span>
                  <span className="bad">● Ruim</span>
                </footer>
              </article>
              <article>
                <header>
                  <strong>Evolução das respostas</strong>
                  <small>Últimas avaliações em ordem cronológica</small>
                </header>
                <div className="survey-trend">
                  {responses.slice(-12).map((response, index) => {
                    const value = average(ratings(survey, [response]));
                    return (
                      <span
                        key={response.id}
                        style={{ height: `${Math.max(8, (value / 5) * 100)}%` }}
                        title={`${index + 1}ª resposta · ${value.toFixed(1)}`}
                      >
                        <i />
                      </span>
                    );
                  })}
                </div>
              </article>
            </section>
          )}
          {tab === "ranking" && (
            <section className="survey-ranking">
              <header>
                <span>Posição</span>
                <span>Colaborador</span>
                <span>Respostas</span>
                <span>Nota média</span>
              </header>
              {
                <PaginatedItems label="registros de satisfação">
                  {allRanking.map((row, index) => (
                    <article
                      key={row.entry.token}
                      className={
                        row.entry.token === assignment.token ? "selected" : ""
                      }
                    >
                      <b>{index + 1}º</b>
                      <span>{row.entry.employeeName}</span>
                      <strong>{row.count}</strong>
                      <em>{row.score.toFixed(1)}</em>
                    </article>
                  ))}
                </PaginatedItems>
              }
            </section>
          )}
          {tab === "comments" && (
            <section className="survey-comments">
              {comments.length === 0 ? (
                <div className="survey-no-response">
                  <MessageSquareText />
                  <p>Nenhum comentário textual recebido.</p>
                </div>
              ) : (
                <PaginatedItems label="registros de satisfação">
                  {comments
                    .slice()
                    .reverse()
                    .map(({ response, question, text }) => (
                      <article key={`${response.id}-${question.id}`}>
                        <header>
                          <strong>
                            {response.respondentName ||
                              `ID ${response.id.slice(0, 6)}`}
                          </strong>
                          <span>
                            <b>{stamp(response.submittedAt)}</b>
                          </span>
                        </header>
                        <small>{question.text}</small>
                        <p>{text}</p>
                      </article>
                    ))}
                </PaginatedItems>
              )}
            </section>
          )}
          {tab === "audit" && (
            <section className="survey-audit">
              <header>
                <label>
                  <ListFilter />
                  <input
                    value={ipQuery}
                    onChange={(event) => setIpQuery(event.target.value)}
                    placeholder="Filtrar por IP..."
                  />
                </label>
                <strong>{filteredAudit.length} registro(s)</strong>
              </header>
              {
                <PaginatedItems label="registros de satisfação">
                  {filteredAudit.map((response) => (
                    <article key={response.id}>
                      <Globe2 />
                      <span>
                        <strong>
                          {response.ipAddress || "Não identificado"}
                        </strong>
                        <small>
                          {response.respondentName || "Respondente anônimo"} ·{" "}
                          {stamp(response.submittedAt)}
                        </small>
                      </span>
                      <em>
                        {response.userAgent
                          ? response.userAgent.slice(0, 55)
                          : "Navegador não informado"}
                      </em>
                    </article>
                  ))}
                </PaginatedItems>
              }
            </section>
          )}
        </div>
      </aside>
    </div>
  );
}

function PublicSurveyBrand() {
  return (
    <div className="external-experience-brand public-survey-brand">
      <span>D</span>
      <strong>Dontus</strong>
      <small>Gestão Odontológica</small>
    </div>
  );
}

export function PublicSurveyResponsePage({ token }: { token: string }) {
  const [survey, setSurvey] = useState<{
    name: string;
    sectorName: string;
    collaboratorName: string;
    questions: Question[];
  } | null>(null);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  useEffect(() => {
    void fetch(`/api/public-surveys/${encodeURIComponent(token)}`, {
      cache: "no-store",
    })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok)
          throw new Error(body.detail || "Pesquisa não encontrada.");
        setSurvey({
          ...body,
          questions: Array.isArray(body.questions) ? body.questions : [],
        });
      })
      .catch((caught) =>
        setError(
          caught instanceof Error ? caught.message : "Pesquisa indisponível.",
        ),
      );
  }, [token]);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!survey) return;
    const form = new FormData(event.currentTarget);
    const answers = Object.fromEntries(
      survey.questions.map((question) => [
        question.id,
        String(form.get(question.id) ?? ""),
      ]),
    );
    const response = await fetch(
      `/api/public-surveys/${encodeURIComponent(token)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers }),
      },
    );
    if (response.ok) setSent(true);
    else setError((await response.json()).detail || "Não foi possível enviar.");
  };
  if (error)
    return (
      <main className="external-experience-page public-survey-page">
        <PublicSurveyBrand />
        <section className="external-experience-card public-survey-state">
          <X />
          <h1>Pesquisa indisponível</h1>
          <p>{error}</p>
        </section>
      </main>
    );
  if (!survey)
    return (
      <main className="external-experience-page public-survey-page">
        <PublicSurveyBrand />
        <section className="external-experience-card public-survey-state">
          <p>Carregando pesquisa...</p>
        </section>
      </main>
    );
  if (sent)
    return (
      <main className="external-experience-page public-survey-page">
        <PublicSurveyBrand />
        <section className="external-experience-card public-survey-state">
          <CheckCircle2 />
          <h1>Resposta enviada!</h1>
          <p>Obrigado por compartilhar sua experiência com a Dontus.</p>
        </section>
      </main>
    );
  return (
    <main className="external-experience-page public-survey-page">
      <PublicSurveyBrand />
      <form className="external-experience-card" onSubmit={submit}>
        <header>
          <span className="external-experience-icon survey">
            <ClipboardCheck />
          </span>
          <span>
            <small>
              PESQUISA DONTUS <i /> {survey.sectorName}
            </small>
            <h1>{survey.name}</h1>
            <p>Atendimento vinculado a {survey.collaboratorName}.</p>
          </span>
        </header>
        <div className="public-survey-intro">
          <Info />
          <span>
            <strong>Sua opinião faz a diferença.</strong>
            <small>
              Leva menos de dois minutos e ajuda nossa equipe a evoluir
              continuamente.
            </small>
          </span>
        </div>
        {survey.questions.map((question) => (
          <label className="public-survey-question" key={question.id}>
            <span className="public-survey-question-title">
              {question.text}
            </span>
            {question.required && (
              <small className="public-survey-required">
                Resposta obrigatória
              </small>
            )}
            {question.type === "text" ? (
              <textarea
                name={question.id}
                required={question.required}
                rows={3}
                placeholder="Compartilhe sua opinião sobre o atendimento..."
              />
            ) : question.type === "rating" ? (
              <select
                name={question.id}
                required={question.required}
                defaultValue=""
              >
                <option value="">Selecione uma nota</option>
                {[1, 2, 3, 4, 5].map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            ) : (
              <select
                name={question.id}
                required={question.required}
                defaultValue=""
              >
                <option value="">Selecione</option>
                {question.options.map((option, index) => (
                  <option key={`${option}-${index}`} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            )}
          </label>
        ))}
        <button className="public-gradient-button">
          Enviar respostas <ArrowRight />
        </button>
        <footer>
          <LockKeyhole /> Seus dados são tratados com segurança pela Dontus.
        </footer>
      </form>
    </main>
  );
}
