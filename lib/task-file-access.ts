/**
 * Turns a task attachment's proxied route (`/api/task-files/{id}`) into the URL the browser should load.
 *
 * When the API can sign a storage URL the browser fetches the file straight from storage, so image and
 * video bytes (and every range request of a video) skip the application servers. Anything else — files
 * kept in the database or on disk, local previews, API or network failures — keeps the original URL, which
 * still works exactly as before.
 */

const PROXIED_ROUTE = /^\/api\/task-files\/([^/?#]+)$/;
/** How long a direct storage URL may take to start loading before the proxied route takes over. */
export const DIRECT_LOAD_TIMEOUT_MS = 10_000;
// Renew a little before expiry so a URL handed to a <video> does not lapse right after it starts.
const RENEW_BEFORE_MS = 2 * 60_000;

export function taskFileIdFromUrl(url: string) {
  const match = PROXIED_ROUTE.exec(url);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return null;
  }
}

type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;

export function createTaskFileAccessResolver(
  fetcher: Fetcher = (input, init) => fetch(input, init),
  now: () => number = () => Date.now(),
) {
  const cache = new Map<string, { url: string; expiresAt: number }>();
  const pending = new Map<string, Promise<string>>();

  async function request(id: string, fallback: string) {
    try {
      const response = await fetcher(
        `/api/task-files/${encodeURIComponent(id)}/access`,
        { cache: "no-store" },
      );
      if (!response.ok) return fallback;
      const body = (await response.json()) as {
        url?: unknown;
        direct?: unknown;
        expiresAt?: unknown;
      };
      if (
        body?.direct !== true ||
        typeof body.url !== "string" ||
        !body.url.startsWith("https://") ||
        typeof body.expiresAt !== "string"
      )
        return fallback;
      const expiresAt = Date.parse(body.expiresAt);
      if (!Number.isFinite(expiresAt) || expiresAt - RENEW_BEFORE_MS <= now())
        return fallback;
      cache.set(id, { url: body.url, expiresAt });
      return body.url;
    } catch {
      return fallback;
    }
  }

  /** Resolves the URL to load; never rejects, and returns `url` itself whenever direct access is unavailable. */
  function resolve(url: string): Promise<string> {
    const id = taskFileIdFromUrl(url);
    if (!id) return Promise.resolve(url);
    const cached = cache.get(id);
    if (cached && cached.expiresAt - RENEW_BEFORE_MS > now())
      return Promise.resolve(cached.url);
    cache.delete(id);
    const running = pending.get(id);
    if (running) return running;
    const next = request(id, url).finally(() => pending.delete(id));
    pending.set(id, next);
    return next;
  }

  /** Drops a cached direct URL, e.g. after the browser failed to load it. */
  function forget(url: string) {
    const id = taskFileIdFromUrl(url);
    if (id) cache.delete(id);
  }

  return { resolve, forget };
}

export const taskFileAccess = createTaskFileAccessResolver();
