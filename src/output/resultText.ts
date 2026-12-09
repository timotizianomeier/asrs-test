/**
 * The result as a list of blocks, shared by the email and the PDF, so every
 * output says exactly what the result page says (brief §6, decisions #19).
 * Each output only decides how a block looks: plain text here, fonts and
 * sizes in pdf.ts.
 *
 * Lives outside src/lib/asrs/ because it needs the site text (Messages);
 * the scoring module must not import anything outside its folder.
 */
import type { Messages } from "../i18n";
import { ITEMS, scoreAnswers, type Answer, type SourceId } from "../lib/asrs";

/** One piece of output. `kind` says what it is, not how it looks. */
export interface Block {
  readonly kind: "title" | "heading" | "paragraph" | "bullet" | "source" | "small";
  readonly text: string;
}

/**
 * Score the answers and return the full result: summary first, then the 18
 * answers as an appendix (decisions #19). Used for the PDF.
 * Throws, like scoreAnswers, if `answers` isn't 18 valid answer codes.
 * `date` is passed in (not read from the clock) so tests are deterministic.
 */
export function resultBlocks(answers: unknown, t: Messages, date: Date): Block[] {
  const { screener, band, domains } = scoreAnswers(answers);
  const valid = answers as Answer[]; // safe: scoreAnswers has validated it
  const b = (kind: Block["kind"], text: string): Block => ({ kind, text });
  const source = (id: SourceId) => b("source", sourceLine(t, id));

  return [
    b("title", t.output.title(date)),
    b("paragraph", t.notADiagnosis),
    // 5.1 Screener score and its band
    b("heading", t.screenerHeading(screener)),
    b("paragraph", t.bands[band.id].title),
    b("paragraph", t.bands[band.id].body(band)),
    source(band.source),
    // 5.2 Symptoms by area, always with its caveats
    b("heading", t.domainsHeading),
    b("paragraph", `${t.domainNames.inattention}: ${t.domainCount(domains.inattention)}`),
    b("paragraph", `${t.domainNames["hyperactivity-impulsivity"]}: ${t.domainCount(domains.hyperactivityImpulsivity)}`),
    ...t.domainCaveats.map((line) => b("bullet", line)),
    source("kessler2005"),
    // 5.3 About the evidence
    b("heading", t.evidenceHeading),
    ...t.evidenceLimitations.map((line) => b("bullet", line)),
    // Appendix: the 18 answers in official order
    b("heading", t.output.answersHeading),
    ...ITEMS.map((item) => b("paragraph", `${item.id}. ${t.items[item.id]} — ${t.answerLabels[valid[item.id - 1]]}`)),
    b("small", t.footer.asrsCopyright),
  ];
}

/**
 * The short version for the email: score, band with its figures and source,
 * and a pointer to the PDF. Short enough that the mailto: link stays under
 * about 2,000 characters, which every email app accepts (decisions #25).
 */
export function summaryBlocks(answers: unknown, t: Messages, date: Date): Block[] {
  const { screener, band } = scoreAnswers(answers);
  return [
    { kind: "title", text: t.output.title(date) },
    { kind: "paragraph", text: t.notADiagnosis },
    { kind: "heading", text: t.screenerHeading(screener) },
    { kind: "paragraph", text: t.bands[band.id].title },
    { kind: "paragraph", text: t.bands[band.id].body(band) },
    { kind: "source", text: sourceLine(t, band.source) },
    { kind: "small", text: t.output.fullResultInPdf },
  ];
}

/** Plain text: a blank line after the title and before headings and small print. */
export function toPlainText(blocks: readonly Block[]): string {
  return blocks
    .flatMap((block) => {
      switch (block.kind) {
        case "title":
          return [block.text, ""];
        case "heading":
        case "small":
          return ["", block.text];
        case "bullet":
          return [`- ${block.text}`];
        default:
          return [block.text];
      }
    })
    .join("\n");
}

/** The full result as plain text (same text as the PDF). */
export function formatResultText(answers: unknown, t: Messages, date: Date): string {
  return toPlainText(resultBlocks(answers, t, date));
}

function sourceLine(t: Messages, id: SourceId): string {
  return `${t.result.sourceLabel} ${t.sources[id].citation}. ${t.sources[id].url}`;
}
