# Decisions

Key architectural and product decisions, with the reasons behind them.
One entry per decision, newest at the bottom. When a decision changes, don't
edit the old entry: mark it `superseded by #N` and add a new one.

Format: **Decision** (what we do) · **Why** · **Alternatives** (considered and
rejected) · **Consequences** (what follows, and how it's enforced).

---

## 1. Astro + TypeScript + Vitest
- Date: 2026-11-13 · Status: accepted
- **Decision:** Build the site with Astro (static output) in strict TypeScript, with Vitest for unit tests.
- **Why:** Scoring has to run in the browser (#2), so TypeScript is needed anyway. Astro produces plain static pages with almost no JavaScript, has built-in i18n routing, and its layouts map closely onto Jinja templates (familiar from Flask).
- **Alternatives:** Flask/Jinja frozen to static HTML plus a separate TypeScript scoring module (two languages, two test runners); plain Vite + TypeScript (layouts, i18n and routing by hand); SvelteKit (more concepts and more JavaScript than a mostly-text site needs).
- **Consequences:** One language for pages, scoring and output text. Static hosting is enough for the pages.

## 2. Score in the browser, in a dependency-free module
- Date: 2026-11-13 · Status: accepted
- **Decision:** All scoring happens client-side in `src/lib/asrs/`: pure functions with no I/O and no imports from outside the folder.
- **Why:** The answers are health-related. If they never reach a server, there is nothing to leak, log or protect. A small pure module is easy to test and to audit.
- **Alternatives:** Server-side scoring (every user's answers would reach the server); Python in the browser via Pyodide (about 10 MB download, slow on phones).
- **Consequences:** Pages, PDF and email all call the same `scoreAnswers`. CI fails if `src/lib/asrs/` imports anything outside `./`.

## 3. Answers coded 0–4, with named constants
- Date: 2026-11-13 · Status: accepted
- **Decision:** Never … Very Often are coded 0–4 (`NEVER` … `VERY_OFTEN`). Thresholds are written as `SOMETIMES` / `OFTEN`, never as bare numbers.
- **Why:** The brief specifies 0–4, matching the Qualtrics recode. Names read the same on any scale.
- **Alternatives:** The 1–5 scale used on paper and in some papers.
- **Consequences:** Thresholds on the 1–5 scale are ours + 1 (Sometimes = 3, Often = 4).

## 4. The item table is the single source of truth; tests use independent copies
- Date: 2026-11-13 · Status: accepted
- **Decision:** `items.ts` alone defines each item's part, domain and threshold. Tests check scoring against thresholds typed in again from the brief, not read from `items.ts`.
- **Why:** If the tests read the code's own table, a typo would pass them. Typing it twice means a mistake has to be made identically in both places to slip through.
- **Alternatives:** Tests derived from `items.ts`.
- **Consequences:** The screener is tested exhaustively (all 15,625 Part A combinations); domain counts with 1,000 seeded random answer sets.

## 5. Every figure cites a source; sentences take numbers from the data
- Date: 2026-11-19 · Status: accepted
- **Decision:** Each `Band` carries a `SourceId`, and every `SourceId` must have a full reference in each language file. Band sentences insert their percentages from `BANDS` rather than repeating them as text.
- **Why:** The brief requires every claim on the result page to be cited. The types make an uncited figure a compile error, and the text can't drift from the data.
- **Alternatives:** Citations as free text next to hand-written figures.
- **Consequences:** Adding a figure from a new source means adding a `SourceId` and its reference. `"kessler2005"` (whole paper) and `"kessler2005-table4"` exist so far.

## 6. Official ASRS-v1.1 checklist wording; instructions adapted for the web
- Date: 2026-11-19 · Status: accepted
- **Decision:** Item wording and answer labels are verbatim from the official ASRS-v1.1 Symptom Checklist (including "Very Often" and the curly apostrophe in item 16). The instruction text is the web adaptation from the Qualtrics survey ("select the response" instead of "place an X in the box"; paper and appointment references removed).
- **Why:** The permission covers the official instrument. The Qualtrics wording followed Kessler 2005 Table 1 and differed in items 1, 5, 15, 16 and 17. The paper instructions don't make sense on a screen.
- **Alternatives:** Qualtrics wording throughout; the paper instructions verbatim.
- **Consequences:** The adaptation must be listed in the permission request. The wording was checked against a mirror of the checklist PDF; re-check against Harvard's copy.

## 7. Typed i18n contract
- Date: 2026-11-19 · Status: accepted
- **Decision:** All site text lives in `src/i18n/<locale>.ts` and implements the `Messages` type. `Record<ItemId, …>`, `Record<Answer, …>`, `Record<BandId, …>`, `Record<SourceId, …>` and `Record<Locale, Messages>` make every item, label, band, source and language mandatory. Pages get text only through `getMessages(locale)`.
- **Why:** German and French are likely later. A missing translation should fail the build, not show a blank on the live site.
- **Alternatives:** An i18n library; untyped JSON files.
- **Consequences:** Adding a language means adding it to `astro.config.mjs`, to the `Locale` type and as a new language file. The compiler enforces the last two.

## 8. No total score, percentiles, severity or type labels
- Date: 2026-11-13 · Status: accepted
- **Decision:** The result is exactly `{ screener, band, domains }`.
- **Why:** None of these is supported by the study (brief 2.2 and 5.4). They are what makes other ADHD test sites misleading.
- **Alternatives:** —
- **Consequences:** Enforced by tests: `Result` has exactly three fields, and the English text contains none of "percentile", "very high", "severe", "presentation", "combined type".

## 9. Show the result in place; store nothing
- Date: 2026-11-19 · Status: accepted
- **Decision:** The questionnaire and the result are one page (`/test`). Answers exist only in the page's memory.
- **Why:** It gives the strongest privacy promise: answers are not stored anywhere, not even in the browser.
- **Alternatives:** `sessionStorage` with a separate result page (survives a reload, but is browser storage); answers in the URL (end up in browser history and the host's access logs).
- **Consequences:** Reloading means starting over. Enforced by the end-to-end test: no URL parameters, no network request after submit.

## 10. The browser never submits the form
- Date: 2026-11-19 · Status: accepted
- **Decision:** The `<form>` has no `action`. The submit button starts disabled and is enabled only by the page script, which always calls `preventDefault()`.
- **Why:** A native HTML submit would put the answers into the URL (`/test?q1=2&…`).
- **Alternatives:** A form that posts to a server.
- **Consequences:** Without JavaScript the questions can be answered but no result is shown; a `<noscript>` note explains why. The end-to-end test fails if the guard is removed.

## 11. One question per screen on every device
- Date: 2026-11-19 · Status: accepted
- **Decision:** The script shows one question at a time with progress, Back/Next and Enter-to-advance, on mobile and desktop alike.
- **Why:** The brief asks for it on mobile. Using the same flow everywhere means one code path and less to test.
- **Alternatives:** All 18 questions on one page for desktop.
- **Consequences:** The script only hides fieldsets, so if it fails the full form is still there.

## 12. No CSS framework, system fonts, no third-party requests
- Date: 2026-11-19 · Status: accepted
- **Decision:** One small self-hosted stylesheet, the device's own fonts, no CDNs.
- **Why:** The brief rules out third-party trackers and requires self-hosted assets. The site is small enough not to need a framework.
- **Alternatives:** Bootstrap from a CDN (as in earlier projects); web fonts.
- **Consequences:** Colours are defined once as variables, with a dark mode. WCAG AA contrast was computed for every text/background pair.

## 13. Browser tests and a WCAG 2.2 AA scan in CI
- Date: 2026-11-19 · Status: accepted
- **Decision:** Playwright runs the built site in headless Chromium at desktop and phone size; axe-core scans the home page, the questionnaire and the result.
- **Why:** The questionnaire and the privacy guarantees only exist in the browser, so they can only be verified there. The brief requires an accessibility check in CI.
- **Alternatives:** Manual testing only.
- **Consequences:** Automated scans catch only part of accessibility problems; a manual keyboard and screen-reader pass is still planned (milestone 5).

## 14. At most one server function, with two routes
- Date: 2026-11-13 · Status: accepted
- **Decision:** All server-side code is one function: `/stats` (opt-in anonymous answers) and, optionally, `/send` (email the result to yourself).
- **Why:** The brief allows at most one serverless function. One function shares the IP-stripping and no-logging code.
- **Alternatives:** A separate function per route; no server-side email.
- **Consequences:** Milestones 1–3 need no server at all.

## 15. Hosting: Cloudflare Pages now, Scaleway (EU) for the server function
- Date: 2026-11-24 · Status: accepted; the "behind Cloudflare Access" part is superseded by #18; the Scaleway part is superseded by #33 (no server)
- **Decision:** The static site goes on Cloudflare Pages behind Cloudflare Access (only Timo can open it) until go-live. The stats function (milestone 4) is planned on Scaleway, an EU company with EU data centres.
- **Why:** Cloudflare is free and the only free option found with a genuinely private test site. The static pages receive no answers, so US hosting is acceptable there if the privacy page names the host. The function receives health-related answers, so it should be with an EU company, outside the reach of US law such as the CLOUD Act; Scaleway's free function allowance covers this site.
- **Alternatives:** GitHub Pages (always public on the free plan, no server functions); Netlify (password protection is paid); Infomaniak 🇨🇭 (about CHF 11/month); Bunny.net 🇪🇺 (about $1/month); a Hetzner server 🇪🇺 (about €6/month, self-maintained). Prices as checked on 2026-11-24.
- **Consequences:** Security headers (CSP, `noindex` until go-live) are set via `public/_headers`. Moving the static pages elsewhere later is easy; they are just a folder.

## 16. Public repo before permission, including the WHO wording
- Date: 2026-11-19 · Status: accepted (risk accepted by Timo)
- **Decision:** The GitHub repo is public now, including the ASRS-v1.1 wording in `src/i18n/`.
- **Why:** Timo's choice. Open code is a goal of the project, and the checklist is widely distributed for free.
- **Alternatives:** Keeping the repo private until permission arrives; keeping the wording out of git.
- **Consequences:** `LICENSE` and the site footer state that the wording is © WHO, is not covered by MIT, and that permission has not yet been granted. Update both when it is. The website itself stays private until permission (#15).

## 17. A strict Content-Security-Policy enforces "no third parties"
- Date: 2026-11-24 · Status: accepted
- **Decision:** `public/_headers` sends a CSP that allows scripts, styles, images, fonts and connections only from the site itself (`'self'`), with no `'unsafe-inline'`. CSS is always a separate file (`build.inlineStylesheets: 'never'`) so styles don't need an exception. Also `noindex` (until go-live), `Referrer-Policy: no-referrer` and standard hardening headers.
- **Why:** Turns the promise "no third-party trackers or CDNs" into something the browser enforces, even if a third-party script were added by mistake. `no-referrer` stops linked sites from learning a visitor came from an ADHD test.
- **Alternatives:** No CSP (the promise rests on code review alone); `style-src 'unsafe-inline'` to allow Astro's inlined CSS (weaker).
- **Consequences:** The milestone 4 stats endpoint must be added to `connect-src`. `noindex` must be removed at go-live. `e2e/headers.e2e.ts` applies the headers locally and fails if the policy blocks anything the site needs.

## 18. Test site is public, without access control
- Date: 2026-11-24 · Status: accepted (risk accepted by Timo) · Supersedes the Access part of #15
- **Decision:** `asrs-test.pages.dev` is publicly reachable before the ASRS permission and the privacy review. Every page shows a "Test version: not yet meant for use, not a diagnosis" banner. `noindex` stays on.
- **Why:** Cloudflare Zero Trust Access requires a payment card even on its free plan. The code and the WHO wording are already public in the repo (#16), and the site sends no answers anywhere, so the added risk is judged low.
- **Alternatives:** Cloudflare Access with a card on file; an HTTP Basic Auth password gate as a Pages Function (no card, but staging-only code to remove later); leaving it public without a banner.
- **Consequences:** This deviates from the brief ("build and test only on a private/staging URL"). Strangers who find the URL (it matches the repo name) can use the tool, and Cloudflare logs visitors' IP addresses while no privacy page exists yet. Revisit before milestone 4 (stats), when answers can leave the browser. Remove the banner and `noindex` at go-live.

## 19. Email and PDF include the 18 answers as an appendix
- Date: 2026-11-24 · Status: accepted
- **Decision:** The email and PDF output starts with exactly what the result page shows (screener score and band with figures, domain counts with caveats, evidence limitations, sources, not-a-diagnosis). Then comes an appendix "Your answers" listing all 18 questions in official order with the chosen answer.
- **Why:** The official checklist is meant to be given to a healthcare professional. The individual answers show which symptoms were rated how, which the score alone doesn't. The output only ever exists on the user's own device or in their own email.
- **Alternatives:** Summary only (the list in brief §6; less useful to a clinician); an opt-in checkbox for the answers (more UI and testing).
- **Consequences:** A forwarded email or shared PDF reveals every answer. One function, `formatResultText` in `src/output/`, produces this text for every output, so they can't diverge. It scores the answers itself, so the summary and the appendix always match. It lives outside `src/lib/asrs/` because it needs the site text (#2).

## 20. No print button
- Date: 2026-11-24 · Status: accepted · Deviates from brief §6
- **Decision:** The result offers "Open in my email app" and "Download PDF", but no "Print".
- **Why:** The PDF can be printed and is cleaner than a printed web page. A print button would need its own print stylesheet and extra handling, such as opening collapsed sections for paper.
- **Alternatives:** Print via the browser dialog (`window.print()`) with a print stylesheet, as in the brief.
- **Consequences:** Browsers can still print the page from their own menu, unstyled for paper.

## 21. Email via the user's own email app (mailto), with the full text
- Date: 2026-11-24 · Status: superseded by #25 (the mailto approach stays; the body is now a short summary)
- **Decision:** "Open in my email app" is a `mailto:` link with no recipient. The subject is the result title with the date; the body is the full `formatResultText` output, including the answers appendix. For the golden case that is about 4,250 characters of text, which becomes a **6,257-character link** once encoded (every space becomes `%20`, every line break `%0D%0A`, and characters like — become 9). Without the appendix the link would still be about 3,100 characters.
- **Why:** No server is involved: the draft is created in the user's own email app and sent by them (brief §6, preferred option). Keeping the full text means the email and the PDF match.
- **Alternatives:** A shorter body (summary only, answers and sources in the PDF); the optional server-side "send to me" (milestone 6).
- **Consequences:** Some email apps truncate or reject very long `mailto:` links (often quoted at about 2,000 characters), so judge the risk on the encoded length above, not the text length. Accepted for now; if it causes problems, drop the appendix from the email body first. The email passes through the user's own email provider, which the note next to the button says.
- **Planned change (2026-12-09, after code review):** dropping the appendix is not enough (about 3,100 characters is still too long). With the PDF download (milestone 3, piece 3), the email becomes a short summary under 2,000 characters that points to the PDF for full details and the answers. Done in #25. The full-text link did work in Apple Mail (tested 2026-12-09).

## 22. Auto-advance after an answer, for mouse and touch only
- Date: 2026-12-09 · Status: accepted · Extends #11
- **Decision:** Choosing an answer with mouse or touch moves to the next question after 300 ms. Arrow-key selection does not; keyboard users press Enter. Back and Next stay. Next is needed after going back to an answered question, because re-clicking the same answer is not a change. The last question never auto-advances; "Show my result" stays a deliberate click. A hint under the heading says that choosing an answer moves on.
- **Why:** Clicking Next after every answer was tedious (18 extra clicks). Arrow keys change a radio selection on every press, so auto-advancing on them would skip a question after the first press. WCAG 3.2.2 (On Input) asks that users are told in advance when input changes the screen, hence the hint.
- **Alternatives:** Auto-advance for all input (breaks the keyboard); no auto-advance (the old behaviour); no delay (the jump feels like a glitch, and you can't see what you picked).
- **Consequences:** The script tracks whether the last input was a pointer (`pointerdown` vs `keydown`). A pending advance is ignored if the user has moved on meanwhile, so Back, Next or Enter during the 300 ms can't skip a question. Without JavaScript nothing changes: the hint stays hidden and the plain form shows all questions.

## 23. PDF built in the browser with jsPDF, loaded on click
- Date: 2026-12-09 · Status: accepted
- **Decision:** "Download PDF" creates the full result (the same blocks as the plain text, #19) as an A4 PDF in the browser with [jsPDF](https://github.com/parallax/jsPDF) (MIT). The PDF code, `src/output/pdf.ts` with jsPDF, is a separate file that the page loads from this site only on the first click (`import()`).
- **Why:** No server sees the answers (brief §2.3). jsPDF handles line wrapping and page breaks, and needs no `eval`, so it works under the strict CSP (#17). Loading on click keeps the questionnaire script at 16 KB (6 KB gzipped).
- **Alternatives:** Writing the PDF by hand with no dependencies (about 150 lines, easy to get subtly wrong: byte offsets, glyph widths); pdf-lib (no built-in line wrapping); print-to-PDF via the browser (#20).
- **Consequences:**
  - **The first runtime dependency.** The scoring module stays dependency-free (CI guard, #2).
  - **Size:** the PDF file is about 400 KB (128 KB gzipped), downloaded only by people who click.
  - jsPDF's optional parts (html2canvas, DOMPurify, canvg, about 380 KB) are built into `dist/` but never loaded. A browser test checks that the click loads exactly one file.
  - One structure, `resultBlocks` in `src/output/resultText.ts`, now feeds both the plain text and the PDF. Each output only decides how a block looks.

## 24. Site text only uses characters the PDF's standard fonts can show
- Date: 2026-12-09 · Status: accepted
- **Decision:** All site text stays within the Windows-1252 character set, which the PDF's built-in fonts (Helvetica) can show. That set covers ’ – — © and accented Latin letters. The one exception so far, "Cohen's κ", is now written "Cohen's kappa" on the page, in the email and in the PDF. A unit test fails if any message uses a character outside the set.
- **Why:** Built-in fonts cost 0 KB. Embedding a font with κ would add about 50–300 KB per PDF and a font licence, for one Greek letter. Spelling it out keeps every output word for word the same (#19).
- **Alternatives:** Embed an open-licence font (e.g. Noto Sans); replace κ in the PDF only (outputs would differ).
- **Consequences:** A future translation with characters outside Windows-1252 (Greek, Cyrillic, Polish ł, …) will fail the test. It then needs an embedded font, or that language skips the PDF.

## 25. The email is a short summary; the PDF has everything
- Date: 2026-12-09 · Status: accepted · Supersedes #21
- **Decision:** The `mailto:` body is the title, the not-a-diagnosis line, the screener score with its band, figures and source, and a line saying the full result is in the PDF. The results by symptom area, the evidence section and the answers are in the PDF only.
- **Why:** The full text made a 6,257-character link; some email apps (e.g. desktop Outlook on Windows) reject or cut links over about 2,000 characters, with no error shown. Dropping only the answers still left about 3,100. The summary link is about 1,400 characters. The area counts are left out entirely rather than shown without their caveats (#8).
- **Alternatives:** Full text (worked in Apple Mail, but fails elsewhere without any error); full text minus answers (still too long).
- **Consequences:** The email alone doesn't carry the answers; users who want them download the PDF and attach it themselves. A unit test checks the link stays under 2,000 characters for every band.

## 26. Stats: EU companies only, Scaleway function + Aiven database, all free
- Date: 2026-12-09 · Status: superseded by #33 (no stats, no server) · Built on #15
- **Decision:** The opt-in answer stats go to one Scaleway Serverless Function (🇫🇷, Node 24) that writes to a Postgres database on Aiven's free plan (🇫🇮, region "Europe"). The function is written in TypeScript and reuses `src/lib/asrs` for checking and scoring. It lives in `server/`; the name `functions/` would be picked up by Cloudflare Pages.
- **Why:** The answers are health-related. The brief asks for an EU/CH host, and an EU company is outside the US CLOUD Act. Both services are free: Scaleway's function allowance is 1M requests/month, and Aiven's free plan has no time limit and needs no card. TypeScript means the server checks answers with exactly the same rules as the site.
- **Alternatives:**
  - Cloudflare Pages Function + D1 with EU jurisdiction: free, same origin, no CORS. But Cloudflare is a US company.
  - Scaleway Serverless SQL: about €0.10/month minimum.
  - Scaleway Object Storage: no lasting free tier, awkward to count.
  - A Python function: the scoring rules would exist twice.
- **Consequences:**
  - Two new accounts (Timo's).
  - The function is on another origin: it needs CORS, and the CSP needs a `connect-src` entry.
  - The database password is a secret in Scaleway.
  - Aiven powers off a free database after long inactivity (with an email first).
  - Scaleway does not document whether its platform logs keep client IPs. Check a real log line after deploying, and say so in the privacy text.
  - Prices and limits as checked on 2026-12-09.

## 27. The browser sends only { answers, lang }; the server works out the rest
- Date: 2026-12-09 · Status: superseded by #32 (no answers are sent at all) · Deviated from brief (payload `{answers, screener, domains, lang, day}`)
- **Decision:** The stats request body is exactly `{ answers: 18 codes 0–4, lang }`. Anything else is rejected, including extra fields. The server scores the answers itself and sets the day (UTC date, no time). It stores one row per submission: answers, screener, the two area counts, lang and day.
- **Why:** Data minimisation. The scores can be worked out from the answers, so sending them only allows contradictory rows. A day set by the server can't be faked and doesn't depend on the user's clock. The error messages never repeat the input, so nothing sent can end up in a log through an error.
- **Alternatives:** The brief's payload, with the server checking that the scores match (more code for the same data).
- **Consequences:** `parseSubmission` and `toRecord` in `server/stats/submission.ts` are pure functions with tests. `LOCALES` is now a runtime list in `src/i18n/locales.ts`, so the server can check `lang` without loading all site text.

## 28. Opt-in is a button on the result page
- Date: 2026-12-09 · Status: superseded by #32 (nothing to opt in to)
- **Decision:** After the result is shown, a separate "share my answers anonymously" button, with a short text on exactly what is sent. Nothing is sent unless it is pressed.
- **Why:** Consent is a separate, deliberate act, given after seeing the result. It isn't a box next to the main button, and the result never depends on it.
- **Alternatives:** An unchecked checkbox on the result page (the brief), whose ticking then needs a second action to send; a checkbox next to "Show my result" (consent before seeing the result).
- **Consequences:** The browser tests must show zero requests without the click, and exactly one request with exactly `{answers, lang}` after it.

## 29. Stats are live on the public test site; test data is deleted before go-live
- Date: 2026-12-09 · Status: superseded by #32 (only usage counts, which can be reset before go-live) · Extended #18
- **Decision:** Once built, the share button also works on the public test site, before the ASRS permission and the privacy review.
- **Why:** Timo's choice: it allows testing the whole flow for real.
- **Alternatives:** Build the button but only switch it on at go-live (a build setting).
- **Consequences:**
  - Strangers who find the site could share real answers before a privacy page exists. The rows are anonymous (#27), which limits the harm.
  - Until go-live, the button text says it's a test version and the data will be deleted.
  - **Go-live checklist: delete all rows.**

## 30. Page-view analytics postponed
- Date: 2026-12-09 · Status: superseded by #32 (our own usage counters are the analytics)
- **Decision:** No page-view analytics (Plausible, Umami, …) in milestone 4. Decide it together with the Privacy page in milestone 5.
- **Why:** It is a separate topic from answer stats. It isn't needed before go-live, and it would add a third party to the CSP (#17).
- **Consequences:** None until milestone 5.

## 31. Counter table: checked by the database, a writer that can only count
- Date: 2026-12-21 · Status: superseded by #33 (code removed; in git history, commit `3e9593e`)
- **Decision:**
  - **The table:** `daily_counts (day, event, count)` in `server/stats/schema.sql`, with one row per UTC day and event.
  - **Database checks:** a CHECK allows only the five event names in `EVENTS` (a test keeps the two lists equal), and `count > 0`.
  - **The writer:** the function connects as `stats_writer`. It may start a counter (`INSERT`) and raise it (`UPDATE` of `count`, plus `SELECT` to read the old value), and nothing else: it can't delete, change a day or an event, or empty the table.
  - **The connection** is encrypted and verified against Aiven's CA certificate.
- **Why:**
  - **Defence in depth:** even a bug in the code can't store anything but a known event count.
  - **Least privilege:** a leaked function password can inflate counts, but not erase or rewrite them.
  - **One statement:** "insert, or add one if it exists" (`ON CONFLICT … DO UPDATE`), so two requests at the same moment can't lose a count.
  - **Verifying the certificate**, not only encrypting, protects against someone impersonating the database.
- **Alternatives:**
  - One admin user for everything.
  - Read-then-write in two statements (can lose counts).
  - `sslmode=require` without verification.
- **Consequences:**
  - **Setup** is a one-off `npm run db:setup` with the admin credentials in a local `.env` (never committed; `.env.example` shows the shape). It also drops the empty `submissions` table from the answer-rows draft, in case it was created.
  - **Tests:** the database tests run against a throwaway Postgres in CI, inside a transaction that is rolled back, and act **as `stats_writer`** to prove its rights. Locally they are skipped; in CI a skip fails the run.
  - **New dependency** for the function only: `pg`.
  - **`createPool`:**
    - It requires the CA certificate, so a missing setting fails loudly instead of connecting unencrypted.
    - It removes every `ssl*` parameter from the URL, because pg would let them override the certificate check.
    - It listens for pool errors, so a dropped idle connection can't crash the function.

## 32. Usage counts only; answers never leave the browser
- Date: 2026-12-21 · Status: superseded by #33 · Superseded #27–#30
- **Decision:**
  - **What is counted:** usage events, each one number per UTC day: `home_viewed`, `test_viewed`, `result_shown`, `email_clicked`, `pdf_downloaded`.
  - **What is sent:** the browser sends `{ event }` and nothing else. The server adds one to that day's counter.
  - **What is never sent or stored:** answers, scores, language, IP, time of day, or any identifier. There is no opt-in for sharing answers.
- **Why:**
  - Timo wants general website stats (visits, finished tests, email and PDF use), not individual answers, which are sensitive health data.
  - Counting events needs no data about any person, so the promise "your answers are never sent anywhere" stays true without exceptions.
  - Our own counters need no third-party script (CSP #17 stays strict) and reuse the EU setup from #26.
- **Alternatives:**
  - Opt-in answer rows (#27–#29), dropped.
  - Answer counters (per question and answer, no rows): no individual data, but still answer-derived.
  - Umami Cloud (free, EU data region, custom events, but a third-party script and more data than wanted).
  - Cloudflare Web Analytics (page views only, can't count email/PDF clicks).
- **Consequences:**
  - **Limits of the numbers:**
    - No unique visitors: that would need a cookie or fingerprint.
    - "Email clicked" means the button was clicked, not that an email was sent.
    - Bots that run JavaScript, or anyone faking requests, can inflate counts. Accepted: they are rough usage numbers.
  - **What happens to the earlier stats code:**
    - The answer-row code (`server/stats/submission.ts`, piece 1, commit `ec30a97`) is removed and replaced by `server/stats/events.ts`.
    - The handler (piece 2) keeps its checks and calls `increment` instead of `save`.
  - **Site and privacy text:**
    - The site will send these events with `fetch` on page load and on the result buttons. The privacy page (milestone 5) must say so.
    - `whyFree` must mention the counting.

## 33. No statistics and no server, for now
- Date: 2026-12-21 · Status: accepted (Timo's decision) · Supersedes #26, #31, #32 · Deviates from brief §7 (anonymous statistics) and §9 (one serverless function)
- **Decision:** The site collects no statistics of any kind: no answer data, no usage counts, no page-view analytics. It has no server. It is static files on Cloudflare Pages, and nothing the page does sends a request anywhere.
- **Why:**
  - Answers are sensitive, and Timo doesn't want them stored (#32).
  - Usage counts alone would still need a server, a database, two extra accounts, secrets, a CSP exception and upkeep, just for numbers that are nice to know but don't change what the site does.
  - "This site collects nothing" is the simplest and strongest privacy statement. It fits the site's purpose (brief §1).
- **Alternatives:**
  - Usage counters on Scaleway + Aiven (#31, #32; built and tested, then removed).
  - Cloudflare Web Analytics (free, cookieless, page views only; a Cloudflare script and a CSP change).
  - Umami Cloud.
- **Consequences:**
  - Removed: `server/`, its tests, `pg`, `.env.example`, `npm run db:setup`, and the Postgres service in CI.
  - Kept: `src/i18n/locales.ts`, the language list as a runtime value, which is harmless and useful for a future language switcher.
  - Milestone 4 is closed without stats; milestone 6 (server-side email) is dropped with it.
  - The privacy page (milestone 5) can say the site collects nothing; Cloudflare, as host, is the only party that sees requests.
  - **To add stats later:** the counter version is in git history (commits `ec30a97`, `257150c`, `3e9593e`). Cloudflare Web Analytics is the low-effort alternative.
  - Timo can delete the Aiven service; nothing was ever written to it.

## 34. "Copy result text" button with the full text
- Date: 2026-12-25 · Status: accepted
- **Decision:** A third button on the result page copies the full result text, the same as the PDF including all 18 answers, to the clipboard. A `role="status"` line confirms it ("Copied …") or, if the browser refuses, points to the PDF.
- **Why:** The email button only works if the device has an email app set up. Webmail-only users and work or shared computers often don't, and the click then does nothing. Copying works anywhere text can be pasted: webmail, a patient portal message to a doctor (often without attachments), notes. Nothing leaves the device.
- **Alternatives:** The short summary only, like the email (less useful to a doctor); no button (PDF only, more steps); a server-side email (dropped with #33).
- **Consequences:**
  - Uses `navigator.clipboard.writeText`, which needs a secure context (HTTPS or localhost) and may be refused. That case is handled and tested.
  - The status line is announced by screen readers without moving focus.
  - It is cleared before each copy, so a second click is announced again.

## 35. About page generated from the scoring data, with the checklist as a second source
- Date: 2026-12-25 · Status: accepted
- **Decision:** `/about` (brief 8.4) explains what the ASRS is, how the result is worked out, the limits of the evidence, what the site deliberately doesn't show, the full references and links to the code and this log. Both of its tables are rendered from `ITEMS` and `BANDS`: the threshold per question, and the Table 4 figures per range. Every claim section ends in a source line, using the new `Source.astro` component. A third source was added: the official ASRS-v1.1 checklist (WHO 2003), which is where the wording and the thresholds (shaded boxes) come from.
- **Why:** Typed-in tables would drift from the code. Generated ones show exactly what the scoring uses. The thresholds' real origin is the checklist, so it should be cited, not only the paper.
- **Alternatives:** Hand-written tables; citing only Kessler et al. (2005).
- **Consequences:**
  - The browser tests compare the rendered tables with `ITEMS` and `BANDS`. They prove the page shows what the code uses; whether the data itself is right is covered by the independent copies in the unit tests (#4).
  - The checklist URL (Harvard's NCS page) returned 503 when checked on 2026-12-25 from a script. Verify it in a browser before go-live.
