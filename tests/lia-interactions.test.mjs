import test from "node:test";
import assert from "node:assert/strict";
import { splitLiaInteractions } from "../lib/lia-interactions.ts";

test("LIA separa comentários do histórico sem excluir registros legados", () => {
  const entries = [
    {
      id: "stage",
      text: "Etapa alterada",
      at: "2026-12-01",
      author: "Sistema",
    },
    {
      id: "comment",
      type: "Comentário",
      text: "Contato com cliente",
      at: "2026-12-02",
      author: "CS",
    },
    {
      id: "new",
      type: "Comentario interno",
      text: "Retorno",
      at: "2026-12-03",
      author: "CS",
    },
    {
      id: "legacy",
      type: "Configuração",
      text: "Dados ajustados",
      at: "2026-12-03",
      author: "CS",
    },
  ];
  const snapshot = structuredClone(entries),
    groups = splitLiaInteractions(entries);
  assert.deepEqual(
    groups.comments.map((e) => e.id),
    ["new", "comment"],
  );
  assert.deepEqual(
    groups.history.map((e) => e.id),
    ["legacy", "stage"],
  );
  assert.equal(groups.comments.length + groups.history.length, entries.length);
  assert.deepEqual(entries, snapshot);
});
