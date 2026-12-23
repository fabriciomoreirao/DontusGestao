import test from "node:test";
import assert from "node:assert/strict";
import { splitRetentionHistory } from "../lib/lead-history.ts";

test("CRM retenção separa tratativas de movimentações e mantém o índice de edição", () => {
  const lead = {
    follows: [
      { type: "Movimentação", text: "m1", createdAt: "2026-12-01" },
      { type: "Ligação", text: "l1", createdAt: "2026-12-03" },
      { type: "Movimentação", text: "m2", createdAt: "2026-12-04" },
    ],
    comments: [
      { type: "WhatsApp", text: "c1", createdAt: "2026-12-05" },
      { text: "c2", createdAt: "2026-12-02" },
    ],
  };
  const { treatments, history } = splitRetentionHistory(lead);
  assert.deepEqual(
    treatments.map((entry) => entry.text),
    ["c2", "l1", "c1"],
  );
  assert.deepEqual(
    history.map((entry) => entry.text),
    ["m2", "m1"],
  );
  for (const entry of treatments.filter((item) => item.source === "comment"))
    assert.equal(lead.comments[entry.sourceIndex].text, entry.text);
});
