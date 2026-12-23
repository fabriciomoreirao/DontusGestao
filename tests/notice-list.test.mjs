import assert from "node:assert/strict";
import test from "node:test";
import { groupNotices } from "../lib/notice-list.ts";

const now = Date.parse("2026-12-23T15:00:00Z");
const notices = [
  { id: "old", isRead: true, publishedAt: "2026-12-20T12:00:00Z" },
  { id: "early", isRead: false, publishedAt: "2026-12-23T12:00:00Z" },
  { id: "late", isRead: false, publishedAt: "2026-12-23T14:00:00Z" },
  // 23h30 do dia 22 em Brasília
  { id: "yesterday", isRead: false, publishedAt: "2026-12-23T02:30:00Z" },
];
const ids = (result) =>
  result.groups.map((group) => [
    group.label,
    group.items.map((item) => item.id),
  ]);

test("separa os avisos por dia, dos mais novos para os mais antigos", () => {
  assert.deepEqual(ids(groupNotices(notices, "all", new Set(), 30, now)), [
    ["Hoje", ["late", "early"]],
    ["Anteriores", ["yesterday", "old"]],
  ]);
});

test("não lidos mantêm o aviso que acabou de ser aberto", () => {
  assert.deepEqual(ids(groupNotices(notices, "unread", new Set(), 30, now)), [
    ["Hoje", ["late", "early"]],
    ["Anteriores", ["yesterday"]],
  ]);
  assert.deepEqual(
    ids(groupNotices(notices, "unread", new Set(["old"]), 30, now))[1],
    ["Anteriores", ["yesterday", "old"]],
  );
});

test("limita a lista e informa quantos faltam", () => {
  const result = groupNotices(notices, "all", new Set(), 3, now);
  assert.equal(result.remaining, 1);
  assert.equal(result.groups.flatMap((group) => group.items).length, 3);
});
