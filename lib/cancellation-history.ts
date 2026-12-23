// Registros gravados pelo próprio sistema; qualquer outro tipo é um contato feito pela equipe.
const SYSTEM_TYPES = new Set([
  "Encaminhamento",
  "Documentos",
  "Alteração de responsável",
  "Tarefa criada",
]);

/**
 * Separa as tratativas (ordem cronológica) das movimentações (mais recente primeiro).
 * Registros sem tipo são os automáticos, como a abertura da solicitação.
 */
export function splitCancellationHistory<
  T extends { type?: string; taskId?: string },
>(entries: readonly T[]) {
  const treatments: T[] = [],
    history: T[] = [];
  for (const entry of entries) {
    const system =
      !entry.type || Boolean(entry.taskId) || SYSTEM_TYPES.has(entry.type);
    (system ? history : treatments).push(entry);
  }
  return { treatments, history: history.reverse() };
}
