import { apiRequestSignal } from "../../../lib/api-request.ts";
import {
  buildNotifications,
  type AppNotification,
  type NotificationData,
} from "../../../lib/notifications.ts";
import {
  notificationPage,
  readNotificationPageQuery,
} from "../../../lib/notification-pages.ts";
import { operationsApiHeaders } from "../../../lib/operations-api-headers.ts";

export const dynamic = "force-dynamic";

const responseHeaders = { "cache-control": "private, no-store" };
const maxCacheEntries = 32;
const maxCachedFeedLength = 4000;
const feedLifetimeMs = 30_000;

type Feed = {
  revision: string | null;
  entries: AppNotification[];
  expiresAt: number;
};
const feeds = new Map<string, Feed>();

async function feedKey(headers: Headers) {
  const session = headers.get("x-local-session");
  const identity = headers.get("oai-authenticated-user-email");
  if (!session && !identity) return null;
  const key = JSON.stringify([session, identity, headers.get("x-user-email")]);
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(key),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

function feedEntries(data: NotificationData, now: number) {
  const chat = data.internalChatModule;
  const records = buildNotifications(
    {
      ...data,
      // Keep the same recipient-resolution policy the workspace uses for record alerts.
      assignmentDirectory: undefined,
      internalChatModule: chat
        ? { currentUserId: chat.currentUserId, rooms: [] }
        : null,
    },
    now,
    { includeRead: true },
  );
  return [
    ...records,
    ...buildNotifications(
      {
        user: data.user,
        items: [],
        internalChatModule: chat,
      },
      now,
    ),
  ];
}

export async function POST(request: Request) {
  let input: unknown;
  try {
    const body = await request.text();
    if (body.length > 525_000)
      return Response.json(
        { detail: "Filtro de notificações muito grande." },
        { status: 413, headers: responseHeaders },
      );
    input = JSON.parse(body);
  } catch {
    return Response.json(
      { detail: "Filtro de notificações inválido." },
      { status: 400, headers: responseHeaders },
    );
  }
  if (!input || typeof input !== "object" || Array.isArray(input))
    return Response.json(
      { detail: "Filtro de notificações inválido." },
      { status: 400, headers: responseHeaders },
    );

  try {
    const headers = operationsApiHeaders(request);
    headers.delete("content-type");
    headers.delete("if-none-match");
    const key = await feedKey(headers);
    const cached = key ? feeds.get(key) : undefined;
    if (cached?.revision && Date.now() < cached.expiresAt)
      headers.set("if-none-match", cached.revision);
    const base = (
      process.env.API_INTERNAL_URL ?? "http://localhost:8080"
    ).replace(/\/$/, "");
    const upstream = await fetch(base + "/api/operations/notification-source", {
      headers,
      cache: "no-store",
      signal: apiRequestSignal(request),
    });
    let entries: AppNotification[];
    if (upstream.status === 304 && cached) {
      entries = cached.entries;
    } else {
      if (!upstream.ok) {
        if (key) feeds.delete(key);
        return new Response(upstream.body, {
          status: upstream.status,
          headers: {
            ...responseHeaders,
            "content-type":
              upstream.headers.get("content-type") ?? "application/json",
          },
        });
      }
      const data = (await upstream.json()) as NotificationData;
      const now = Date.now();
      entries = feedEntries(data, now);
      const revision = upstream.headers.get("etag");
      if (key && revision && entries.length <= maxCachedFeedLength) {
        feeds.delete(key);
        while (feeds.size >= maxCacheEntries) {
          const oldest = feeds.keys().next().value;
          if (oldest === undefined) break;
          feeds.delete(oldest);
        }
        feeds.set(key, { revision, entries, expiresAt: now + feedLifetimeMs });
      }
    }
    return Response.json(
      notificationPage(
        entries,
        readNotificationPageQuery(input as Record<string, unknown>),
      ),
      { headers: responseHeaders },
    );
  } catch {
    return Response.json(
      { detail: "Não foi possível carregar as notificações." },
      { status: 503, headers: responseHeaders },
    );
  }
}
