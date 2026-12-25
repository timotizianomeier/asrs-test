/**
 * The shape every language file must have. A language that misses a key
 * (or one of the 18 items, 5 answer labels, 3 bands) fails the type check.
 */
import type { Answer, Band, BandId, Domain, ItemId, SourceId } from "../lib/asrs";

export interface Messages {
  /** Site frame (BaseLayout): name, skip link and footer lines. */
  readonly siteName: string;
  readonly skipToContent: string;
  /** Shown on every page until go-live (docs/decisions.md #18). */
  readonly testBanner: string;
  readonly footer: {
    readonly help: string;
    readonly asrsCopyright: string;
    readonly codeLink: string;
  };

  /** Home page (brief 8.1). */
  readonly home: {
    readonly pageTitle: string;
    readonly metaDescription: string;
    readonly heading: string;
    readonly intro: string;
    readonly duration: string;
    readonly whyFreeHeading: string;
    readonly whyFree: string;
    readonly start: string;
  };

  /** Test page (brief 8.2). */
  readonly test: {
    readonly pageTitle: string;
    readonly heading: string;
    readonly partA: string;
    readonly partB: string;
    readonly submit: string;
    readonly noScript: string;
    readonly progress: (current: number, total: number) => string;
    readonly back: string;
    readonly next: string;
    /** Told up front because choosing an answer changes the screen (WCAG 3.2.2). */
    readonly autoAdvanceHint: string;
  };

  /** Result view (brief 8.3). */
  readonly result: {
    readonly heading: string;
    readonly sourceLabel: string;
  };

  /** "Take your result with you" block under the result (milestone 3). */
  readonly actions: {
    readonly heading: string;
    readonly email: string;
    readonly pdf: string;
    readonly copy: string;
    /** Announced to screen readers after copying (role="status"). */
    readonly copied: string;
    readonly copyFailed: string;
    readonly note: string;
  };

  /**
   * Email and PDF output (milestone 3). All site text must use only characters
   * the PDF's standard fonts can show (decisions #24; tested).
   */
  readonly output: {
    readonly title: (date: Date) => string;
    readonly answersHeading: string;
    /** Last line of the short email summary. */
    readonly fullResultInPdf: string;
  };

  /** Official instruction text shown above the questions. */
  readonly instructions: string;
  /** Official item wording, keyed by official item number. */
  readonly items: Readonly<Record<ItemId, string>>;
  /** Labels for the five answer codes. */
  readonly answerLabels: Readonly<Record<Answer, string>>;

  /** Shown before the test, on the result and in the email (brief 2.1). */
  readonly notADiagnosis: string;

  /** Result 5.1: heading for the screener score. */
  readonly screenerHeading: (score: number) => string;
  /** Result 5.1: one title + text per band. Figures come from the Band data. */
  readonly bands: Readonly<Record<BandId, { readonly title: string; readonly body: (band: Band) => string }>>;

  /** Result 5.2: area names, count line and the caveats always shown with it. */
  readonly domainsHeading: string;
  readonly domainNames: Readonly<Record<Domain, string>>;
  readonly domainCount: (count: number) => string;
  readonly domainCaveats: readonly string[];

  /** Result 5.3: "About the evidence" (collapsible). */
  readonly evidenceHeading: string;
  readonly evidenceLimitations: readonly string[];

  /** Full reference for each source a figure can cite. */
  readonly sources: Readonly<Record<SourceId, { readonly citation: string; readonly url: string }>>;

  /** About & sources page (brief 8.4). Every claim carries a source on the page. */
  readonly about: {
    readonly pageTitle: string;
    readonly metaDescription: string;
    readonly heading: string;
    readonly whatHeading: string;
    readonly whatIs: string;
    readonly screener: string;
    readonly notADiagnosis: string;
    readonly scoringHeading: string;
    readonly scoringIntro: string;
    readonly thresholdCaption: string;
    readonly thresholdColumns: { readonly item: string; readonly question: string; readonly area: string; readonly countsFrom: string };
    /** Follows an answer label: "Sometimes or more often". */
    readonly orMoreOften: string;
    readonly screenerScore: string;
    readonly bandCaption: string;
    readonly bandColumns: { readonly range: string; readonly withDiagnosis: string; readonly withoutDiagnosis: string };
    readonly areas: string;
    readonly notShownHeading: string;
    readonly notShown: readonly string[];
    readonly sourcesHeading: string;
    readonly codeHeading: string;
    readonly code: string;
    readonly codeLink: string;
    readonly decisionsLink: string;
  };
}
