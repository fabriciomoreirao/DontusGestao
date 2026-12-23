import { readFile } from "node:fs/promises";
import test from "node:test";
import assert from "node:assert/strict";
import {
  notificationPage,
  readNotificationPageQuery,
} from "../lib/notification-pages.ts";

const rows = Array.from({ length: 24 }, (_, index) => ({
  id: (index === 0 ? "arrival-" : "task-") + index,
  title: "Revisão de pagamento " + index,
  meta: "",
  category: index === 0 ? "arrival" : "task",
  module: "tasks",
  sourceId: String(index),
  at: new Date(Date.UTC(2026, 11, 10, 2, index)).toISOString(),
  read: index === 23,
}));

test("the server sends at most ten rows, with a stable order and the real total", () => {
  const first = notificationPage(
    rows,
    readNotificationPageQuery({ page: 1, pageSize: 100 }),
  );
  const next = notificationPage(rows, readNotificationPageQuery({ page: 2 }));
  const last = notificationPage(rows, readNotificationPageQuery({ page: 99 }));
  assert.equal(first.rows.length, 10);
  assert.equal(first.total, 24);
  assert.equal(next.rows.length, 10);
  assert.equal(last.page, 3);
  assert.equal(last.rows.length, 4);
  assert.equal(
    new Set([...first.rows, ...next.rows, ...last.rows].map((row) => row.id))
      .size,
    24,
  );
});

test("search, category, status, period and ordering are applied before paging", () => {
  const query = readNotificationPageQuery({
    query: "REVISAO",
    category: "task",
    status: "unread",
    sort: "oldest",
    from: "2026-12-09",
    to: "2026-12-09",
    timeZone: "America/Sao_Paulo",
    dismissedIds: ["arrival-0", "task-1"],
  });
  const page = notificationPage(rows, query);
  assert.equal(page.rows[0].id, "task-1");
  assert.equal(page.total, 22);
  assert.equal(page.unreadCount, 22);
  assert.equal(page.totalAll, 24);
  assert.deepEqual(page.categoryCounts, { task: 22 });
  assert.equal(page.selectableCount, 22);
  const read = notificationPage(rows, {
    ...query,
    filters: { ...query.filters, status: "read", categories: [] },
  });
  assert.deepEqual(
    read.rows.map((row) => row.id),
    ["arrival-0", "task-23"],
  );
  assert.ok(read.rows.every((row) => row.read));
});

test("chat unread rows cannot be selected for the non-chat bulk read action", () => {
  const [row] = rows;
  const feed = [{ ...row, id: "chat-1", category: "chat" }];
  const page = notificationPage(
    feed,
    readNotificationPageQuery({ status: "unread" }),
  );
  assert.equal(page.unreadCount, 1);
  assert.equal(page.selectableCount, 0);
});

test("notification API uses the authenticated source, reuses a validated revision and returns only a page", async (t) => {
  const { POST } = await import("../app/api/notifications/route.ts");
  const source = {
    user: {
      email: "ana@test",
      displayName: "Ana",
      department: "",
      permissions: [{ screen: "tasks", canView: true }],
    },
    items: [],
    taskModule: {
      collaborators: [],
      tasks: [
        {
          id: "task",
          title: "Revisão",
          assigneeUserId: null,
          assigneeName: "",
        },
      ],
      notifications: rows.map((row) => ({
        id: row.id,
        taskId: "task",
        eventType: "assigned",
        message: row.title,
        read: row.read,
        createdAt: row.at,
      })),
    },
  };
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.match(url, /\/api\/operations\/notification-source$/);
    calls.push(options.headers.get("if-none-match"));
    const session = options.headers.get("x-local-session");
    if (session !== "test-notification-session")
      return Response.json({ detail: "Sessão inválida." }, { status: 401 });
    if (calls.length === 4)
      return Response.json({ detail: "Sessão expirada." }, { status: 401 });
    if (options.headers.get("if-none-match") === '"notification-revision"')
      return new Response(null, { status: 304 });
    return Response.json(source, {
      headers: { etag: '"notification-revision"' },
    });
  });
  const request = (session, page) =>
    new Request("http://localhost/api/notifications", {
      method: "POST",
      headers: {
        cookie: "dontus_session=" + session,
        "content-type": "application/json",
      },
      body: JSON.stringify({ page, query: "revisao", category: "task" }),
    });

  const first = await (
    await POST(request("test-notification-session", 1))
  ).json();
  const second = await (
    await POST(request("test-notification-session", 2))
  ).json();
  const denied = await POST(request("other-session", 1));
  const revoked = await POST(request("test-notification-session", 3));
  assert.equal(first.total, 24);
  assert.equal(first.rows.length, 10);
  assert.equal(second.rows.length, 10);
  assert.notEqual(first.rows[0].id, second.rows[0].id);
  assert.equal(denied.status, 401);
  assert.equal(revoked.status, 401);
  assert.deepEqual(calls, [
    null,
    '"notification-revision"',
    null,
    '"notification-revision"',
  ]);
});

test("uma notificação de chat dispensada no sino aparece como lida na página", () => {
  const chat = (id) => ({
    id,
    sourceId: "sala",
    category: "chat",
    title: "Equipe",
    meta: "Chat interno",
    module: "internalChat",
    at: "2026-12-23T12:00:00Z",
  });
  const page = notificationPage([chat("chat-sala-1"), chat("chat-sala-2")], {
    page: 1,
    filters: {
      query: "",
      status: "all",
      categories: [],
      from: "",
      to: "",
      sort: "recent",
    },
    dismissedIds: ["chat-sala-1"],
    timeZone: "America/Sao_Paulo",
  });
  assert.equal(page.unreadCount, 1);
  assert.equal(page.rows.find((row) => row.id === "chat-sala-1").read, true);
});

test("ler um evento no sino vale só neste navegador e não confirma a presença", async () => {
  const notice = (id, meta) => ({
    id,
    sourceId: id,
    category: "notice",
    title: id,
    meta,
    module: "notices",
    at: "2026-12-23T12:00:00Z",
  });
  const page = notificationPage(
    [notice("notice-evento", "Evento"), notice("notice-aviso", "Aviso")],
    {
      page: 1,
      filters: {
        query: "",
        status: "all",
        categories: [],
        from: "",
        to: "",
        sort: "recent",
      },
      dismissedIds: ["notice-evento", "notice-aviso"],
      timeZone: "America/Sao_Paulo",
    },
  );
  const read = (id) => page.rows.find((row) => row.id === id).read;
  assert.equal(read("notice-evento"), true);
  // O aviso comum só conta como lido quando o servidor confirma.
  assert.equal(read("notice-aviso"), false);

  const app = await readFile(
    new URL("../app/OperationsApp.tsx", import.meta.url),
    "utf8",
  );
  const requests = app.slice(
    app.indexOf("const notificationReadRequests = ("),
    app.indexOf("const dismissNotificationsLocally = ("),
  );
  assert.match(
    requests,
    /entry\.category === "notice" && !isEventNotice\(entry\)[\s\S]*?markNoticeRead/,
  );
});
