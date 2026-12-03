import test from "node:test";
import assert from "node:assert/strict";
import { buildCommissionData } from "../lib/commission-data.ts";
import { orderedLookup } from "../lib/ordered-lookup.ts";
import { commissionFixture } from "./fixtures/commission-performance-data.mjs";

test("indexed identifiers preserve the first match across names, IDs and duplicate names", () => {
  const values = [
    { id: "first", name: "same" },
    { id: "second", name: "same" },
  ];
  const find = orderedLookup(values, (value) => [
    "id:" + value.id,
    "name:" + value.name,
  ]);
  assert.equal(find(["id:second", "name:same"]), values[0]);
  assert.equal(find(["id:second"]), values[1]);
  assert.equal(find(["missing"]), undefined);
});

test("all commission scopes preserve eligible customers, amounts and period filters", () => {
  const fixture = commissionFixture(200);
  for (const [scope, count] of [
    ["commercial", 63],
    ["cs", 63],
    ["lia", 62],
  ]) {
    const result = buildCommissionData({ ...fixture, scope });
    assert.equal(result.rows.length, count, scope);
    assert.equal(
      result.rows.reduce((sum, row) => sum + row.saleValueCents, 0),
      count * 10000,
    );
    assert.ok(result.rows.every((row) => row.competence === "2026-12"));
    assert.equal(
      buildCommissionData({ ...fixture, scope, competence: "2026-11" }).rows
        .length,
      0,
    );
  }
});

test("legacy product rows keep incremental rounding and update after a CRM value change", () => {
  const fixture = commissionFixture(6);
  const source = fixture.allItems.find(
    (item) => item.module === "commercial" && item.owner === "Pessoa 3",
  );
  source.amount_cents = 1000;
  source.description = JSON.stringify({
    kind: "commercialLead",
    stage: "Ganho",
    wonAt: "2026-12-01T12:00:00Z",
    seller: source.owner,
    products: [
      { product: "Primeiro", quantity: 1, unitValue: 3.33 },
      { product: "Segundo", quantity: 1, unitValue: 6.67 },
    ],
  });
  fixture.allItems.push({
    ...source,
    id: "legacy",
    module: "commissions",
    description: JSON.stringify({
      kind: "commissionRecord",
      scope: "commercial",
      sourceId: source.id,
      sourceKey: source.id + ":0",
      competence: "2026-12",
      customerName: source.customer_name,
      employeeName: source.owner,
      employeeId: fixture.employees[3].id,
      decision: "pending",
    }),
  });
  let result = buildCommissionData(fixture).rows;
  assert.equal(result.length, 2);
  assert.deepEqual(
    result.map((row) => row.saleValueCents),
    [333, 667],
  );
  assert.deepEqual(
    result.map((row) => row.proposedCents),
    [33, 67],
  );
  assert.equal(result[0].record.id, "legacy");
  source.amount_cents = 2000;
  result = buildCommissionData(fixture).rows;
  assert.ok(result.every((row) => row.monthlySalesCents === 2000));
});

test("completed decisions and manual entries retain saved values and reasons", () => {
  const fixture = commissionFixture(6),
    source = fixture.allItems.find(
      (item) => item.module === "commercial" && item.owner === "Pessoa 3",
    );
  fixture.allItems.push({
    ...source,
    id: "manual",
    module: "commissions",
    description: JSON.stringify({
      kind: "commissionRecord",
      manual: true,
      scope: "commercial",
      sourceId: "",
      sourceKey: "manual:1",
      competence: "2026-12",
      employeeId: fixture.employees[3].id,
      employeeName: source.owner,
      customerName: "Manual",
      product: "Ajuste",
      saleValueCents: 5000,
      manualCommissionCents: 999,
      commissionCents: 999,
      decision: "approved",
      reason: "Ajuste conferido",
      ruleLabel: "Comissão manual",
    }),
  });
  const row = buildCommissionData(fixture).rows.find(
    (row) => row.sourceKey === "manual:1",
  );
  assert.equal(row.proposedCents, 999);
  assert.equal(row.recordDetail.reason, "Ajuste conferido");
  assert.equal(row.ruleLabel, "Comissão manual");
});

test("an absent customer document does not match a literal undefined client code", () => {
  const fixture = commissionFixture(2);
  const source = fixture.allItems.find((item) => item.module === "cs");
  fixture.allItems = [source];
  fixture.customers = [
    {
      ...fixture.customers[0],
      trade_name: "Unrelated",
      legal_name: "Unrelated",
      document_masked: undefined,
      status: "Ativo",
    },
  ];
  source.customer_id = null;
  source.description = JSON.stringify({
    kind: "csJourney",
    phase: "tracking",
    trackingStartedAt: "2026-12-01",
    clientId: "undefined",
  });
  const row = buildCommissionData({ ...fixture, scope: "cs" }).rows[0];
  assert.equal(row.customerStatus, "Cliente");
});
