import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  cardMovedMessage,
  isTaskClientNotice,
  priorityNotice,
  splitNoticeMessage,
  taskStatusNotice,
  TASK_QUICK_NOTICE_DURATION_MS,
  unseenPriorityNotifications,
  versionCompletionNotice,
} from "../lib/task-quick-notice.ts";

const board = {
  statuses: [
    { id: "open", name: "Pendente", isFinal: false },
    { id: "done", name: "Resolvida", isFinal: true },
    { id: "cancelled", name: "Cancelada", isFinal: true },
  ],
  tasks: [
    { id: "a", title: "Ajustar agenda", completedAt: null, cancelled: false },
    { id: "b", title: "Já pronta", completedAt: "2026-12-01T12:00:00Z" },
  ],
};
const change = (taskId, statusId) => ({
  action: "changeTaskStatus",
  taskId,
  statusId,
});

test("só a conclusão de uma tarefa aberta mostra o aviso com o nome dela", () => {
  assert.deepEqual(taskStatusNotice(change("a", "done"), board), {
    kind: "completed",
    heading: "Tarefa concluída",
    detail: "Ajustar agenda",
  });
  assert.equal(taskStatusNotice(change("a", "open"), board), undefined);
  assert.equal(taskStatusNotice(change("a", "cancelled"), board), undefined);
  assert.equal(taskStatusNotice(change("b", "done"), board), undefined);
  assert.equal(taskStatusNotice(change("x", "done"), board), undefined);
  assert.equal(taskStatusNotice(change("a", "done"), null), undefined);
});

test("retomar uma tarefa concluída mostra o aviso com o nome dela", () => {
  assert.deepEqual(taskStatusNotice(change("b", "open"), board), {
    kind: "resumed",
    heading: "Tarefa retomada",
    detail: "Já pronta",
  });
});

test("mover um card mostra a etapa no título e o nome do card embaixo", () => {
  assert.deepEqual(
    splitNoticeMessage(cardMovedMessage("Clínica Aurora", "Em andamento")),
    { heading: "Movido para Em andamento", detail: "Clínica Aurora" },
  );
  assert.deepEqual(splitNoticeMessage("Prioridade atualizada."), {
    heading: "Prioridade atualizada.",
    detail: "",
  });
});

test("concluir a versão gera um aviso só, com a quantidade", () => {
  assert.equal(versionCompletionNotice(1).detail, "1 tarefa concluída");
  assert.equal(versionCompletionNotice(4).detail, "4 tarefas concluídas");
});

test("a prioridade aparece uma vez e vários pedidos viram um aviso", () => {
  const request = (id, extra = {}) => ({
    id,
    eventType: "priority_requested",
    message: `Tarefa com prioridade: T26000${id} · Tarefa ${id}`,
    read: false,
    ...extra,
  });
  const incoming = unseenPriorityNotifications(
    [
      request("1"),
      request("2"),
      request("3", { read: true }),
      request("4", { eventType: "assigned" }),
    ],
    new Set(["2"]),
  );
  assert.deepEqual(
    incoming.map((entry) => entry.id),
    ["1"],
  );
  assert.equal(priorityNotice(incoming).detail, "T260001 · Tarefa 1");
  assert.equal(
    priorityNotice([request("1"), request("2")]).detail,
    "2 tarefas aguardando você",
  );
  assert.equal(priorityNotice([]), undefined);
});

test("avisos antigos de tarefa não abrem popup e os da empresa continuam", () => {
  assert.equal(
    isTaskClientNotice({
      title: "Avisar o cliente · T260091",
      body: "Informe a solução.\n\n[TASK_LINK:/?mod=tasks&task=1]",
    }),
    true,
  );
  assert.equal(
    isTaskClientNotice({ title: "Reunião geral", body: "Às 10h" }),
    false,
  );
});

test("a animação dura o mesmo tempo do aviso e não bloqueia a tela", async () => {
  const css = await readFile(
    new URL("../app/task-quick-notice.css", import.meta.url),
    "utf8",
  );
  assert.equal(TASK_QUICK_NOTICE_DURATION_MS, 3000);
  assert.match(css, /animation: task-quick-notice 3s/);
  assert.match(css, /pointer-events: none/);
});
