import assert from "node:assert/strict";
import test from "node:test";
import {
  cancellationCustomer,
  linkedCsJourneyForTrack,
  linkedCsJourneys,
} from "../lib/cancellation-links.ts";

const journey = (id, clientId, phase, track = "retention", extra = {}) => ({
  id,
  module: "cs",
  customer_id: extra.customer_id ?? null,
  origin_type: null,
  origin_id: null,
  description: JSON.stringify({ kind: "csJourney", track, phase, clientId }),
});

const customers = [
  // O homônimo vem primeiro na lista de propósito.
  { id: "c-260219", document_masked: "260219" },
  { id: "c-180041", document_masked: "180041" },
];

test("não vincula clientes diferentes com o mesmo nome", () => {
  const detail = { clientId: "260219" };
  const items = [journey("j-180041", "180041", "tracking")];
  assert.deepEqual(
    linkedCsJourneys(
      items,
      detail,
      undefined,
      cancellationCustomer(customers, detail),
    ),
    [],
  );
});

test("vincula o acompanhamento com o mesmo ID de cliente", () => {
  const detail = { clientId: "180041" };
  const items = [
    journey("j-180041", "180041", "tracking"),
    journey("j-260219", "260219", "tracking"),
  ];
  const result = linkedCsJourneys(items, detail, undefined, undefined);
  assert.deepEqual(
    result.map((entry) => entry.id),
    ["j-180041"],
  );
});

test("traz Ativação e Retenção do mesmo cliente", () => {
  const detail = { clientId: "180041" };
  const items = [
    journey("a", "180041", "onboarding", "activation"),
    journey("r", "180041", "tracking", "retention"),
  ];
  assert.deepEqual(
    linkedCsJourneys(items, detail, undefined, undefined).map(
      (entry) => entry.id,
    ),
    ["a", "r"],
  );
});

for (const phase of [
  "finished",
  "unsuccessful",
  "cancelled",
  "cancelledWithoutTraining",
]) {
  test(`ignora acompanhamento ${phase} do mesmo cliente`, () => {
    const detail = { clientId: "180041" };
    assert.deepEqual(
      linkedCsJourneys(
        [journey("x", "180041", phase)],
        detail,
        undefined,
        undefined,
      ),
      [],
    );
  });
}

test("o acompanhamento de origem entra mesmo encerrado", () => {
  const detail = { clientId: "260219", linkedCsItemId: "origem" };
  const items = [
    journey("origem", "260219", "cancelled"),
    journey("outro", "180041", "tracking"),
  ];
  assert.deepEqual(
    linkedCsJourneys(items, detail, undefined, undefined).map(
      (entry) => entry.id,
    ),
    ["origem"],
  );
});

test("usa o vínculo de origem do próprio cancelamento", () => {
  const detail = { clientId: "260219" };
  const item = { origin_type: "cs", origin_id: "origem" };
  const items = [journey("origem", "999999", "tracking")];
  assert.deepEqual(
    linkedCsJourneys(items, detail, item, undefined).map((entry) => entry.id),
    ["origem"],
  );
});

test("ID de cliente vazio não vincula ninguém", () => {
  const items = [journey("sem-id", "", "tracking")];
  assert.deepEqual(
    linkedCsJourneys(items, { clientId: "" }, undefined, undefined),
    [],
  );
  assert.equal(
    linkedCsJourneyForTrack(items, { clientId: "" }, undefined, undefined),
    undefined,
  );
  assert.equal(cancellationCustomer(customers, { clientId: "" }), undefined);
});

test("vincula pelo cadastro do cliente quando o ID não está no acompanhamento", () => {
  const detail = { clientId: "180041" };
  const customer = cancellationCustomer(customers, detail);
  const items = [
    journey("j", "", "tracking", "retention", { customer_id: "c-180041" }),
  ];
  assert.deepEqual(
    linkedCsJourneys(items, detail, undefined, customer).map(
      (entry) => entry.id,
    ),
    ["j"],
  );
});

test("o cadastro do cancelamento tem prioridade sobre a ordem da lista", () => {
  assert.equal(
    cancellationCustomer(
      customers,
      { clientId: "180041" },
      { customer_id: "c-180041" },
    )?.id,
    "c-180041",
  );
  assert.equal(
    cancellationCustomer(customers, { clientId: "180041" })?.id,
    "c-180041",
  );
  assert.equal(
    cancellationCustomer(customers, { clientId: "260219" })?.id,
    "c-260219",
  );
});

test("não escolhe cadastro por nome", () => {
  const homonyms = [
    { id: "a", trade_name: "Maria", document_masked: "111111" },
    { id: "b", trade_name: "Maria", document_masked: "222222" },
  ];
  assert.equal(
    cancellationCustomer(homonyms, { clientId: "333333" }),
    undefined,
  );
  assert.equal(cancellationCustomer(homonyms, { clientId: "222222" })?.id, "b");
});

test("reinício de onboarding reaproveita só o acompanhamento do mesmo cliente", () => {
  const items = [
    journey("outra-maria", "180041", "finished", "retention"),
    journey("mesma", "260219", "finished", "retention"),
  ];
  assert.equal(
    linkedCsJourneyForTrack(
      items,
      { clientId: "260219" },
      undefined,
      undefined,
      "retention",
    )?.id,
    "mesma",
  );
  assert.equal(
    linkedCsJourneyForTrack(
      items,
      { clientId: "260219" },
      undefined,
      undefined,
      "activation",
    ),
    undefined,
  );
});
