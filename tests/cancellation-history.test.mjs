import test from "node:test";
import assert from "node:assert/strict";
import { splitCancellationHistory } from "../lib/cancellation-history.ts";

test("cancelamento separa tratativas do histórico sem perder registros", () => {
  const entries = [
    { id: "abertura" },
    { id: "ligacao", type: "Ligação" },
    { id: "responsavel", type: "Alteração de responsável" },
    { id: "whatsapp", type: "WhatsApp" },
    { id: "tarefa", type: "Tarefa criada", taskId: "1" },
    { id: "documento", type: "Documentos" },
  ];
  const snapshot = structuredClone(entries);
  const { treatments, history } = splitCancellationHistory(entries);
  assert.deepEqual(
    treatments.map((entry) => entry.id),
    ["ligacao", "whatsapp"],
  );
  assert.deepEqual(
    history.map((entry) => entry.id),
    ["documento", "tarefa", "responsavel", "abertura"],
  );
  assert.deepEqual(entries, snapshot);
});
