import { describe, expect, test } from "vitest";
import { getMessages } from "../../src/i18n";
import { NEVER, OFTEN, SOMETIMES } from "../../src/lib/asrs";
import { createResultPdf, pdfFileName } from "../../src/output/pdf";

const t = getMessages("en");
const DATE = new Date(2026, 10, 24);
const GOLDEN = [SOMETIMES, SOMETIMES, SOMETIMES, OFTEN, ...Array(14).fill(NEVER)];

describe("createResultPdf", () => {
  const doc = createResultPdf(GOLDEN, t, DATE);
  // The raw PDF file, one character per byte (jsPDF leaves text uncompressed).
  const raw = Buffer.from(doc.output("arraybuffer")).toString("latin1");

  test("is a PDF file", () => {
    expect(raw.startsWith("%PDF-")).toBe(true);
    expect(raw.trimEnd().endsWith("%%EOF")).toBe(true);
  });

  test("contains the golden result and the answers appendix", () => {
    expect(raw).toContain("Screening score: 4 out of 6");
    expect(raw).toContain("Inattention: 4 of 9");
    // PDF strings are written as (…), so brackets inside the text are escaped.
    expect(raw).toContain("Your answers \\(ASRS v1.1, past 6 months\\)");
  });

  test("encodes ’ as Windows-1252 byte 0x92, so it shows up in the standard font", () => {
    expect(raw).toContain("When you\x92re in a conversation");
  });

  test("the full result needs more than one A4 page", () => {
    expect(doc.getNumberOfPages()).toBeGreaterThan(1);
  });

  test("rejects invalid answers, like scoreAnswers", () => {
    expect(() => createResultPdf(GOLDEN.slice(0, 17), t, DATE)).toThrow("Expected 18 answers");
  });
});

test("file name carries the local date", () => {
  expect(pdfFileName(new Date(2026, 11, 9))).toBe("asrs-result-2026-12-09.pdf");
});
