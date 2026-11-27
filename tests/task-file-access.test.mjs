import assert from "node:assert/strict";
import test from "node:test";
import {
  createTaskFileAccessResolver,
  taskFileIdFromUrl,
} from "../lib/task-file-access.ts";

const NOW = Date.parse("2026-11-27T12:00:00Z");
const direct = (url, minutes = 60) =>
  Response.json({
    url,
    direct: true,
    expiresAt: new Date(NOW + minutes * 60_000).toISOString(),
  });

test("só reconhece a rota de anexos de tarefa", () => {
  assert.equal(taskFileIdFromUrl("/api/task-files/abc-123"), "abc-123");
  assert.equal(taskFileIdFromUrl("blob:http://localhost/abc"), null);
  assert.equal(taskFileIdFromUrl("/api/task-files/abc/access"), null);
  assert.equal(taskFileIdFromUrl("/api/suggestion-files/abc"), null);
  assert.equal(taskFileIdFromUrl("https://storage.example.test/x"), null);
});

test("usa a URL direta do armazenamento e reaproveita enquanto válida", async () => {
  const calls = [];
  const resolver = createTaskFileAccessResolver(async (url, init) => {
    calls.push(url);
    assert.equal(init.cache, "no-store");
    return direct("https://storage.example.test/video?sig=1");
  }, () => NOW);
  assert.equal(
    await resolver.resolve("/api/task-files/video-id"),
    "https://storage.example.test/video?sig=1",
  );
  assert.equal(
    await resolver.resolve("/api/task-files/video-id"),
    "https://storage.example.test/video?sig=1",
  );
  assert.deepEqual(calls, ["/api/task-files/video-id/access"]);
});

test("pedidos simultâneos do mesmo anexo fazem uma única consulta", async () => {
  let calls = 0;
  const resolver = createTaskFileAccessResolver(async () => {
    calls++;
    return direct("https://storage.example.test/a");
  }, () => NOW);
  const [first, second] = await Promise.all([
    resolver.resolve("/api/task-files/a"),
    resolver.resolve("/api/task-files/a"),
  ]);
  assert.equal(first, second);
  assert.equal(calls, 1);
});

test("renova a URL perto de expirar e depois de forget", async () => {
  let now = NOW;
  let calls = 0;
  const resolver = createTaskFileAccessResolver(async () => {
    calls++;
    // A API assina sempre a partir do horário atual.
    return direct(
      `https://storage.example.test/a?sig=${calls}`,
      60 + (now - NOW) / 60_000,
    );
  }, () => now);
  await resolver.resolve("/api/task-files/a");
  now = NOW + 59 * 60_000; // a menos de 2 minutos de expirar
  assert.equal(
    await resolver.resolve("/api/task-files/a"),
    "https://storage.example.test/a?sig=2",
  );
  resolver.forget("/api/task-files/a");
  assert.equal(
    await resolver.resolve("/api/task-files/a"),
    "https://storage.example.test/a?sig=3",
  );
});

test("mantém a rota atual quando não há acesso direto ou algo falha", async () => {
  const original = "/api/task-files/file-id";
  const responses = [
    Response.json({ url: original, direct: false, expiresAt: null }),
    Response.json({ detail: "Sem acesso" }, { status: 403 }),
    Response.json({ url: "http://inseguro.test/x", direct: true, expiresAt: new Date(NOW + 3_600_000).toISOString() }),
    Response.json({ url: "https://storage.example.test/x", direct: true, expiresAt: "invalida" }),
    direct("https://storage.example.test/quase-expirada", 1),
    new Response("<html>gateway</html>", { status: 200 }),
  ];
  for (const response of responses) {
    const resolver = createTaskFileAccessResolver(async () => response, () => NOW);
    assert.equal(await resolver.resolve(original), original);
  }
  const offline = createTaskFileAccessResolver(async () => {
    throw new Error("offline");
  }, () => NOW);
  assert.equal(await offline.resolve(original), original);
});

test("prévias locais não consultam a API", async () => {
  let calls = 0;
  const resolver = createTaskFileAccessResolver(async () => {
    calls++;
    return direct("https://storage.example.test/x");
  }, () => NOW);
  assert.equal(
    await resolver.resolve("blob:http://localhost/arquivo"),
    "blob:http://localhost/arquivo",
  );
  assert.equal(calls, 0);
});
