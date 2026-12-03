export type LiaInteraction = {
  id: string;
  text: string;
  at: string;
  author: string;
  type?: string;
};

export function splitLiaInteractions(entries: LiaInteraction[]) {
  const comments: LiaInteraction[] = [],
    history: LiaInteraction[] = [];
  for (const entry of entries) {
    const type = (entry.type || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()
      .toLowerCase();
    (/^(comentario|comment)( interno)?$/.test(type) ? comments : history).push(
      entry,
    );
  }
  return {
    comments: comments.slice().reverse(),
    history: history.slice().reverse(),
  };
}
