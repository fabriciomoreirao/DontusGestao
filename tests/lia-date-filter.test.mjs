import test from "node:test";
import assert from "node:assert/strict";
import {
  liaCalendarDate,
  liaDateFilterError,
  matchesLiaDates,
} from "../lib/lia-date-filter.ts";

const item = (detail = {}, patch = {}) => ({
  status: "Concluida",
  created_at: "2026-10-01T12:00:00Z",
  updated_at: "2026-12-20T12:00:00Z",
  description: JSON.stringify({
    startDate: "2026-11-01",
    completedAt: "2026-11-17T18:00:00Z",
    ...detail,
  }),
  ...patch,
});
test("período de entrada é inclusivo e independe da conclusão ou de edições posteriores", () => {
  assert.equal(matchesLiaDates(item(), "2026-11-01", "2026-11-17"), true);
  assert.equal(matchesLiaDates(item(), "2026-11-02", "2026-11-17"), false);
  assert.equal(matchesLiaDates(item(), "2026-11-01", "2026-11-01"), true);
  assert.equal(matchesLiaDates(item(), "", "2026-10-31"), false);
  assert.equal(
    matchesLiaDates(
      item({ completedAt: "2027-01-10" }),
      "2026-11-01",
      "2026-11-30",
    ),
    true,
  );
  assert.equal(matchesLiaDates(item(), "", ""), true);
});
test("datas inicial e final filtram cards em todas as etapas, inclusive em andamento", () => {
  for (const status of [
    "Validacao",
    "AguardandoKickoff",
    "KickoffAgendado",
    "ConfiguracaoInicial",
    "EmTesteCliente",
    "EmAjustes",
    "AguardandoAprovacao",
    "GoLiveAgendado",
    "EmProducaoAssistida",
    "ImplantacaoPrincipalConcluida",
    "ConfigurandoCRC",
    "AcompanhamentoFinal",
    "ConferenciaFinal",
    "Concluida",
    "Etapa personalizada",
  ]) {
    const open = item({}, { status });
    assert.equal(matchesLiaDates(open, "2026-11-01", ""), true, status);
    assert.equal(matchesLiaDates(open, "", "2026-11-01"), true, status);
    assert.equal(
      matchesLiaDates(open, "2026-11-01", "2026-11-17"),
      true,
      status,
    );
    assert.equal(
      matchesLiaDates(open, "2026-11-02", "2026-11-17"),
      false,
      status,
    );
  }
});
test("intervalo invertido ou data impossível apresenta erro e não retorna resultados", () => {
  for (const [start, end] of [
    ["2026-11-18", "2026-11-17"],
    ["2026-02-30", ""],
    ["", "invalida"],
  ]) {
    assert.ok(liaDateFilterError(start, end));
    assert.equal(matchesLiaDates(item(), start, end), false);
  }
  assert.equal(liaDateFilterError("2026-11-17", "2026-11-17"), "");
});
test("timestamps respeitam Brasília e registros legados recuperam a data de criação", () => {
  assert.equal(liaCalendarDate("2026-11-18T02:59:59Z"), "2026-11-17");
  assert.equal(liaCalendarDate("2026-11-18T03:00:00Z"), "2026-11-18");
  const legacy = item({
    startDate: undefined,
    completedAt: undefined,
    history: [
      {
        text: "Conferência aprovada. Acompanhamento concluído.",
        at: "2026-11-18T02:59:59Z",
      },
    ],
  });
  assert.equal(matchesLiaDates(legacy, "2026-10-01", "2026-11-17"), true);
  assert.equal(matchesLiaDates(legacy, "2026-10-02", "2026-11-17"), false);
  const midnight = item(
    { startDate: undefined },
    { created_at: "2026-11-18T02:59:59Z", description: "legado" },
  );
  assert.equal(matchesLiaDates(midnight, "2026-11-17", "2026-11-17"), true);
  for (const description of [
    "{}",
    "null",
    "[]",
    "legado",
    '{"startDate":"2026-02-30"}',
    '{"startDate":123}',
  ]) {
    assert.equal(
      matchesLiaDates({ ...midnight, description }, "2026-11-17", "2026-11-17"),
      true,
    );
  }
  assert.equal(
    matchesLiaDates(
      item({}, { created_at: "inválida", description: "{}" }),
      "2026-11-01",
      "2026-11-30",
    ),
    false,
  );
});
