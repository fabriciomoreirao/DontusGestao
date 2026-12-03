import test from "node:test";
import assert from "node:assert/strict";
import {
  commercialAnalyticsEntries,
  commercialAnalyticsPeriod,
  summarizeCommercialPeriod,
} from "../lib/commercial-analytics.ts";
import { commercialWonClients } from "../lib/commercial-won-clients.ts";

const lead = (id, detail) => ({
  id,
  module: "commercial",
  record_type: "Lead comercial",
  title: id,
  customer_name: "Cliente " + id,
  owner: "Ana",
  team: "Comercial",
  status: "Ganho",
  amount_cents: 15000,
  created_at: "2026-10-01T12:00:00Z",
  updated_at: "2026-12-03T12:00:00Z",
  description: JSON.stringify({
    kind: "commercialLead",
    stage: "Ganho",
    ...detail,
  }),
});
test("won clients use the sale period and report scheduled, unscheduled and pending handoffs without duplicates", () => {
  const records = [
    lead("scheduled", {
      wonAt: "2026-12-02T12:00:00Z",
      entryDate: "2026-10-01",
      clientId: "123456",
      version: "One",
      onboarding: {
        status: "scheduled",
        date: "2026-12-08",
        time: "14:00",
        sentAt: "2026-12-02T12:30:00Z",
      },
    }),
    lead("unscheduled", {
      wonAt: "2026-12-01",
      onboarding: { status: "sent" },
    }),
    lead("pending", { wonAt: "2026-12-03" }),
    lead("old", { wonAt: "2026-11-30" }),
    lead("future", { wonAt: "2027-01-01" }),
  ];
  const entries = commercialAnalyticsEntries(records, "commercial:crm");
  const sales = summarizeCommercialPeriod(
    entries,
    commercialAnalyticsPeriod("range", "2026-12-01..2026-12-31"),
  ).sales;
  const items = [
    ...records,
    {
      ...records[0],
      id: "journey",
      module: "cs",
      owner: "CS responsável",
      description: JSON.stringify({
        kind: "csJourney",
        sourceLeadId: "scheduled",
        track: "activation",
      }),
    },
  ];
  const rows = commercialWonClients([...sales, sales[0]], items);
  assert.deepEqual(
    rows.map((row) => row.entry.item.id),
    ["pending", "scheduled", "unscheduled"],
  );
  assert.equal(rows[0].sent, false);
  assert.equal(rows[1].clientId, "123456");
  assert.equal(rows[1].version, "One");
  assert.equal(rows[1].followup, "Ativação");
  assert.equal(rows[1].responsible, "CS responsável");
  assert.equal(rows[1].appointment, "2026-12-08 14:00");
  assert.equal(rows[1].entry.amount, 15000);
  assert.equal(rows[2].sent, true);
  assert.equal(rows[2].appointment, "");
});

test("strategic units report their linked commercial card as sent", () => {
  const sale = lead("network-sale", { wonAt: "2026-12-03" });
  const entries = commercialAnalyticsEntries([sale], "commercial:crm");
  const network = {
    ...sale,
    id: "network",
    module: "cs",
    owner: "Coordenador da rede",
    description: JSON.stringify({
      kind: "enterpriseNetwork",
      units: [{ sourceLeadId: sale.id, name: "Unidade" }],
    }),
  };
  const [row] = commercialWonClients(entries, [sale, network]);
  assert.equal(row.sent, true);
  assert.equal(row.followup, "Contas estratégicas");
  assert.equal(row.responsible, "Coordenador da rede");
});
