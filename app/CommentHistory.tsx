"use client";

import {
  Children,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ChevronDown, History } from "lucide-react";

const isScrollable = (element: HTMLElement | null | undefined) => {
  if (!element) return false;
  const overflow = getComputedStyle(element).overflowY;
  return (
    (overflow === "auto" || overflow === "scroll") &&
    element.scrollHeight > element.clientHeight + 1
  );
};

/**
 * Lista de comentários/histórico no mesmo padrão do detalhe de tarefas. Mantém as ações e
 * permissões que cada módulo coloca nas linhas; só muda a ordem e a paginação:
 * - comentários: os mais recentes embaixo, junto do campo de escrita, e o botão
 *   "Ver mensagens anteriores" em cima;
 * - histórico (`variant="history"`): os mais recentes em cima e "Ver mais histórico" embaixo.
 * `newestFirst` diz em que ordem o módulo entrega as linhas.
 */
export default function CommentHistory({
  children,
  newestFirst = true,
  label = "comentários",
  pageSize = 5,
  variant = "comments",
}: {
  children: ReactNode;
  newestFirst?: boolean;
  label?: string;
  /** Mantido por compatibilidade: a lista agora sempre carrega aos poucos. */
  progressive?: boolean;
  pageSize?: number;
  variant?: "comments" | "history";
}) {
  const initial = Math.max(5, pageSize);
  const [limit, setLimit] = useState(initial);
  const wrapper = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const keepFromBottom = useRef<{ element: HTMLElement; offset: number }>(null);
  const historyId = useId();
  const rows = Children.toArray(children);
  const history = variant === "history";
  // Comentários em ordem cronológica (antigos em cima); histórico do mais novo para o mais antigo.
  const ordered = history === newestFirst ? rows : [...rows].reverse();
  const visible = history ? ordered.slice(0, limit) : ordered.slice(-limit);
  const remaining = Math.max(0, ordered.length - limit);

  // Contêiner que de fato rola a lista: a própria lista ou o bloco que a envolve na tela.
  const scroller = () =>
    [list.current, wrapper.current, wrapper.current?.parentElement].find(
      (element): element is HTMLDivElement => isScrollable(element),
    );

  // Ao abrir, comentários começam no fim, como na conversa da tarefa.
  useLayoutEffect(() => {
    if (history) return;
    const element = scroller();
    if (element) element.scrollTop = element.scrollHeight;
    // Só na montagem: depois disso a posição é do usuário.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Ao carregar mensagens anteriores, a mensagem que estava na tela continua no mesmo lugar.
  useLayoutEffect(() => {
    const saved = keepFromBottom.current;
    if (!saved) return;
    keepFromBottom.current = null;
    saved.element.scrollTop = saved.element.scrollHeight - saved.offset;
  }, [limit]);

  const loadMore = () => {
    const element = !history ? scroller() : undefined;
    if (element)
      keepFromBottom.current = {
        element,
        offset: element.scrollHeight - element.scrollTop,
      };
    setLimit((value) => value + 10);
  };

  const moreButton = remaining > 0 && (
    <button
      type="button"
      className={`shared-comment-more ${history ? "task-see-more" : "task-older-messages"}`}
      onClick={loadMore}
      aria-controls={historyId}
    >
      {history ? <ChevronDown size={15} /> : <History size={15} />}
      {history
        ? `Ver mais histórico (${remaining})`
        : `Ver mensagens anteriores (${remaining})`}
    </button>
  );

  return (
    <div
      ref={wrapper}
      className={`shared-comment-history ${history ? "is-history" : "is-comments"}`}
    >
      {!history && moreButton}
      <div
        className="shared-comment-rows"
        ref={list}
        id={historyId}
        role="region"
        aria-label={`Histórico de ${label}`}
      >
        {visible}
      </div>
      {history && moreButton}
    </div>
  );
}
