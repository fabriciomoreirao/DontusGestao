import test from "node:test";
import assert from "node:assert/strict";
import {
  EMPTY_NOTIFICATION_FILTERS,
  countByCategory,
  filterNotifications,
  groupNotificationsByDay,
  hasActiveFilters,
  mergeNotifications,
  notificationDayLabel,
} from "../lib/notification-filters.ts";

const at = (day, hour = 10) => new Date(2026, 11, day, hour, 0).toISOString();
const make = (id, category, day, extra = {}) => ({
  id,
  title: id,
  meta: "",
  module: "tasks",
  at: at(day),
  sourceId: id,
  category,
  ...extra,
});
const list = [
  make("a", "task", 9, {
    display: {
      actor: "Ana Mialich",
      action: "comentou na tarefa",
      subject: "Ajuste do Pré-cadastro",
      reference: "T260092",
    },
  }),
  make("b", "chat", 8),
  make("c", "notice", 8, { title: "Reunião geral" }),
  make("d", "task", 1),
];
const unread = new Set(["a", "b"]);

test("une não lidas e lidas sem repetir", () => {
  const merged = mergeNotifications([list[0]], [list[0], list[3]]);
  assert.deepEqual(
    merged.map((entry) => entry.id),
    ["a", "d"],
  );
});

test("filtra por situação, tipo, período e busca sem diferenciar acentos", () => {
  const run = (patch) =>
    filterNotifications(
      list,
      { ...EMPTY_NOTIFICATION_FILTERS, ...patch },
      unread,
    ).map((entry) => entry.id);
  assert.deepEqual(run({}), ["a", "b", "c", "d"]);
  assert.deepEqual(run({ status: "unread" }), ["a", "b"]);
  assert.deepEqual(run({ status: "read" }), ["c", "d"]);
  assert.deepEqual(run({ categories: ["task"] }), ["a", "d"]);
  assert.equal(run({ from: "2026-12-08", to: "2026-12-08" }).length, 2);
  assert.deepEqual(run({ query: "pre-cadastro" }), ["a"]);
  assert.deepEqual(run({ query: "t260092" }), ["a"]);
  assert.deepEqual(run({ sort: "oldest" })[0], "d");
});

test("conta por tipo, agrupa por dia e identifica filtros ativos", () => {
  assert.deepEqual(countByCategory(list), { task: 2, chat: 1, notice: 1 });
  const now = new Date(2026, 11, 9, 15).getTime();
  const groups = groupNotificationsByDay(
    filterNotifications(list, EMPTY_NOTIFICATION_FILTERS, unread),
    now,
  );
  assert.deepEqual(
    groups.map((group) => group.label),
    ["Hoje", "Ontem", "terça-feira, 01/12/2026"],
  );
  assert.equal(notificationDayLabel("", now), "Sem data");
  assert.equal(hasActiveFilters(EMPTY_NOTIFICATION_FILTERS), false);
  assert.equal(
    hasActiveFilters({ ...EMPTY_NOTIFICATION_FILTERS, query: " x" }),
    true,
  );
});
