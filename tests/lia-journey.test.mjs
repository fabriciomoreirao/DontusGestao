import test from "node:test";
import assert from "node:assert/strict";
import {
  LIA_STAGES,
  activeLiaStages,
  liaStageForStatus,
  liaContractedPlan,
  liaPlanOptions,
  liaClientRowError,
  liaClientPayload,
  liaCanReassign,
} from "../lib/lia-journey.ts";
import { directSaleFollowup } from "../lib/direct-sale-routing.ts";

test("o seletor usa apenas as abas atuais, sem reproduzir status internos ou etapas inativas", () => {
  const stages = activeLiaStages([
    { id: "off", catalog: "liaWorkflowStage", name: "Antiga", active: false },
    {
      id: "on",
      catalog: "liaWorkflowStage",
      name: "Entrega especial",
      active: true,
    },
  ]);
  assert.equal(stages[0].key, "validation");
  assert.equal(stages.length, LIA_STAGES.length + 1);
  assert.equal(
    stages.some((stage) => stage.label === "Antiga"),
    false,
  );
  for (const status of [
    "AguardandoAprovacao",
    "GoLiveAgendado",
    "EmProducaoAssistida",
    "ImplantacaoPrincipalConcluida",
    "ConfigurandoCRC",
  ])
    assert.equal(liaStageForStatus(status, stages).key, "release");
  assert.equal(liaStageForStatus("Entrega especial", stages).key, "custom:on");
  assert.equal(liaStageForStatus("Antiga", stages).key, "validation");
});

test("o plano explícito prevalece e registros antigos recuperam o plano dos produtos LIA", () => {
  const products = [
    { product: "Dontus", plan: "Essencial" },
    { product: "LIA", plan: "Performance" },
    { product: "LIA CRC", plan: "Performance" },
  ];
  assert.equal(liaContractedPlan({ products }), "Performance");
  assert.equal(liaContractedPlan({ products, liaPlan: " Growth " }), "Growth");
  assert.equal(liaContractedPlan({ products: [products[0]] }), "");
});

test("seleciona planos LIA ativos dos cadastros e produtos, sem planos de outros produtos", () => {
  const catalogs = [
    { id: "a", catalog: "liaPlan", name: "Growth", active: true },
    { id: "b", catalog: "liaPlan", name: "Antigo", active: false },
    {
      id: "c",
      catalog: "commercialProduct",
      name: "LIA",
      active: true,
      description: JSON.stringify({
        plans: [
          { name: "Performance", active: true },
          { name: "Growth", active: true },
          { name: "Legado", active: false },
        ],
      }),
    },
    {
      id: "d",
      catalog: "commercialProduct",
      name: "Dontus",
      active: true,
      description: JSON.stringify({
        plans: [{ name: "Completo", active: true }],
      }),
    },
    {
      id: "e",
      catalog: "commercialProduct",
      name: "LIA CRC",
      active: true,
      description: "invalid",
    },
  ];
  assert.deepEqual(liaPlanOptions(catalogs), ["Growth", "Performance"]);
});

const row = {
  key: "row",
  name: "Clínica",
  clientId: "123456",
  liaPlan: "Performance",
  value: "149.90",
  whatsapp: "55999999999",
  owner: "Ana",
  requestType: "Manual",
  origin: "Operação",
  startDate: "2026-10-01",
};

test("a importação exige dados completos, ID de seis números, valores e datas válidas", () => {
  assert.equal(liaClientRowError(row, "2026-11-12"), "");
  for (const patch of [
    { clientId: "123" },
    { liaPlan: " " },
    { owner: "" },
    { name: "" },
    { value: "-1" },
    { value: "invalid" },
    { value: "1000000001" },
    { startDate: "2026-11-13" },
    { startDate: "2026-02-31" },
  ])
    assert.notEqual(liaClientRowError({ ...row, ...patch }, "2026-11-12"), "");
  for (const entry of [
    row,
    { ...row, key: "outro-card", name: "Outro acompanhamento" },
  ]) {
    assert.equal(liaClientRowError(entry, "2026-11-12"), "");
    assert.equal(
      JSON.parse(
        liaClientPayload(entry, "Ana", false, "2026-11-12T12:00:00Z", entry.key)
          .description,
      ).clientId,
      "123456",
    );
  }
});

test("o cliente manual entra em validação, preservando plano, valor e início informado", () => {
  const payload = liaClientPayload(
    row,
    "Gestora",
    false,
    "2026-11-12T12:00:00Z",
    "history",
  );
  const detail = JSON.parse(payload.description);
  assert.equal(payload.status, "Validacao");
  assert.equal(payload.amountCents, 14990);
  assert.equal(payload.owner, "Ana");
  assert.equal(detail.startDate, "2026-10-01");
  assert.equal(detail.liaPlan, "Performance");
  assert.equal(detail.importedCompleted, undefined);
});

test("a inserção em concluídos registra importação e não inventa o período de acompanhamento final", () => {
  const payload = liaClientPayload(
    row,
    "Gestora",
    true,
    "2026-11-12T12:00:00Z",
    "history",
  );
  const detail = JSON.parse(payload.description);
  assert.equal(payload.status, "Concluida");
  assert.equal(detail.importedCompleted, true);
  assert.equal(detail.startDate, row.startDate);
  assert.equal(detail.finalFollowupStartedAt, undefined);
  assert.equal(detail.history[0].author, "Gestora");
  assert.match(detail.history[0].text, /importado/);
});

test("vendas diretas propagam o plano selecionado para a LIA", () => {
  const sale = {
    clientId: "123456",
    saleId: "260001",
    saleDate: "2026-11-12",
    name: "Clínica",
    seller: "Ana",
    followUpTrack: "lia",
    liaPlan: "Growth",
    version: "Completo",
    origin: "Indicação",
    totalCents: 20000,
    products: [
      { product: "Dontus", plan: "Completo", unitValue: 200, quantity: 1 },
    ],
  };
  const detail = directSaleFollowup(
    sale,
    "lead-id",
    "2026-11-12T12:00:00Z",
    "history",
  );
  assert.equal(detail.liaPlan, "Growth");
  assert.equal(detail.sourceLeadId, "lead-id");
  assert.equal(detail.clientId, "123456");
});

test("a edição e troca de responsável pertencem ao responsável atual, com comparação de nomes normalizada", () => {
  assert.equal(liaCanReassign("Ana", " Ana "), true);
  assert.equal(liaCanReassign("ANA", "ana"), true);
  assert.equal(liaCanReassign("Ana", "Coordenação"), false);
  assert.equal(liaCanReassign("Fila compartilhada", "Ana"), false);
  assert.equal(liaCanReassign("", ""), false);
});

test("a ordem salva reordena as etapas, renumera pela posição e inclui as adicionais", async () => {
  const { orderedLiaStages, moveLiaStage } = await import("../lib/lia-journey.ts");
  const catalogs = [
    { id: "x", catalog: "liaWorkflowStage", name: "Entrega especial", active: true, description: '{"color":"#ef4444"}' },
  ];
  const base = orderedLiaStages(catalogs);
  assert.equal(base[0].label, "1. Validação");
  assert.equal(base.at(-1).color, "#ef4444");
  const keys = base.map((stage) => stage.key);
  const moved = moveLiaStage(keys, "custom:x", "onboarding");
  const stages = orderedLiaStages([
    ...catalogs,
    { id: "o", catalog: "liaStageOrder", name: "Ordem", active: true, description: JSON.stringify({ order: moved }) },
  ]);
  assert.deepEqual(stages.map((stage) => stage.key), moved);
  assert.equal(stages[1].label, "2. Entrega especial");
  assert.equal(stages[2].label, "3. Onboarding");
});

test("as etapas padrão podem ser renomeadas e recoloridas sem mudar suas regras", async () => {
  const { orderedLiaStages, liaStageForStatus } = await import("../lib/lia-journey.ts");
  const stages = orderedLiaStages([
    {
      id: "o",
      catalog: "liaStageOrder",
      name: "Ordem",
      active: true,
      description: JSON.stringify({
        names: { onboarding: "Boas-vindas", tests: "  " },
        colors: { onboarding: "#ef4444", tests: "vermelho" },
      }),
    },
  ]);
  const onboarding = stages.find((stage) => stage.key === "onboarding");
  assert.equal(onboarding.label, "2. Boas-vindas");
  assert.equal(onboarding.color, "#ef4444");
  assert.equal(stages.find((stage) => stage.key === "tests").label, "4. Testes do cliente");
  assert.equal(liaStageForStatus("KickoffAgendado", stages).key, "onboarding");
});

test("a validação continua antes das colunas mesmo quando a ordem salva não a inclui", async () => {
  const { orderedLiaStages } = await import("../lib/lia-journey.ts");
  const stages = orderedLiaStages([
    { id: "o", catalog: "liaStageOrder", name: "Ordem", active: true, description: JSON.stringify({ order: ["completed", "onboarding"] }) },
  ]);
  assert.equal(stages[0].key, "validation");
  assert.equal(stages[1].key, "completed");
  assert.equal(stages[1].label, "2. Concluídos");
});

test("o Kanban LIA aceita pular e voltar entre etapas operacionais e usa a coluna solta", async () => {
  const { liaKanbanMove } = await import("../lib/lia-journey.ts");
  const stages = activeLiaStages([
    { id: "kickoff", catalog: "liaWorkflowStage", name: "Kick-Off Agendado", active: true },
    { id: "prompt", catalog: "liaWorkflowStage", name: "Prompt em Configuração", active: true },
  ]);
  const stage = (key) => stages.find((item) => item.key === key);
  const kickoff = stage("custom:kickoff");
  assert.deepEqual(liaKanbanMove("AguardandoKickoff", kickoff, 0), { status: "KickoffAgendado" });
  assert.equal(liaStageForStatus("KickoffAgendado", stages).key, kickoff.key);
  assert.equal(liaStageForStatus("Kick-Off Agendado", stages).key, kickoff.key);
  assert.deepEqual(liaKanbanMove("AguardandoKickoff", stage("tests"), 0), { status: "EmTesteCliente" });
  assert.deepEqual(liaKanbanMove("EmTesteCliente", stage("configuration"), 0), { status: "ConfiguracaoInicial" });
  assert.deepEqual(liaKanbanMove("EmTesteCliente", stage("custom:prompt"), 0), { status: "Prompt em Configuração" });
  assert.deepEqual(liaKanbanMove("KickoffAgendado", kickoff, 0), {});
});

test("o arraste mantém Validação, Conferência e Concluídos protegidos", async () => {
  const { liaKanbanMove } = await import("../lib/lia-journey.ts");
  const stage = (key) => LIA_STAGES.find((item) => item.key === key);
  assert.match(liaKanbanMove("Validacao", stage("tests"), 0).reason, /validação/i);
  assert.match(liaKanbanMove("EmTesteCliente", stage("conference"), 5).reason, /Acompanhamento Final/);
  assert.match(liaKanbanMove("AcompanhamentoFinal", stage("conference"), 2).reason, /3 dias/);
  assert.deepEqual(liaKanbanMove("AcompanhamentoFinal", stage("conference"), 3), { status: "ConferenciaFinal" });
  assert.match(liaKanbanMove("ConferenciaFinal", stage("tests"), 3).reason, /coordenação/);
  assert.match(liaKanbanMove("EmTesteCliente", stage("completed"), 0).reason, /conferência/i);
  assert.match(liaKanbanMove("Concluida", stage("tests"), 0).reason, /concluído/i);
});
