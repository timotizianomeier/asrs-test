/**
 * Against a real Postgres: runs only when TEST_DATABASE_URL is set. CI starts
 * a throwaway Postgres for this (ci.yml); locally it is skipped.
 * Everything happens inside one transaction that is rolled back at the end,
 * so even a real database is left unchanged.
 */
import { readFileSync } from "node:fs";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { PostgresStore } from "../../server/stats/postgresStore";

const url = process.env.TEST_DATABASE_URL;

// In CI these tests must run, not be skipped quietly because a setting is missing.
test.runIf(process.env.CI && !url)("CI provides TEST_DATABASE_URL", () => {
  expect(url, "set TEST_DATABASE_URL in ci.yml").toBeDefined();
});

describe.skipIf(!url)("schema.sql + PostgresStore on a real database", () => {
  const client = new pg.Client({ connectionString: url });
  const store = new PostgresStore(client);
  const counts = async () =>
    (
      await client.query(
        "SELECT to_char(day, 'YYYY-MM-DD') AS day, event, count FROM daily_counts ORDER BY day, event",
      )
    ).rows;

  beforeAll(async () => {
    await client.connect();
    await client.query("BEGIN");
    // schema.sql grants to stats_writer, so that role must exist first.
    await client.query("DO $$ BEGIN CREATE ROLE stats_writer; EXCEPTION WHEN duplicate_object THEN NULL; END $$");
    await client.query(readFileSync("server/stats/schema.sql", "utf8"));
    // From here on, act as the function does: as stats_writer, with only its rights.
    await client.query("SET ROLE stats_writer");
  });

  afterAll(async () => {
    await client.query("ROLLBACK");
    await client.end();
  });

  test("the first event of a day starts at 1, later ones add 1", async () => {
    await store.increment("result_shown", "2026-12-21");
    await store.increment("result_shown", "2026-12-21");
    await store.increment("pdf_downloaded", "2026-12-21");
    await store.increment("result_shown", "2026-12-22");
    expect(await counts()).toEqual([
      { day: "2026-12-21", event: "pdf_downloaded", count: 1 },
      { day: "2026-12-21", event: "result_shown", count: 2 },
      { day: "2026-12-22", event: "result_shown", count: 1 },
    ]);
  });

  // stats_writer may count, nothing else. Each statement runs in a savepoint,
  // because in Postgres one failed statement aborts the whole transaction.
  test.each([
    ["delete counters", "DELETE FROM daily_counts"],
    ["change a day", "UPDATE daily_counts SET day = '2000-01-01'"],
    ["empty the table", "TRUNCATE daily_counts"],
    ["drop the table", "DROP TABLE daily_counts"],
  ])("stats_writer can't %s", async (_description, sql) => {
    await client.query("SAVEPOINT attempt");
    await expect(client.query(sql)).rejects.toThrow(/permission denied|must be owner/);
    await client.query("ROLLBACK TO SAVEPOINT attempt");
  });

  test("the database refuses an unknown event, even if the code had a bug", async () => {
    await client.query("SAVEPOINT attempt");
    await expect(client.query("INSERT INTO daily_counts VALUES ('2026-12-21', 'answers', 1)")).rejects.toThrow(
      /violates check constraint/,
    );
    await client.query("ROLLBACK TO SAVEPOINT attempt");
  });

  test("the schema is safe to run twice", async () => {
    await client.query("RESET ROLE");
    await client.query(readFileSync("server/stats/schema.sql", "utf8"));
    await client.query("SET ROLE stats_writer");
  });
});
