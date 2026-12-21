/**
 * What the stats function counts: usage events, never answers (decisions #32).
 *
 * The browser sends exactly { event } with one of the names below. The server
 * adds one to that event's counter for today. Nothing about the person or
 * their answers is sent or stored. Anything else is rejected, with error
 * messages that never repeat the input.
 */

/** The only things counted. Keep in sync with the CHECK in schema.sql (tested). */
export const EVENTS = [
  "home_viewed", // the home page was opened
  "test_viewed", // the questionnaire page was opened
  "result_shown", // someone finished the questionnaire
  "email_clicked", // "Open in my email app" was clicked (not: an email was sent)
  "pdf_downloaded", // "Download PDF" was clicked
] as const;

export type StatsEvent = (typeof EVENTS)[number];

/** The checked event, or the reason the body was rejected. */
export type ParseResult =
  | { readonly ok: true; readonly event: StatsEvent }
  | { readonly ok: false; readonly error: string };

/** Check an already JSON-parsed request body. Never throws. */
export function parseEvent(body: unknown): ParseResult {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { ok: false, error: "Body must be a JSON object" };
  }
  const keys = Object.keys(body);
  if (keys.length !== 1 || keys[0] !== "event") {
    return { ok: false, error: "Body must have exactly one field: event" };
  }
  const { event } = body as { event: unknown };
  if (!EVENTS.some((name) => name === event)) {
    return { ok: false, error: `event must be one of: ${EVENTS.join(", ")}` };
  }
  return { ok: true, event: event as StatsEvent };
}

/**
 * The UTC calendar day, e.g. "2026-12-21": counters are per day, never per
 * time. Throws a RangeError on an invalid date (a programming error: the
 * handler always passes `new Date()`).
 */
export function dayOf(now: Date): string {
  if (Number.isNaN(now.getTime())) throw new RangeError("dayOf: now must be a valid date");
  return now.toISOString().slice(0, 10);
}
