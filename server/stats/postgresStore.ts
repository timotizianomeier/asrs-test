/**
 * The real StatsStore: adds one to a daily counter in Postgres (Aiven).
 * The handler only knows the StatsStore interface; this is the one place
 * that knows SQL.
 */
import pg from "pg";
import type { StatsEvent } from "./events";
import type { StatsStore } from "./handler";

/** Anything that can run a query: a pg.Pool, a single client, or a test fake. */
export interface Queryable {
  query(text: string, values: unknown[]): Promise<unknown>;
}

// "Add one, or start at 1": INSERT the counter; if today's row for this
// event exists already (ON CONFLICT), raise it instead. One statement, so two
// requests at the same moment can't lose a count.
// $1 and $2 are placeholders: pg sends the values separately from the SQL
// text, so a value can never be read as SQL (no SQL injection), like %s in psycopg.
export const INCREMENT_SQL =
  "INSERT INTO daily_counts (day, event, count) VALUES ($1, $2, 1) " +
  "ON CONFLICT (day, event) DO UPDATE SET count = daily_counts.count + 1";

export class PostgresStore implements StatsStore {
  // Written out (not `constructor(private db)`), so Node can run this file
  // directly by stripping the types (setup-db.ts).
  private readonly db: Queryable;

  constructor(db: Queryable) {
    this.db = db;
  }

  async increment(event: StatsEvent, day: string): Promise<void> {
    await this.db.query(INCREMENT_SQL, [day, event]);
  }
}

/**
 * Connection pool for the function and the setup script. `ca` is the
 * certificate Aiven provides: with it, pg checks that it really talks to our
 * database (encrypted and verified), not just to anyone with a certificate.
 * Required: without it this throws, instead of quietly connecting unencrypted.
 * One connection is enough: a function instance handles one request at a time.
 */
export function createPool(connectionString: string, ca: string): pg.Pool {
  if (!ca.trim()) throw new Error("createPool: the database CA certificate is missing");

  // pg lets TLS settings in the URL (?sslmode=require, ?ssl=0, ?sslrootcert=…)
  // override the `ssl` option below. Remove them all, so `ssl` decides alone.
  const url = new URL(connectionString);
  for (const name of [...url.searchParams.keys()]) {
    if (name.toLowerCase().startsWith("ssl")) url.searchParams.delete(name);
  }

  const pool = new pg.Pool({
    connectionString: url.toString(),
    ssl: { ca, rejectUnauthorized: true },
    max: 1,
    idleTimeoutMillis: 10_000,
  });
  // When the database closes an idle connection, the pool emits "error".
  // Without a listener, Node treats that as a crash. With one, the pool drops
  // the broken connection and opens a new one on the next query. Logs nothing
  // (decisions #27).
  pool.on("error", () => {});
  return pool;
}
