// Eventos gravados pelo sistema no CRM; os demais registros são contatos feitos pela equipe.
const SYSTEM_TYPES = new Set([
  "Movimentação",
  "Dados de campanha",
  "Transferência de CRM",
  "Qualificação",
  "Resultado comercial",
  "Responsável alterado",
  "Conta estratégica",
  "Chamado",
  "Retomada",
  "Venda direta",
  "Agendamento",
]);

export const isLeadSystemEvent = (type?: string) =>
  Boolean(type) && SYSTEM_TYPES.has(type as string);

type Entry = {
  type?: string;
  text: string;
  createdAt: string;
  author?: string;
  temperature?: string;
};
export type RetentionEntry = Entry & {
  source: "follow" | "comment";
  sourceIndex: number;
};

/**
 * Separa as tratativas (cronológicas) das movimentações (mais recente primeiro).
 * `sourceIndex` é a posição na lista original, usada para editar o comentário certo.
 */
export function splitRetentionHistory(lead: {
  follows: readonly Entry[];
  comments: readonly Entry[];
}) {
  const follows = lead.follows.map((entry, sourceIndex): RetentionEntry => ({
    ...entry,
    source: "follow",
    sourceIndex,
  }));
  const comments = lead.comments.map((entry, sourceIndex): RetentionEntry => ({
    ...entry,
    source: "comment",
    sourceIndex,
  }));
  return {
    treatments: [
      ...follows.filter((entry) => !isLeadSystemEvent(entry.type)),
      ...comments,
    ].sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    history: follows
      .filter((entry) => isLeadSystemEvent(entry.type))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  };
}
