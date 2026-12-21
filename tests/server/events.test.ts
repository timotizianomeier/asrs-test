import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { dayOf, EVENTS, parseEvent } from "../../server/stats/events";

describe("parseEvent", () => {
  test.each(EVENTS)("accepts %s", (event) => {
    expect(parseEvent({ event })).toEqual({ ok: true, event });
  });

  // Each case: [description, body]. Like @pytest.mark.parametrize.
  test.each<[string, unknown]>([
    ["null", null],
    ["an array", ["result_shown"]],
    ["a string", "result_shown"],
    ["an empty object", {}],
    ["an unknown event", { event: "page_viewed" }],
    ["an event in other case", { event: "RESULT_SHOWN" }],
    ["event not a string", { event: 1 }],
    // Never any answers, scores or other data next to the event (decisions #32).
    ["answers next to the event", { event: "result_shown", answers: [2, 2, 2, 3] }],
    ["a score next to the event", { event: "result_shown", screener: 4 }],
    ["any other extra field", { event: "home_viewed", id: "abc" }],
  ])("rejects %s", (_description, body) => {
    expect(parseEvent(body).ok).toBe(false);
  });

  test("error messages never repeat the input", () => {
    const secret = "my-name@example.com";
    for (const body of [{ event: secret }, { [secret]: 1 }, { event: "home_viewed", note: secret }]) {
      const result = parseEvent(body);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error).not.toContain(secret);
    }
  });
});

describe("dayOf", () => {
  test("is the UTC date, never a time", () => {
    // 23:30 in New York is already the next day in UTC.
    expect(dayOf(new Date("2026-12-21T23:30:00-05:00"))).toBe("2026-12-22");
  });

  test("rejects an invalid date with a clear error", () => {
    expect(() => dayOf(new Date("not a date"))).toThrow(/valid date/);
  });
});

test("schema.sql allows exactly the events in EVENTS", () => {
  const sql = readFileSync("server/stats/schema.sql", "utf8");
  const list = sql.match(/event IN \(([^)]*)\)/)?.[1] ?? "";
  const inSchema = [...list.matchAll(/'([^']+)'/g)].map((match) => match[1]);
  expect(inSchema).toEqual([...EVENTS]);
});
