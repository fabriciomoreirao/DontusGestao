import test from "node:test";
import assert from "node:assert/strict";
import {
  buildCancellationStages,
  moveCancellationStage,
  nextCancellationStage,
  visibleCancellationStages,
} from "../lib/cancellation-stages.ts";

const entry = (catalog, name, description = "{}", active = true) => ({
  id: name,
  catalog,
  name,
  description,
  active,
});

test("sem cadastros mantém as 5 etapas padrão", () => {
  assert.deepEqual(
    buildCancellationStages([]).map((s) => s.id),
    ["Fila de espera", "Em processo", "Follow up", "Convertido", "Não convertido"],
  );
});

test("etapa nova entra no fim e respeita a ordem salva", () => {
  const catalogs = [entry("cancellationStage", "Jurídico", '{"color":"#112233"}')];
  const ids = buildCancellationStages(catalogs).map((s) => s.id);
  assert.equal(ids.at(-1), "Jurídico");
  const ordered = buildCancellationStages([
    ...catalogs,
    entry(
      "cancellationStageOrder",
      "Ordem",
      JSON.stringify({ order: ["Jurídico", "Fila de espera"] }),
    ),
  ]).map((s) => s.id);
  assert.deepEqual(ordered.slice(0, 2), ["Jurídico", "Fila de espera"]);
  assert.equal(ordered.length, 6);
});

test("inativa some, exceto se ainda tiver cards", () => {
  const stages = buildCancellationStages([
    entry("cancellationStage", "Jurídico", "{}", false),
  ]);
  assert.ok(!visibleCancellationStages(stages).some((s) => s.id === "Jurídico"));
  assert.ok(visibleCancellationStages(stages, ["Jurídico"]).some((s) => s.id === "Jurídico"));
});

test("próxima etapa segue a ordem e termina nas finais", () => {
  const stages = buildCancellationStages([entry("cancellationStage", "Jurídico")]);
  assert.equal(nextCancellationStage(stages, "Follow up"), "Convertido");
  assert.equal(nextCancellationStage(stages, "Jurídico"), undefined);
  assert.equal(nextCancellationStage(stages, "Convertido"), undefined);
});

test("moveCancellationStage reordena", () => {
  assert.deepEqual(moveCancellationStage(["a", "b", "c"], "a", "c"), ["b", "c", "a"]);
  assert.deepEqual(moveCancellationStage(["a", "b", "c"], "c", "a"), ["c", "a", "b"]);
});
