import assert from "node:assert/strict";
import test from "node:test";
import {
  cancellationReasonCounts,
  cancellationReasonLabel,
  cancellationReasonOptions,
  findCancellationReason,
} from "../lib/cancellation-reasons.ts";

const reasons = [
  {
    id: "system",
    catalog: "cancellationReason",
    name: "Mudança de sistema",
    active: true,
    previousNames: ["🔄 Troca de software"],
  },
  {
    id: "financial",
    catalog: "cancellationReason",
    name: "Problemas financeiros",
    active: true,
  },
  {
    id: "own",
    catalog: "cancellationReason",
    name: "Sistema próprio",
    active: true,
  },
];

test("agrupa os nomes antigos, os emojis e o motivo atual de cada cancelamento", () => {
  const records = [
    { reason: "🔄 Mudança de sistema" },
    { reason: "Mudança de sistema" },
    { reason: "🔄 Troca de software" },
    { reason: "Outro nome antigo", reasonId: "system" },
    { reason: "💰 Financeiro" },
    { reason: "Problemas financeiros" },
    { reason: "Sistema próprio" },
    { reason: "" },
  ];
  assert.deepEqual(
    cancellationReasonCounts(
      records.map((record) => cancellationReasonLabel(record, reasons)),
    ),
    [
      { name: "Mudança de sistema", value: 4 },
      { name: "Problemas financeiros", value: 2 },
      { name: "Sistema próprio", value: 1 },
      { name: "Não informado", value: 1 },
    ],
  );
});

test("usa o ID no formulário, ignora duplicatas antigas no seletor e resolve motivos desativados", () => {
  const catalog = [
    ...reasons,
    {
      id: "legacy",
      catalog: "cancellationReason",
      name: "🔄 Mudança de sistema",
      active: true,
    },
    {
      id: "inactive",
      catalog: "cancellationReason",
      name: "Encerramento da clínica",
      active: false,
    },
  ];
  assert.deepEqual(
    cancellationReasonOptions(catalog).map((entry) => entry.id),
    ["system", "financial", "own"],
  );
  assert.equal(
    findCancellationReason({ reason: "🔄 Troca de software" }, catalog)?.id,
    "system",
  );
  assert.equal(
    findCancellationReason(
      { reason: "Nome anterior", reasonId: "inactive" },
      catalog,
    )?.name,
    "Encerramento da clínica",
  );
});
