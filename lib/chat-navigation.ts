export function chatMessageWindow<T extends { id: string }>(
  messages: T[],
  limit: number,
  focusedId?: string,
  contextAfter = 20,
) {
  const index = focusedId
    ? messages.findIndex((message) => message.id === focusedId)
    : -1;
  const end =
    index < 0
      ? messages.length
      : Math.min(messages.length, index + contextAfter + 1);
  const start = Math.max(0, end - Math.max(1, limit));
  return {
    messages: messages.slice(start, end),
    hasEarlier: start > 0,
    focused: index >= 0,
  };
}
