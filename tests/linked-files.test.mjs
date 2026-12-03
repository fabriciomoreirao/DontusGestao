import test from "node:test";
import assert from "node:assert/strict";
import {
  linkedFileBlob,
  requireFileResponse,
  downloadLinkedFile,
} from "../lib/linked-files.ts";

test("preview preserves the original PDF bytes and does not turn API errors into files", async (t) => {
  const bytes = new Uint8Array([37, 80, 68, 70, 45, 49, 46, 55, 10, 0, 255]);
  t.mock.method(
    globalThis,
    "fetch",
    async () =>
      new Response(bytes, { headers: { "content-type": "application/pdf" } }),
  );
  const blob = await linkedFileBlob(
    "/api/workspace-files/id",
    "Currículo João.pdf",
  );
  assert.deepEqual(new Uint8Array(await blob.arrayBuffer()), bytes);
  await assert.rejects(
    requireFileResponse(
      Response.json({ detail: "Arquivo não encontrado" }, { status: 404 }),
      "contrato.pdf",
    ),
    /Arquivo não encontrado/,
  );
  await assert.rejects(
    requireFileResponse(Response.json({ id: "metadata" }), "contrato.pdf"),
    /não retornou o arquivo/,
  );
  assert.ok(
    await requireFileResponse(Response.json({ data: true }), "dados.json"),
  );
});

test("workspace downloads stream the linked endpoint with its original filename after a successful HEAD", async (t) => {
  const anchors = [],
    requests = [];
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const originalDocument = Object.getOwnPropertyDescriptor(
    globalThis,
    "document",
  );
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      location: {
        href: "http://localhost:3000/",
        origin: "http://localhost:3000",
      },
    },
  });
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      createElement: () => {
        const anchor = {
          click() {
            this.clicked = true;
          },
          remove() {},
        };
        anchors.push(anchor);
        return anchor;
      },
      body: { appendChild() {} },
    },
  });
  t.after(() => {
    if (originalWindow)
      Object.defineProperty(globalThis, "window", originalWindow);
    else delete globalThis.window;
    if (originalDocument)
      Object.defineProperty(globalThis, "document", originalDocument);
    else delete globalThis.document;
  });
  t.mock.method(globalThis, "fetch", async (url, options) => {
    requests.push({ url: String(url), method: options.method });
    return new Response(null, {
      headers: { "content-type": "application/pdf" },
    });
  });
  const url = "/api/workspace-files/504611f9-dfc0-461b-a662-022175344970";
  await downloadLinkedFile(url, "Currículo João.pdf");
  assert.equal(requests[0].method, "HEAD");
  assert.equal(new URL(requests[0].url).pathname, url);
  assert.equal(new URL(requests[0].url).searchParams.get("download"), "true");
  assert.equal(anchors[0].download, "Currículo João.pdf");
  assert.equal(anchors[0].href, requests[0].url);
  assert.equal(anchors[0].clicked, true);
});
