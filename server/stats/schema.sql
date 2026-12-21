-- Usage counters (milestone 4, decisions #31 and #32): one number per day and
-- event. Nothing about any person or their answers is stored.
-- Run as the admin user: `npm run db:setup` (server/stats/setup-db.ts).
-- Safe to run again: it only creates what is missing.

-- An earlier draft stored one row of answers per person (decisions #27). It
-- was never deployed, so its table can only be empty; remove it if it exists.
DROP TABLE IF EXISTS submissions;

CREATE TABLE IF NOT EXISTS daily_counts (
  day date NOT NULL, -- UTC day, no time
  -- Keep in sync with EVENTS in server/stats/events.ts (tested).
  event text NOT NULL CHECK (event IN ('home_viewed', 'test_viewed', 'result_shown', 'email_clicked', 'pdf_downloaded')),
  count integer NOT NULL CHECK (count > 0),
  PRIMARY KEY (day, event)
);

-- The function connects as stats_writer (create the user in the Aiven console
-- first). It may start a counter and raise it, nothing else: it can't change
-- days or events, or delete anything. "Add one" (count + 1) has to read the
-- old value, so it needs SELECT too; there is nothing sensitive to read.
GRANT SELECT (day, event, count), INSERT (day, event, count), UPDATE (count) ON daily_counts TO stats_writer;
