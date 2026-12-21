/**
 * The HTTP layer of the stats function: request in, response out.
 *
 * Platform-neutral on purpose: it knows nothing about Scaleway or Postgres.
 * The Scaleway adapter (piece 4) translates its event into an HttpRequest,
 * and the store (piece 3) is passed in, so tests can use a fake one.
 *
 * Logs nothing, ever: no request, no error details (decisions #32).
 */
import { dayOf, parseEvent, type StatsEvent } from "./events";

export interface HttpRequest {
  readonly method: string;
  /** Header names in any case; looked up case-insensitively. */
  readonly headers: Readonly<Record<string, string | undefined>>;
  readonly body: string;
}

export interface HttpResponse {
  readonly status: number;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: string;
}

/** Where counts go. PostgresStore implements it; tests use a fake. */
export interface StatsStore {
  /** Add one to `event`'s counter for `day` ("YYYY-MM-DD"). */
  increment(event: StatsEvent, day: string): Promise<void>;
}

/** Everything the handler needs from outside, passed in (dependency injection). */
export interface HandlerDeps {
  readonly store: StatsStore;
  /** Sites allowed to send, e.g. ["https://asrs-test.pages.dev"]. */
  readonly allowedOrigins: readonly string[];
  /** The clock, passed in so tests can fix the day. */
  readonly now: () => Date;
}

/** A real body is about 25 bytes; anything far bigger is not from our page. */
export const MAX_BODY_BYTES = 1024;

export async function handleStats(request: HttpRequest, deps: HandlerDeps): Promise<HttpResponse> {
  const header = (name: string) =>
    Object.entries(request.headers).find(([key]) => key.toLowerCase() === name)?.[1];

  // CORS: the page lives on another origin (Cloudflare), so the browser asks
  // first and only sends if we answer with its origin. Requests from other
  // sites are refused here too; this keeps out casual misuse, not a
  // determined sender (who can fake the Origin header).
  const origin = header("origin");
  if (origin === undefined || !deps.allowedOrigins.includes(origin)) {
    return respond(403, "Origin not allowed");
  }
  const cors = {
    "Access-Control-Allow-Origin": origin,
    Vary: "Origin", // the answer depends on the Origin header; caches must know
  };

  // Preflight: the browser's "may I POST JSON here?" before the real request.
  if (request.method === "OPTIONS") {
    return respond(204, "", {
      ...cors,
      "Access-Control-Allow-Methods": "POST",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "86400", // the browser may remember this for a day
    });
  }
  if (request.method !== "POST") {
    return respond(405, "Only POST is allowed", { ...cors, Allow: "POST, OPTIONS" });
  }
  if (!header("content-type")?.toLowerCase().startsWith("application/json")) {
    return respond(415, "Content-Type must be application/json", cors);
  }
  // Size in bytes, not characters: "—" is 1 character but 3 bytes.
  if (new TextEncoder().encode(request.body).length > MAX_BODY_BYTES) {
    return respond(413, "Body too large", cors);
  }

  let json: unknown;
  try {
    json = JSON.parse(request.body);
  } catch {
    return respond(400, "Body is not valid JSON", cors);
  }
  const parsed = parseEvent(json);
  if (!parsed.ok) return respond(400, parsed.error, cors);

  try {
    await deps.store.increment(parsed.event, dayOf(deps.now()));
  } catch {
    // Deliberately no details: database errors can contain connection details.
    return respond(500, "Could not save", cors);
  }
  return respond(204, "", cors); // 204 No Content: counted, nothing to send back
}

/** Every response: no caching, no content sniffing, errors as {"error": "..."}. */
function respond(status: number, error: string, headers: Record<string, string> = {}): HttpResponse {
  const base = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...headers };
  if (status === 204) return { status, headers: base, body: "" };
  return {
    status,
    headers: { ...base, "Content-Type": "application/json" },
    body: JSON.stringify({ error }),
  };
}
