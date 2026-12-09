/**
 * What the stats function accepts, and the row it stores (milestone 4).
 *
 * The browser sends exactly { answers, lang }. Everything else, such as the
 * scores and the day, the server works out itself, so a sender can't store
 * contradictory data (decisions #27). Anything that doesn't match exactly is
 * rejected, with error messages that never repeat the input.
 */
import { scoreAnswers, isAnswer, ITEMS, type Answer } from "../../src/lib/asrs";
import { LOCALES, type Locale } from "../../src/i18n/locales";

/** A checked submission: 18 valid answer codes and a supported language. */
export interface Submission {
  readonly answers: readonly Answer[];
  readonly lang: Locale;
}

/**
 * Either the checked submission or the reason it was rejected. The caller
 * must look at `ok` before it can use `submission`: TypeScript enforces it.
 */
export type ParseResult =
  | { readonly ok: true; readonly submission: Submission }
  | { readonly ok: false; readonly error: string };

const KEYS: readonly string[] = ["answers", "lang"];

/** Check an already JSON-parsed request body. Never throws. */
export function parseSubmission(body: unknown): ParseResult {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { ok: false, error: "Body must be a JSON object" };
  }
  // Same number of keys and every expected key present = exactly these keys,
  // in any order (an object can't have the same key twice).
  const keys = Object.keys(body);
  if (keys.length !== KEYS.length || !KEYS.every((key) => keys.includes(key))) {
    return { ok: false, error: `Body must have exactly these fields: ${KEYS.join(", ")}` };
  }
  // Safe now: we know these two keys exist; their values are still unknown.
  const { answers, lang } = body as { answers: unknown; lang: unknown };

  if (!Array.isArray(answers) || answers.length !== ITEMS.length) {
    return { ok: false, error: `answers must be ${ITEMS.length} whole numbers from 0 to 4` };
  }
  // Array.from turns empty slots ([2, , 3]) into undefined; `every` on the
  // original array would skip them, letting a gap through.
  const copy = Array.from(answers as unknown[]);
  if (!copy.every(isAnswer)) {
    return { ok: false, error: `answers must be ${ITEMS.length} whole numbers from 0 to 4` };
  }
  if (!LOCALES.some((locale) => locale === lang)) {
    return { ok: false, error: `lang must be one of: ${LOCALES.join(", ")}` };
  }
  return { ok: true, submission: { answers: copy, lang: lang as Locale } };
}

/** One stored row. No IP, no time of day, no identifier of any kind. */
export interface StatsRecord {
  readonly answers: readonly Answer[];
  readonly screener: number;
  readonly inattention: number;
  readonly hyperactivityImpulsivity: number;
  readonly lang: Locale;
  /** UTC calendar day, e.g. "2026-12-09": never the time, so rows can't be matched to a visit. */
  readonly day: string;
}

/**
 * Build the row to store, scoring the answers with the same module as the site.
 * Throws a RangeError if `now` is an invalid date (a programming error: the
 * handler always passes `new Date()`).
 */
export function toRecord(submission: Submission, now: Date): StatsRecord {
  if (Number.isNaN(now.getTime())) throw new RangeError("toRecord: now must be a valid date");
  const { screener, domains } = scoreAnswers(submission.answers);
  return {
    answers: submission.answers,
    screener,
    inattention: domains.inattention,
    hyperactivityImpulsivity: domains.hyperactivityImpulsivity,
    lang: submission.lang,
    day: now.toISOString().slice(0, 10),
  };
}
