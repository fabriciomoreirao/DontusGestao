import { chatDayKey } from "./chat-days.ts";

export const CHAT_GROUP_WINDOW = 5 * 60_000;

type GroupedMessage = {
  senderUserId: string;
  createdAt: string | number | Date;
};

/** Mensagem que continua a anterior: mesma pessoa, mesmo dia e até 5 minutos de diferença. */
export function continuesChatGroup(
  previous: GroupedMessage | undefined,
  current: GroupedMessage,
) {
  if (!previous || previous.senderUserId !== current.senderUserId) return false;
  const gap =
    new Date(current.createdAt).getTime() -
    new Date(previous.createdAt).getTime();
  return (
    Math.abs(gap) <= CHAT_GROUP_WINDOW &&
    chatDayKey(previous.createdAt) === chatDayKey(current.createdAt)
  );
}

const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;

/** Texto curto de quem está digitando; em grupos grandes não lista todo mundo. */
export function chatTypingLabel(names: string[]) {
  if (!names.length) return "";
  if (names.length === 1) return `${names[0]} está digitando`;
  if (names.length === 2)
    return `${firstName(names[0])} e ${firstName(names[1])} estão digitando`;
  return `${firstName(names[0])} e mais ${names.length - 1} estão digitando`;
}
