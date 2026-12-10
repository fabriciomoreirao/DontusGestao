import assert from "node:assert/strict";
import test from "node:test";
import {
  developmentVisibleInPeriod,
  groupDevelopmentBoard,
} from "../lib/development-board.ts";

test("agrupar por versão mantém as etapas alinhadas e reúne itens legados pelo nome", () => {
  const releases = [
    { id: "new", title: "4.12.0" },
    { id: "old", title: "4.11.2" },
  ];
  const entries = [
    { item: "a", processStage: "Ajuste", versionId: "old" },
    {
      item: "b",
      processStage: "Ajuste",
      versionId: "new",
      versionName: "Nome desatualizado",
    },
    { item: "c", processStage: "Correção", versionName: "4.12.0" },
    { item: "d", processStage: "Ajuste" },
    { item: "e", processStage: "Finalizada", versionId: "new" },
  ];
  const { rows, stageTotals } = groupDevelopmentBoard(entries, releases, [
    "Ajuste",
    "Correção",
  ]);
  assert.deepEqual(
    rows.map(({ title, total }) => [title, total]),
    [
      ["4.12.0", 2],
      ["4.11.2", 1],
      ["Sem versão", 1],
    ],
  );
  assert.deepEqual(
    rows.map(({ cells }) => cells),
    [
      [["b"], ["c"]],
      [["a"], []],
      [["d"], []],
    ],
  );
  assert.deepEqual(stageTotals, [3, 1]);
});

test("demandas legadas com versão fora do catálogo continuam em uma linha identificável", () => {
  const { rows } = groupDevelopmentBoard(
    [
      { item: "legacy", processStage: "Ajuste", versionName: "Versão antiga" },
      { item: "missing", processStage: "Ajuste", versionId: "removed" },
    ],
    [],
    ["Ajuste"],
  );
  assert.deepEqual(
    rows.map(({ title, cells }) => [title, cells]),
    [
      ["Versão antiga", [["legacy"]]],
      ["Versão indisponível", [["missing"]]],
    ],
  );
});

test("cada versão cadastrada aparece mesmo sem demandas nos filtros atuais", () => {
  const releases = [
    { id: "new", title: "4.12.0" },
    { id: "old", title: "4.11.2" },
  ];
  const stages = ["Ajuste", "Correção"];
  const { rows, stageTotals } = groupDevelopmentBoard([], releases, stages);
  assert.deepEqual(
    rows.map(({ title, total, cells }) => ({ title, total, cells })),
    [
      { title: "4.12.0", total: 0, cells: [[], []] },
      { title: "4.11.2", total: 0, cells: [[], []] },
    ],
  );
  assert.deepEqual(stageTotals, [0, 0]);
  assert.deepEqual(
    groupDevelopmentBoard([], [releases[1]], stages).rows.map(
      ({ title }) => title,
    ),
    ["4.11.2"],
  );
});

test("o período limita somente as demandas que estão em produção", () => {
  const period = "2026-12-01..2026-12-09";
  const old = {
    created_at: "2026-10-01T12:00:00Z",
    updated_at: "2026-11-25T13:00:00Z",
  };
  for (const stage of [
    "Ajuste",
    "Correção",
    "Desenvolvimento",
    "Em validação",
    "Etapa personalizada",
  ]) {
    assert.equal(developmentVisibleInPeriod(stage, old, period), true);
  }
  assert.equal(developmentVisibleInPeriod("Em produção", old, period), false);
  assert.equal(
    developmentVisibleInPeriod(
      "Em produção",
      { ...old, updated_at: "2026-12-09T13:00:00Z" },
      period,
    ),
    true,
  );
  assert.equal(developmentVisibleInPeriod("Em produção", old, ""), true);
});
