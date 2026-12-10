import { operationsApiHeaders } from "../../../lib/operations-api-headers.ts";
import { apiResponse } from "../../../lib/api-response.ts";
import { apiRequestSignal } from "../../../lib/api-request.ts";

export const dynamic = "force-dynamic";

const apiBase = () =>
  (process.env.API_INTERNAL_URL ?? "http://localhost:8080").replace(/\/$/, "");

async function proxy(request: Request) {
  try {
    const incoming = operationsApiHeaders(request);

    const response = await fetch(`${apiBase()}/api/operations`, {
      method: request.method,
      headers: incoming,
      body:
        request.method === "GET" || request.method === "HEAD"
          ? undefined
          : await request.text(),
      cache: "no-store",
      signal: apiRequestSignal(request),
    });

    return apiResponse(request, response, {
      "x-dontus-api": "aspnet-core",
      "x-dontus-realtime-cursor":
        response.headers.get("x-dontus-realtime-cursor") ?? "",
      "x-dontus-operations-cursor":
        response.headers.get("x-dontus-operations-cursor") ?? "",
    });
  } catch (error) {
    const detail =
      error instanceof Error &&
      (error.name === "AbortError" || error.name === "TimeoutError")
        ? "A API C# não respondeu dentro do tempo esperado."
        : "A API C# está indisponível. Inicie o ambiente com Docker Compose.";
    return Response.json(
      {
        type: "https://dontus.local/problems/api-unavailable",
        title: "Backend indisponível",
        status: 503,
        detail,
        correlationId: crypto.randomUUID(),
      },
      { status: 503 },
    );
  }
}

export async function GET(request: Request) {
  return proxy(request);
}

export async function POST(request: Request) {
  return proxy(request);
}
