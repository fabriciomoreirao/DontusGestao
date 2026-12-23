"use client";
import { useSyncExternalStore } from "react";
import { chatTypingStore } from "@/lib/chat-typing";
import { chatTypingLabel, continuesChatGroup } from "@/lib/chat-groups";

export default function ChatTypingIndicator({
  roomId,
  self,
  members,
  users,
  lastMessage,
  now,
}: {
  roomId: string;
  self: string;
  members: string[];
  users: Array<{ id: string; name: string; photoDataUrl: string }>;
  lastMessage?: { senderUserId: string; createdAt: string };
  now: number;
}) {
  useSyncExternalStore(
    chatTypingStore.subscribe,
    chatTypingStore.snapshot,
    () => 0,
  );
  const people = chatTypingStore
    .users(roomId, self)
    .filter((id) => members.includes(id))
    .map((id) => users.find((user) => user.id === id))
    .filter((person) => person !== undefined);
  if (!people.length) return null;
  const label = chatTypingLabel(people.map((person) => person.name));
  const single = people.length === 1;
  // Continua as mensagens de quem está digitando sem repetir foto e nome.
  const grouped =
    single &&
    continuesChatGroup(lastMessage, {
      senderUserId: people[0].id,
      createdAt: now,
    });
  return (
    <div
      className={`internal-chat-typing${grouped ? " grouped" : ""}`}
      role="status"
      aria-label={label}
    >
      {grouped ? (
        <span className="internal-chat-avatar-space" aria-hidden="true" />
      ) : (
        <div className="internal-chat-typing-photos">
          {people.slice(0, 3).map((person) => (
            <span
              key={person.id}
              className="internal-chat-typing-photo"
              role={person.photoDataUrl ? "img" : undefined}
              aria-label={
                person.photoDataUrl ? `Foto de ${person.name}` : undefined
              }
              style={
                person.photoDataUrl
                  ? { backgroundImage: `url("${person.photoDataUrl}")` }
                  : undefined
              }
            >
              {!person.photoDataUrl && <span>{initials(person.name)}</span>}
            </span>
          ))}
        </div>
      )}
      <div className="internal-chat-typing-body">
        {single && !grouped && <strong>{people[0].name}</strong>}
        <span className="internal-chat-typing-bubble" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        {!single && <span className="internal-chat-typing-label">{label}</span>}
      </div>
    </div>
  );
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase() || "?";
