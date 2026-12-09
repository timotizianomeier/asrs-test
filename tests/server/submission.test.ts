import { describe, expect, test } from "vitest";
import { NEVER, OFTEN, SOMETIMES } from "../../src/lib/asrs";
import { parseSubmission, toRecord } from "../../server/stats/submission";

const GOLDEN = [SOMETIMES, SOMETIMES, SOMETIMES, OFTEN, ...Array(14).fill(NEVER)];

describe("parseSubmission", () => {
  test("accepts exactly { answers, lang }", () => {
    const result = parseSubmission({ answers: GOLDEN, lang: "en" });
    expect(result).toEqual({ ok: true, submission: { answers: GOLDEN, lang: "en" } });
  });

  test("key order doesn't matter", () => {
    expect(parseSubmission({ lang: "en", answers: GOLDEN }).ok).toBe(true);
  });

  // Each case: [description, body]. test.each runs one test per row,
  // like @pytest.mark.parametrize.
  test.each<[string, unknown]>([
    ["null", null],
    ["an array", [GOLDEN]],
    ["a string", "answers"],
    ["a number", 4],
    ["an empty object", {}],
    ["missing lang", { answers: GOLDEN }],
    ["missing answers", { lang: "en" }],
    // The brief's extra fields: the server works these out itself (decisions #27).
    ["a screener field", { answers: GOLDEN, lang: "en", screener: 4 }],
    ["a day field", { answers: GOLDEN, lang: "en", day: "2026-12-09" }],
    ["any other extra field", { answers: GOLDEN, lang: "en", id: "abc" }],
    ["17 answers", { answers: GOLDEN.slice(0, 17), lang: "en" }],
    ["19 answers", { answers: [...GOLDEN, NEVER], lang: "en" }],
    ["answers not an array", { answers: "2,2,2,3", lang: "en" }],
    ["an answer of 5", { answers: [...GOLDEN.slice(0, 17), 5], lang: "en" }],
    ["an answer of -1", { answers: [-1, ...GOLDEN.slice(1)], lang: "en" }],
    ["an answer of 2.5", { answers: [2.5, ...GOLDEN.slice(1)], lang: "en" }],
    ['an answer as text "2"', { answers: ["2", ...GOLDEN.slice(1)], lang: "en" }],
    ["an answer of null", { answers: [null, ...GOLDEN.slice(1)], lang: "en" }],
    ["answers with an empty slot", { answers: Object.assign(new Array(18), { 0: 2 }), lang: "en" }],
    ["an unsupported language", { answers: GOLDEN, lang: "de" }],
    ["lang not a string", { answers: GOLDEN, lang: 1 }],
  ])("rejects %s", (_description, body) => {
    expect(parseSubmission(body).ok).toBe(false);
  });

  test("error messages never repeat the input", () => {
    const secret = "my-name@example.com";
    for (const body of [{ answers: GOLDEN, lang: secret }, { answers: [secret], lang: "en" }, { [secret]: 1 }]) {
      const result = parseSubmission(body);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error).not.toContain(secret);
    }
  });

  test("stores a copy, so later changes to the input can't change it", () => {
    const answers = [...GOLDEN];
    const result = parseSubmission({ answers, lang: "en" });
    answers[0] = NEVER;
    if (!result.ok) throw new Error("expected ok");
    expect(result.submission.answers[0]).toBe(SOMETIMES);
  });
});

describe("toRecord", () => {
  test("golden case: the server scores the answers itself", () => {
    const record = toRecord({ answers: GOLDEN, lang: "en" }, new Date("2026-12-09T10:30:00Z"));
    expect(record).toEqual({
      answers: GOLDEN,
      screener: 4,
      inattention: 4,
      hyperactivityImpulsivity: 0,
      lang: "en",
      day: "2026-12-09",
    });
  });

  test("the day is the UTC date, never a time", () => {
    // 23:30 in New York is already the next day in UTC.
    const record = toRecord({ answers: GOLDEN, lang: "en" }, new Date("2026-12-09T23:30:00-05:00"));
    expect(record.day).toBe("2026-12-10");
    expect(record.day).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  test("rejects an invalid date with a clear error", () => {
    expect(() => toRecord({ answers: GOLDEN, lang: "en" }, new Date("not a date"))).toThrow(/valid date/);
  });
});
