/**
 * The languages the site supports, as a runtime list (for checking input,
 * e.g. on the stats server) and as a type. Kept apart from the messages, so
 * code that only needs the list doesn't pull in all site text.
 * Keep in sync with astro.config.mjs.
 */
export const LOCALES = ["en"] as const;

/** "en" | …: derived from the list, so the two can't drift apart. */
export type Locale = (typeof LOCALES)[number];
