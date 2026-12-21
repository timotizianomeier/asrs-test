/**
 * One-off database setup: runs schema.sql as the admin user.
 *
 *   npm run db:setup
 *
 * Reads DATABASE_ADMIN_URL and DATABASE_CA from .env (never committed).
 * Prints only what it did, never the connection details.
 */
import { readFileSync } from "node:fs";
// ".ts" ending: Node runs this file directly and needs exact file names.
import { createPool } from "./postgresStore.ts";

const url = process.env.DATABASE_ADMIN_URL;
const ca = process.env.DATABASE_CA;
if (!url || !ca) {
  console.error("Set DATABASE_ADMIN_URL and DATABASE_CA in .env (see .env.example).");
  process.exit(1);
}

const pool = createPool(url, ca);
try {
  await pool.query(readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
  const { rows } = await pool.query("SELECT count(*)::int AS n FROM daily_counts");
  console.log(`Schema is up to date. Counters in daily_counts: ${rows[0].n}`);
} catch (error) {
  // Only the error code (e.g. ENOTFOUND, 28P01 = wrong password): the full
  // message can contain the host name and port.
  const code = (error as { code?: string }).code ?? "unknown";
  console.error(`Database setup failed (code ${code}). Check the values in .env.`);
  process.exitCode = 1;
} finally {
  await pool.end();
}
