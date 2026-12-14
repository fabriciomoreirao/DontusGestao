import test from "node:test";
import assert from "node:assert/strict";
import { taskVisibleInPeriod } from "../lib/task-visibility.ts";
import { serviceRequestVisibleInPeriod } from "../lib/service-request-visibility.ts";

const task = (patch = {}) => ({
  createdAt: "2026-10-01T12:00:00Z",
  updatedAt: "2026-10-20T12:00:00Z",
  statusName: "Resolvida",
  clientNotificationState: "Pendente",
  completedAt: "2026-10-20T12:00:00Z",
  ...patch,
});

test("tarefas abertas e para aprovação permanecem em qualquer período, inclusive após reabertura", () => {
  for (const name of [
    "Pendente",
    "Em progresso",
    "Em andamento",
    "Aguardando aprovação",
  ]) {
    for (const period of [
      "2026-12",
      "2025-01-01..2025-01-31",
      "2027-02-01..2027-02-10",
    ]) {
      assert.equal(
        taskVisibleInPeriod(
          task({
            statusName: name,
            clientNotificationState: "Cliente Informado",
          }),
          period,
          { name, isFinal: false },
        ),
        true,
      );
    }
  }
});
test("resolvidas que aguardam comunicação permanecem mesmo sendo antigas", () => {
  for (const notice of ["Pendente", "Avisar Cliente", "Não solicitado", ""]) {
    for (const name of [
      "Resolvida",
      "Concluída",
      "Finalização personalizada",
    ]) {
      assert.equal(
        taskVisibleInPeriod(
          task({ clientNotificationState: notice }),
          "2026-12",
          { name, isFinal: true },
        ),
        true,
      );
    }
  }
});
test("resolvidas comunicadas seguem a criação, sem voltar ao quadro por uma atualização ou conclusão recente", () => {
  for (const state of [
    "Cliente Informado",
    "Cliente avisado",
    "Sem Necessidade",
  ]) {
    const row = task({
      clientNotificationState: state,
      updatedAt: "2026-12-02T12:00:00Z",
      completedAt: "2026-12-02T12:00:00Z",
    });
    assert.equal(
      taskVisibleInPeriod(row, "2026-12", { name: "Resolvida", isFinal: true }),
      false,
    );
    assert.equal(
      taskVisibleInPeriod(row, "2026-10", { name: "Resolvida", isFinal: true }),
      true,
    );
    assert.equal(
      taskVisibleInPeriod(
        { ...row, createdAt: "2026-12-02T12:00:00Z" },
        "2026-12",
        { name: "Resolvida", isFinal: true },
      ),
      true,
    );
    assert.equal(
      taskVisibleInPeriod(row, "", { name: "Resolvida", isFinal: true }),
      true,
    );
  }
});
test("períodos das resolvidas respeitam os dias completos de Brasília e os dois limites", () => {
  const row = task({ clientNotificationState: "Sem Necessidade" });
  assert.equal(
    taskVisibleInPeriod(
      { ...row, createdAt: "2026-12-01T02:59:59Z" },
      "2026-12",
    ),
    false,
  );
  assert.equal(
    taskVisibleInPeriod(
      { ...row, createdAt: "2026-12-01T03:00:00Z" },
      "2026-12",
    ),
    true,
  );
  assert.equal(
    taskVisibleInPeriod(
      { ...row, createdAt: "2027-01-01T02:59:59Z" },
      "2026-12",
    ),
    true,
  );
  assert.equal(
    taskVisibleInPeriod(
      { ...row, createdAt: "2026-12-03" },
      "2026-12-02..2026-12-03",
    ),
    true,
  );
});
test("canceladas preservam o filtro anterior e não viram pendências eternas de aviso", () => {
  const row = task({ cancelled: true, updatedAt: "2026-12-02T12:00:00Z" });
  assert.equal(taskVisibleInPeriod(row, "2026-12"), true);
  assert.equal(taskVisibleInPeriod(row, "2026-11"), false);
});

const request = (patch = {}) => ({
  status: "Tarefa",
  created_at: "2026-11-20T12:00:00Z",
  updated_at: "2026-12-02T12:00:00Z",
  description: "{}",
  ...patch,
});
test("chamados concluídos exigem a flag e não se misturam aos abertos", () => {
  const done = request({ status: "Concluído" });
  assert.equal(serviceRequestVisibleInPeriod(done, "2026-12", false), false);
  assert.equal(serviceRequestVisibleInPeriod(done, "2026-12", true), true);
  assert.equal(
    serviceRequestVisibleInPeriod(request(), "2026-12", true),
    false,
  );
  assert.equal(
    serviceRequestVisibleInPeriod(request(), "2026-12", false),
    true,
  );
  assert.equal(
    serviceRequestVisibleInPeriod(request(), "2026-10", false),
    false,
  );
});
test("consulta de concluídos usa a conclusão original mesmo após comentários em outro mês", () => {
  const done = request({
    status: "Concluído",
    updated_at: "2027-01-03T12:00:00Z",
    description: JSON.stringify({ completedAt: "2026-12-02T12:00:00Z" }),
  });
  assert.equal(serviceRequestVisibleInPeriod(done, "2026-12", true), true);
  assert.equal(serviceRequestVisibleInPeriod(done, "2027-01", true), false);
  assert.equal(
    serviceRequestVisibleInPeriod(done, "2026-12-02..2026-12-02", true),
    true,
  );
  assert.equal(
    serviceRequestVisibleInPeriod(done, "2026-12-03..2026-12-04", true),
    false,
  );
});
test("concluídos legados sem data explícita ou com JSON inválido continuam consultáveis", () => {
  for (const description of ["{}", "invalid"])
    assert.equal(
      serviceRequestVisibleInPeriod(
        request({ status: "Concluído", description }),
        "2026-12",
        true,
      ),
      true,
    );
});
