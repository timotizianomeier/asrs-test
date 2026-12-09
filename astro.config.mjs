// @ts-check
import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
  // Languages the site supports. English is the default and has no URL
  // prefix (/test); later languages get one (/de/test, /fr/test).
  // Keep in sync with LOCALES in src/i18n/locales.ts.
  i18n: {
    locales: ['en'],
    defaultLocale: 'en',
  },
  // Always serve CSS as a separate file, never inlined in <style>, so the
  // Content-Security-Policy in public/_headers can use a strict style-src 'self'.
  build: {
    inlineStylesheets: 'never',
  },
});
