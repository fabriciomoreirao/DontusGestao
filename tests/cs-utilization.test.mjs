import assert from "node:assert/strict";
import test from "node:test";
import { csUtilization } from "../lib/cs-utilization.ts";
import {
  baseIdentification,
  recordBaseIdentification,
} from "../lib/base-access.ts";

test("utilização conta somente scores acima de 50 e mantém o universo completo", () => {
  const records = Array.from({ length: 52 }, (_, id) => ({
    id,
    journey: {
      featuresBase: ["Agenda", "Financeiro"],
      featuresActive: id < 38 ? ["Agenda", "Financeiro"] : ["Agenda"],
    },
  }));
  const data = csUtilization(records);
  assert.equal(data.total, 52);
  assert.equal(data.high.length, 38);
  assert.equal(data.low.length, 14);
  assert.equal(data.rate.toFixed(2), "73.08");
  assert.ok(data.low.every((row) => row.score === 50));
  assert.equal(records[0].score, undefined);
});
test("base padrão, ausência de dados, Plus e filtros preservam o score da jornada", () => {
  const data = csUtilization(
    [
      { id: "a", journey: {} },
      {
        id: "b",
        journey: { featuresActive: ["Agenda"], featuresPlus: ["Estoque"] },
      },
    ],
    ["Agenda"],
  );
  assert.deepEqual(
    data.entries.map((row) => row.score),
    [0, 200],
  );
  assert.equal(data.rate, 50);
  assert.equal(csUtilization([]).rate, 0);
  assert.equal(
    csUtilization(
      data.entries.filter((row) => row.id === "b"),
      ["Agenda"],
    ).total,
    1,
  );
});
test("acesso usa ID externo cadastrado e só aceita IDs numéricos válidos", () => {
  assert.equal(baseIdentification(" 00260307 "), "260307");
  for (const value of [
    "",
    "-1",
    "1.5",
    "uuid-interno",
    "9223372036854775808",
    Number.MAX_SAFE_INTEGER + 1,
  ])
    assert.equal(baseIdentification(value), "");
  const customers = [
    { id: "internal", document_masked: "260001" },
    { id: "company", document_masked: "12.345.678/0001-00" },
  ];
  assert.equal(
    recordBaseIdentification("260002", "internal", customers),
    "260002",
  );
  assert.equal(recordBaseIdentification("", "internal", customers), "260001");
  assert.equal(recordBaseIdentification("", "company", customers), "");
  assert.equal(recordBaseIdentification("", "260003", []), "");
});
