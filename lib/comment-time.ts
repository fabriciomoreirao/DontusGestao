/** Data e hora de comentários no mesmo formato da conversa de Tarefas (ex.: 23/12/2026, 10:41). */
export function commentTime(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat("pt-BR", {
        dateStyle: "short",
        timeStyle: "short",
      }).format(date);
}
