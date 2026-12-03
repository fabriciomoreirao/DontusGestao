import test from "node:test";
import assert from "node:assert/strict";
import {
  commercialLeadInPeriod,
  matchesCommercialLeadSearch,
} from "../lib/commercial-lead-filters.ts";

test("CRM pesquisa a entrada do lead importado, sem trocar pela criação ou atualização do registro", () => {
  const item = {
    created_at: "2026-12-03T12:00:00Z",
    updated_at: "2026-12-04T12:00:00Z",
  };
  const lead = { entryDate: "2026-11-25", stage: "Ganho" };
  assert.equal(
    commercialLeadInPeriod(item, lead, "2026-11-01..2026-11-30"),
    true,
  );
  assert.equal(commercialLeadInPeriod(item, lead, "2026-12"), false);
  assert.equal(commercialLeadInPeriod(item, lead, ""), true);
});
test("CRM inclui os dois limites e usa o cadastro em Brasília quando a entrada não existe", () => {
  const item = { created_at: "2026-12-01T02:59:59Z" };
  assert.equal(
    commercialLeadInPeriod(item, { entryDate: "2026-11-01" }, "2026-11"),
    true,
  );
  assert.equal(
    commercialLeadInPeriod(item, { entryDate: "2026-11-30" }, "2026-11"),
    true,
  );
  assert.equal(
    commercialLeadInPeriod(item, { entryDate: "" }, "2026-11-30..2026-11-30"),
    true,
  );
  assert.equal(
    commercialLeadInPeriod(item, { entryDate: "inválida" }, "2026-11"),
    true,
  );
});
test("CRM encontra nome cadastrado no lead, ID, telefone formatado e palavras sem acento", () => {
  const item = {
    title: "Oportunidade",
    customer_name: "",
    owner: "Maria Silva",
  };
  const lead = {
    customer: "Clínica São João",
    clientId: "240263",
    phone: "71984862641",
  };
  for (const query of [
    "clinica sao joao",
    "joão clínica",
    "ID 240263",
    "240263",
    "(71) 98486-2641",
    "maria clínica",
  ])
    assert.equal(matchesCommercialLeadSearch(item, lead, query), true, query);
  assert.equal(matchesCommercialLeadSearch(item, lead, "outra clinica"), false);
});
