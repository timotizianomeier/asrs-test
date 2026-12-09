import { describe, expect, test } from "vitest";
import { BANDS, ITEMS } from "../../src/lib/asrs";
import { en } from "../../src/i18n/en";

describe("English messages", () => {
  test("has wording for exactly the 18 items in ITEMS", () => {
    const wordingIds = Object.keys(en.items).map(Number);
    expect(wordingIds).toEqual(ITEMS.map((item) => item.id));
  });

  test("every item is a non-empty question", () => {
    for (const text of Object.values(en.items)) {
      expect(text.trim()).toMatch(/\?$/);
    }
  });

  test("band texts show the Table 4 figures from BANDS, to one decimal", () => {
    for (const band of BANDS) {
      const body = en.bands[band.id].body(band);
      expect(body).toContain(`${band.withDiagnosis.toFixed(1)}%`);
      expect(body).toContain(`${band.withoutDiagnosis.toFixed(1)}%`);
    }
  });

  test("no forbidden output: no percentiles, severity labels or type labels (brief 2.2)", () => {
    const lower = allText().toLowerCase();
    for (const word of ["percentile", "very high", "severe", "presentation", "combined type"]) {
      expect(lower, word).not.toContain(word);
    }
  });

  test("only characters the PDF's standard fonts can show (Windows-1252; decisions #24)", () => {
    // The 1252 character set, built by decoding every byte from space upwards.
    const bytes = Uint8Array.from({ length: 256 - 32 }, (_, i) => i + 32);
    const allowed = new Set(new TextDecoder("windows-1252").decode(bytes));
    const unsupported = [...new Set(allText())].filter((char) => !allowed.has(char));
    expect(unsupported).toEqual([]);
  });
});

/**
 * Every message as one string, with each message function called on sample
 * arguments. A new function without an entry in SAMPLE_ARGS throws, so its
 * text can't escape the checks above.
 */
function allText(): string {
  const SAMPLE_ARGS: Record<string, unknown[]> = {
    body: [BANDS[2]],
    screenerHeading: [4],
    domainCount: [9],
    progress: [1, 18],
    title: [new Date(2026, 10, 24)],
  };
  return JSON.stringify(en, (key, value) => {
    if (typeof value !== "function") return value;
    const args = SAMPLE_ARGS[key];
    if (!args) throw new Error(`Add sample arguments for message function "${key}"`);
    return value(...args);
  });
}
