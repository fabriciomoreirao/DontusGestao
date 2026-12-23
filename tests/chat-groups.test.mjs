import assert from "node:assert/strict";
import test from "node:test";
import { chatTypingLabel, continuesChatGroup } from "../lib/chat-groups.ts";

const at = (senderUserId, createdAt) => ({ senderUserId, createdAt });

test("agrupa mensagens seguidas da mesma pessoa em até 5 minutos", () => {
  const first = at("a", "2026-12-23T14:00:00Z");
  assert.equal(
    continuesChatGroup(first, at("a", "2026-12-23T14:05:00Z")),
    true,
  );
  assert.equal(
    continuesChatGroup(first, at("a", "2026-12-23T14:05:01Z")),
    false,
  );
  assert.equal(
    continuesChatGroup(first, at("b", "2026-12-23T14:00:10Z")),
    false,
  );
  assert.equal(continuesChatGroup(undefined, first), false);
});

test("a virada do dia em Brasília começa um grupo novo", () => {
  assert.equal(
    continuesChatGroup(
      at("a", "2026-12-24T02:59:00Z"),
      at("a", "2026-12-24T03:01:00Z"),
    ),
    false,
  );
});

test("texto de digitando fica curto com várias pessoas", () => {
  assert.equal(chatTypingLabel([]), "");
  assert.equal(chatTypingLabel(["Ana Lima"]), "Ana Lima está digitando");
  assert.equal(
    chatTypingLabel(["Ana Lima", "Bia Souza"]),
    "Ana e Bia estão digitando",
  );
  assert.equal(
    chatTypingLabel(["Ana Lima", "Bia Souza", "Caio Reis"]),
    "Ana e mais 2 estão digitando",
  );
});
