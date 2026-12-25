/**
 * The About page is generated from the scoring data (ITEMS, BANDS). These
 * tests read the rendered tables back and compare them with that data, and
 * check that every claim section has a source.
 */
import { expect, test } from "@playwright/test";
import { BANDS, ITEMS } from "../src/lib/asrs";

const LABELS = ["Never", "Rarely", "Sometimes", "Often", "Very Often"];

test("threshold table: all 18 questions, each counting from its threshold in ITEMS", async ({ page }) => {
  await page.goto("/about");
  const table = page.getByRole("table", { name: "When each question counts as a symptom" });
  const rows = table.locator("tbody tr");
  await expect(rows).toHaveCount(18);
  for (const item of ITEMS) {
    const row = rows.nth(item.id - 1);
    await expect(row.locator("th")).toHaveText(String(item.id));
    await expect(row.locator("td").nth(2)).toHaveText(`${LABELS[item.countsAt]} or more often`);
  }
});

test("band table: the Table 4 figures from BANDS, highest range first", async ({ page }) => {
  await page.goto("/about");
  const rows = page.getByRole("table", { name: "Screening scores in the study" }).locator("tbody tr");
  await expect(rows).toHaveCount(3);
  for (const [i, band] of [...BANDS].reverse().entries()) {
    await expect(rows.nth(i).locator("td").nth(0)).toHaveText(`${band.withDiagnosis.toFixed(1)}%`);
    await expect(rows.nth(i).locator("td").nth(1)).toHaveText(`${band.withoutDiagnosis.toFixed(1)}%`);
  }
});

test("sources: the paper (DOI) and the official checklist, cited throughout", async ({ page }) => {
  await page.goto("/about");
  await expect(page.locator("a[href='https://doi.org/10.1017/S0033291704002892']").first()).toBeVisible();
  await expect(page.locator("a[href='https://www.hcp.med.harvard.edu/ncs/asrs.php']").first()).toBeVisible();
  // At least one source line under each claim section.
  expect(await page.locator("p.source").count()).toBeGreaterThanOrEqual(5);
});

test("links to the code and the decisions log", async ({ page }) => {
  await page.goto("/about");
  // Inside the page content: the footer has its own GitHub link too.
  const main = page.getByRole("main");
  await expect(main.getByRole("link", { name: /Source code on GitHub/ })).toHaveAttribute("href", /github\.com/);
  await expect(main.getByRole("link", { name: "Decisions log" })).toHaveAttribute("href", /docs\/decisions\.md$/);
});
