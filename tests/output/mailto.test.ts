import { describe, expect, test } from "vitest";
import { buildMailtoLink } from "../../src/output/mailto";

describe("buildMailtoLink", () => {
  const link = buildMailtoLink("Result (24 November 2026)", "Line 1\nScore: 4 out of 6 & more?\n— done");

  test("has no recipient, only subject and body", () => {
    expect(link.startsWith("mailto:?subject=")).toBe(true);
    expect(link).toContain("&body=");
  });

  test("round-trips: decoding gives back the exact text, with CRLF line breaks", () => {
    const params = new URLSearchParams(link.slice("mailto:?".length));
    expect(params.get("subject")).toBe("Result (24 November 2026)");
    expect(params.get("body")).toBe("Line 1\r\nScore: 4 out of 6 & more?\r\n— done");
  });

  test("encodes characters that would break the link", () => {
    const body = link.split("&body=")[1];
    for (const raw of [" ", "\n", "&", "?", "—"]) {
      expect(body, JSON.stringify(raw)).not.toContain(raw);
    }
  });

  test("turns every kind of line break (LF, CRLF, lone CR) into exactly one CRLF", () => {
    const body = buildMailtoLink("s", "a\nb\r\nc\rd").split("&body=")[1];
    expect(decodeURIComponent(body)).toBe("a\r\nb\r\nc\r\nd");
  });
});
