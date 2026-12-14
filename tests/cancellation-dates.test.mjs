import assert from "node:assert/strict";
import test from "node:test";
import {
  cancellationDate,
  cancellationDateError,
  cancellationDateTime,
  cancellationMonthLabel,
  cancellationPhoneError,
} from "../lib/cancellation-dates.ts";

test("valida as datas digitadas no formulário", () => {
  assert.equal(cancellationDateError("2026-11-05", "data", true), "");
  assert.equal(cancellationDateError("", "data de adesão"), "");
  assert.match(cancellationDateError("", "data da solicitação", true), /Informe a data/);
  for (const value of ["202026-07-21", "2026-02-31", "1999-12-31", "2101-01-01", "21/07/2026"])
    assert.match(cancellationDateError(value, "data"), /válida/, value);
});

test("valida o telefone com DDD, com ou sem 55", () => {
  for (const value of ["(11) 91234-5678", "11912345678", "(31) 3333-4444", "+55 11 91234-5678", "5531996037728"])
    assert.equal(cancellationPhoneError(value), "", value);
  for (const value of ["", "123", "(11) 1234-567", "(01) 91234-5678", "11 81234-56789", "abc11912345678", "(11) 91234-5678 ramal 2"])
    assert.match(cancellationPhoneError(value), /telefone válido/, value);
});

test("datas válidas continuam formatadas em pt-BR", () => {
  assert.equal(cancellationDate("2026-11-05"), "05/11/2026");
  assert.equal(cancellationDate("2026-11-05T18:29:41.708Z"), "05/11/2026");
  assert.match(cancellationDateTime("2026-11-09T18:29:41.708Z"), /09\/11\/2026/);
  assert.match(cancellationMonthLabel("2026-11"), /novembro de 2026/);
});

test("data inválida, vazia ou fora do padrão vira traço em vez de erro", () => {
  for (const value of [
    undefined,
    null,
    "",
    "inválida",
    "21/07/2026",
    "202026-07-21",
    "2026-13-45",
    "2026-02-31x",
    42,
    {},
  ]) {
    assert.doesNotThrow(() => cancellationDate(value), String(value));
    assert.equal(cancellationDate(value), "—", String(value));
  }
  for (const value of [undefined, "", "ontem", "2026-99-99T99:99", 42, {}]) {
    assert.doesNotThrow(() => cancellationDateTime(value), String(value));
    assert.equal(cancellationDateTime(value), "—", String(value));
  }
  for (const value of [undefined, "", "202026-07", "2026-13", "abc", 7]) {
    assert.doesNotThrow(() => cancellationMonthLabel(value), String(value));
    assert.equal(cancellationMonthLabel(value), "—", String(value));
  }
});
