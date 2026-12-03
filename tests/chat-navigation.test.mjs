import test from "node:test";
import assert from "node:assert/strict";
import { chatMessageWindow } from "../lib/chat-navigation.ts";

test("locating an old reply keeps the original visible without rendering the entire conversation", () => {
  const messages = Array.from({ length: 10_000 }, (_, index) => ({
    id: String(index),
  }));
  for (const target of [0, 50, 5000, 9999]) {
    const window = chatMessageWindow(messages, 100, String(target));
    assert.ok(window.focused);
    assert.ok(window.messages.length <= 100);
    assert.ok(window.messages.some((message) => message.id === String(target)));
  }
  assert.deepEqual(
    chatMessageWindow(messages, 100).messages,
    messages.slice(-100),
  );
  assert.equal(chatMessageWindow(messages, 100, "missing").focused, false);
});

test("a context response and recent messages can return to the latest page without losing the original", () => {
  const context = Array.from({ length: 41 }, (_, index) => ({
    id: `old-${index}`,
  }));
  const recent = Array.from({ length: 150 }, (_, index) => ({
    id: `new-${index}`,
  }));
  const messages = [...context, ...recent];
  assert.ok(
    chatMessageWindow(messages, 100, "old-20").messages.every((message) =>
      message.id.startsWith("old-"),
    ),
  );
  assert.equal(chatMessageWindow(messages, 100).messages[0].id, "new-50");
  assert.ok(
    chatMessageWindow(messages, 120, "new-50").messages.length >
      chatMessageWindow(messages, 100, "new-50").messages.length,
  );
});
