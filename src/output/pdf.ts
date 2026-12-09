/**
 * The full result as a PDF, created in the browser (decisions #23).
 * Draws the same blocks as the plain text (resultText.ts); this file only
 * decides fonts, sizes and page layout.
 *
 * The page script loads this module (and jsPDF with it) only when the user
 * clicks "Download PDF", so the questionnaire itself stays small.
 */
import { jsPDF } from "jspdf";
import type { Messages } from "../i18n";
import { resultBlocks, type Block } from "./resultText";

// A4 in millimetres.
const PAGE_HEIGHT = 297;
const MARGIN = 20;
const TEXT_WIDTH = 210 - 2 * MARGIN;
const BULLET_INDENT = 5;
const PT_TO_MM = 0.3528; // 1 point = 1/72 inch

/** How each kind of block looks. Helvetica is built into every PDF reader. */
const STYLE: Record<Block["kind"], { size: number; bold: boolean; grey: boolean; spaceBefore: number }> = {
  title: { size: 16, bold: true, grey: false, spaceBefore: 0 },
  heading: { size: 12, bold: true, grey: false, spaceBefore: 6 },
  paragraph: { size: 10, bold: false, grey: false, spaceBefore: 1.5 },
  bullet: { size: 10, bold: false, grey: false, spaceBefore: 1.5 },
  source: { size: 8.5, bold: false, grey: true, spaceBefore: 1.5 },
  small: { size: 8.5, bold: false, grey: true, spaceBefore: 6 },
};

/** Build the PDF document. Throws, like scoreAnswers, on invalid answers. */
export function createResultPdf(answers: unknown, t: Messages, date: Date): jsPDF {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  doc.setProperties({ title: t.output.title(date) });
  let y = MARGIN;

  for (const block of resultBlocks(answers, t, date)) {
    const style = STYLE[block.kind];
    const indent = block.kind === "bullet" ? BULLET_INDENT : 0;
    const lineHeight = style.size * PT_TO_MM * 1.4;

    doc.setFont("helvetica", style.bold ? "bold" : "normal");
    doc.setFontSize(style.size);
    doc.setTextColor(style.grey ? 90 : 0);
    // Wrap the text to the available width; returns one string per line.
    const lines: string[] = doc.splitTextToSize(block.text, TEXT_WIDTH - indent);

    y += style.spaceBefore;
    // A heading must not sit alone at the bottom of a page: keep it with
    // the first line of what follows by asking for two lines of room.
    const needed = lineHeight * (block.kind === "heading" ? 2 : 1);
    if (y + needed > PAGE_HEIGHT - MARGIN) {
      doc.addPage();
      y = MARGIN;
    }
    if (block.kind === "bullet") doc.text("•", MARGIN, y + lineHeight * 0.75);

    for (const line of lines) {
      if (y + lineHeight > PAGE_HEIGHT - MARGIN) {
        doc.addPage();
        y = MARGIN;
      }
      // jsPDF places text by its baseline; 0.75 of the line height puts it inside the line.
      doc.text(line, MARGIN + indent, y + lineHeight * 0.75);
      y += lineHeight;
    }
  }
  return doc;
}

/** File name with the day, e.g. asrs-result-2026-12-09.pdf (local date, like the title). */
export function pdfFileName(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `asrs-result-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.pdf`;
}
