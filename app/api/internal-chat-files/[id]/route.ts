import { apiRequestSignal } from "@/lib/api-request";
export const dynamic = "force-dynamic";

const apiBase = () =>
  (process.env.API_INTERNAL_URL ?? "http://localhost:8080").replace(/\/$/, "");
const headerValue = (value: string) => encodeURIComponent(value);

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const headers = new Headers({
    "x-user-email": headerValue(
      request.headers.get("oai-authenticated-user-email") ??
        process.env.LOCAL_USER_EMAIL ??
        "gestor@dontus.local",
    ),
    "x-user-name": headerValue(process.env.LOCAL_USER_NAME ?? "Gestor Dontus"),
    "x-user-role": headerValue(
      process.env.LOCAL_USER_ROLE ?? "Administrador técnico",
    ),
  });
  const localSession = request.headers
    .get("cookie")
    ?.match(/(?:^|;\s*)dontus_session=([^;]+)/)?.[1];
  if (localSession)
    headers.set("x-local-session", decodeURIComponent(localSession));
  const range = request.headers.get("range");
  if (range) headers.set("range", range);
  const width = new URL(request.url).searchParams.get("w");
  const search = width && /^\d{1,5}$/.test(width) ? `?w=${width}` : "";
  try {
    const response = await fetch(
      `${apiBase()}/api/internal-chats/attachments/${encodeURIComponent(id)}${search}`,
      {
        headers,
        cache: "no-store",
        signal: apiRequestSignal(request),
      },
    );
    const responseHeaders = new Headers();
    [
      "content-type",
      "content-length",
      "content-range",
      "accept-ranges",
    ].forEach((name) => {
      const value = response.headers.get(name);
      if (value) responseHeaders.set(name, value);
    });
    responseHeaders.set(
      "cache-control",
      response.ok
        ? (response.headers.get("cache-control") ?? "private, max-age=60")
        : "no-store",
    );
    return new Response(response.body, {
      status: response.status,
      headers: responseHeaders,
    });
  } catch {
    return Response.json(
      { detail: "Arquivo temporariamente indisponível." },
      { status: 503 },
    );
  }
}
