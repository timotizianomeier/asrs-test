import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { NEVER, OFTEN, SOMETIMES } from "../../src/lib/asrs";
import { handleStats, MAX_BODY_BYTES, type HttpRequest, type StatsStore } from "../../server/stats/handler";
import type { StatsRecord } from "../../server/stats/submission";

const SITE = "https://asrs-test.pages.dev";
const GOLDEN = [SOMETIMES, SOMETIMES, SOMETIMES, OFTEN, ...Array(14).fill(NEVER)];

/** A fake store: keeps rows in a list instead of a database. */
class MemoryStore implements StatsStore {
  rows: StatsRecord[] = [];
  async save(record: StatsRecord) {
    this.rows.push(record);
  }
}

/** A store whose database is "down". */
const failingStore: StatsStore = {
  save: async () => {
    throw new Error("connection refused: row (2,2,2,3,…)");
  },
};

/** A valid POST from our site; override any part per test. */
function request(overrides: Partial<HttpRequest> = {}): HttpRequest {
  return {
    method: "POST",
    headers: { origin: SITE, "content-type": "application/json" },
    body: JSON.stringify({ answers: GOLDEN, lang: "en" }),
    ...overrides,
  };
}

let store: MemoryStore;
const deps = () => ({ store, allowedOrigins: [SITE], now: () => new Date("2026-12-09T10:30:00Z") });
const errorOf = (body: string) => (JSON.parse(body) as { error: string }).error;

beforeEach(() => {
  store = new MemoryStore();
});

describe("handleStats: the happy path", () => {
  test("a valid POST stores exactly one row, scored by the server, and returns 204", async () => {
    const response = await handleStats(request(), deps());
    expect(response.status).toBe(204);
    expect(response.body).toBe("");
    expect(store.rows).toEqual([
      { answers: GOLDEN, screener: 4, inattention: 4, hyperactivityImpulsivity: 0, lang: "en", day: "2026-12-09" },
    ]);
  });

  test("allows our site to read the response (CORS), and nothing is cached", async () => {
    const response = await handleStats(request(), deps());
    expect(response.headers["Access-Control-Allow-Origin"]).toBe(SITE);
    expect(response.headers.Vary).toBe("Origin");
    expect(response.headers["Cache-Control"]).toBe("no-store");
  });

  test("header names are matched in any case", async () => {
    const headers = { Origin: SITE, "Content-Type": "application/json; charset=utf-8" };
    expect((await handleStats(request({ headers }), deps())).status).toBe(204);
  });

  test("preflight (OPTIONS) allows POST with JSON and stores nothing", async () => {
    const response = await handleStats(request({ method: "OPTIONS", body: "" }), deps());
    expect(response.status).toBe(204);
    expect(response.headers["Access-Control-Allow-Methods"]).toBe("POST");
    expect(response.headers["Access-Control-Allow-Headers"]).toBe("Content-Type");
    expect(store.rows).toEqual([]);
  });
});

describe("handleStats: refusals store nothing", () => {
  // [description, request change, expected status]
  test.each<[string, Partial<HttpRequest>, number]>([
    ["no Origin header", { headers: { "content-type": "application/json" } }, 403],
    ["another site", { headers: { origin: "https://evil.example", "content-type": "application/json" } }, 403],
    ["GET", { method: "GET", body: "" }, 405],
    ["DELETE", { method: "DELETE" }, 405],
    ["no Content-Type", { headers: { origin: SITE } }, 415],
    ["a form instead of JSON", { headers: { origin: SITE, "content-type": "application/x-www-form-urlencoded" } }, 415],
    ["a body over the size limit", { body: " ".repeat(MAX_BODY_BYTES + 1) }, 413],
    ["broken JSON", { body: "{answers:" }, 400],
    ["valid JSON, invalid submission", { body: JSON.stringify({ answers: GOLDEN, lang: "en", screener: 6 }) }, 400],
  ])("%s → %i", async (_description, overrides, status) => {
    const response = await handleStats(request(overrides), deps());
    expect(response.status).toBe(status);
    expect(errorOf(response.body)).toBeTruthy();
    expect(store.rows).toEqual([]);
  });

  test("the size limit counts bytes, not characters", async () => {
    // 400 × "—" is 400 characters but 1,200 bytes.
    const response = await handleStats(request({ body: "—".repeat(400) }), deps());
    expect(response.status).toBe(413);
  });

  test("405 says which methods are allowed", async () => {
    const response = await handleStats(request({ method: "GET" }), deps());
    expect(response.headers.Allow).toBe("POST, OPTIONS");
  });

  test("a 400 explains what is wrong, using parseSubmission's message", async () => {
    const response = await handleStats(request({ body: JSON.stringify({ answers: [], lang: "en" }) }), deps());
    expect(errorOf(response.body)).toMatch(/18 whole numbers/);
  });
});

describe("handleStats: when the database fails", () => {
  test("returns 500 without the database's error details", async () => {
    const response = await handleStats(request(), { ...deps(), store: failingStore });
    expect(response.status).toBe(500);
    expect(response.body).not.toContain("connection refused");
    expect(response.body).not.toContain("2,2,2,3");
  });
});

describe("handleStats logs nothing", () => {
  // vi.spyOn replaces console methods with recorders, like unittest.mock.patch.
  const methods = ["log", "info", "warn", "error", "debug"] as const;
  const spies = methods.map((method) => vi.spyOn(console, method).mockImplementation(() => {}));
  afterEach(() => spies.forEach((spy) => spy.mockClear()));

  test.each([
    ["a valid POST", request()],
    ["an invalid POST", request({ body: "{" })],
    ["a refused origin", request({ headers: { origin: "https://evil.example" } })],
  ])("on %s", async (_description, req) => {
    await handleStats(req, deps());
    await handleStats(req, { ...deps(), store: failingStore });
    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
  });
});
