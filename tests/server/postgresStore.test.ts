import { describe, expect, test } from "vitest";
import { createPool, INCREMENT_SQL, PostgresStore, type Queryable } from "../../server/stats/postgresStore";

/** Records every query instead of running it. */
class RecordingDb implements Queryable {
  calls: { text: string; values: unknown[] }[] = [];
  async query(text: string, values: unknown[]) {
    this.calls.push({ text, values });
  }
}

describe("PostgresStore", () => {
  test("increments with day and event as parameters", async () => {
    const db = new RecordingDb();
    await new PostgresStore(db).increment("pdf_downloaded", "2026-12-21");
    expect(db.calls).toEqual([{ text: INCREMENT_SQL, values: ["2026-12-21", "pdf_downloaded"] }]);
  });

  test("the SQL text contains placeholders only, never values (no SQL injection)", () => {
    expect(INCREMENT_SQL).toContain("VALUES ($1, $2, 1)");
    expect(INCREMENT_SQL).not.toMatch(/'|\d{4}-\d{2}/);
  });

  test("a database error reaches the caller (the handler turns it into a 500)", async () => {
    const broken: Queryable = { query: async () => Promise.reject(new Error("down")) };
    await expect(new PostgresStore(broken).increment("home_viewed", "2026-12-21")).rejects.toThrow("down");
  });
});

describe("createPool", () => {
  // Reads the pool's settings without connecting (pg connects lazily).
  const settings = (pool: ReturnType<typeof createPool>) =>
    (pool as unknown as { options: { connectionString: string; ssl: unknown; max: number } }).options;

  test("removes every ssl* setting from the URL, so the certificate check decides alone", async () => {
    const url = "postgres://u:p@db.example:5432/defaultdb?sslmode=require&ssl=0&sslrootcert=/x&SSLKEY=/y&keep=1";
    const pool = createPool(url, "CA-PEM");
    expect(settings(pool).connectionString).toBe("postgres://u:p@db.example:5432/defaultdb?keep=1");
    expect(settings(pool).ssl).toEqual({ ca: "CA-PEM", rejectUnauthorized: true });
    expect(settings(pool).max).toBe(1);
    await pool.end();
  });

  test("refuses to start without a CA certificate, instead of connecting unencrypted", () => {
    expect(() => createPool("postgres://u:p@db.example:5432/defaultdb?sslmode=require", "")).toThrow(/CA certificate/);
    expect(() => createPool("postgres://u:p@db.example:5432/defaultdb", "  \n")).toThrow(/CA certificate/);
  });

  test("a dropped idle connection doesn't crash the process", async () => {
    const pool = createPool("postgres://u:p@db.example:5432/defaultdb", "CA-PEM");
    // Node throws on an "error" event nobody listens to; with our listener, emit returns true.
    expect(pool.emit("error", new Error("terminating connection"))).toBe(true);
    await pool.end();
  });
});
