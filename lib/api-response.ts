/** Stream large API payloads compressed, without buffering another JSON copy. */
export function apiResponse(
  request: Request,
  upstream: Response,
  extraHeaders: Record<string, string> = {},
) {
  const headers = new Headers({
    "content-type":
      upstream.headers.get("content-type") ?? "application/json; charset=utf-8",
    "cache-control": "no-store",
    ...extraHeaders,
  });
  const acceptsGzip = (request.headers.get("accept-encoding") ?? "")
    .split(",")
    .some((entry) => {
      const [encoding, ...options] = entry.trim().toLowerCase().split(";");
      const quality = options.find((option) => option.trim().startsWith("q="));
      return (
        encoding === "gzip" && (!quality || Number(quality.trim().slice(2)) > 0)
      );
    });
  let body = upstream.body;
  // No modo dev (Miniflare) o cabeçalho content-encoding é descartado e o corpo chegaria ao navegador
  // ainda comprimido, quebrando o JSON. Lá a compressão manual fica desligada.
  const devServer = Boolean(
    (import.meta as { env?: { DEV?: boolean } }).env?.DEV,
  );
  if (body && acceptsGzip && upstream.ok && !devServer) {
    body = body.pipeThrough(new CompressionStream("gzip"));
    headers.set("content-encoding", "gzip");
  }
  headers.set("vary", "Accept-Encoding");
  return new Response(body, { status: upstream.status, headers });
}
