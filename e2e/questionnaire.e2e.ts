import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

const LABELS = ["Never", "Rarely", "Sometimes", "Often", "Very Often"];

/** Click an answer on the visible question; the page then moves on by itself. */
async function answer(page: Page, item: number, code: number) {
  const question = page.locator(`#q${item}`);
  await expect(question).toBeVisible();
  await question.getByLabel(LABELS[code], { exact: true }).check();
}

test("golden case: answers stay on the page, result shows the cited figures", async ({ page }) => {
  await page.goto("/test");

  // Golden case (brief 5.5): items 1–3 Sometimes, item 4 Often, rest Never.
  const golden = [2, 2, 2, 3, ...Array(14).fill(0)];
  for (let i = 0; i < 18; i++) {
    await answer(page, i + 1, golden[i]); // waits for each question to appear
  }

  // From here on, no request may leave the page (brief: nothing is sent).
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));

  await page.getByRole("button", { name: "Show my result" }).click();

  const result = page.locator("#result");
  await expect(result).toBeVisible();
  await expect(result).toBeFocused();
  await expect(result).toContainText("Screening score: 4 out of 6");
  await expect(result).toContainText("68.7%");
  await expect(result).toContainText("0.5%");
  await expect(result).toContainText("Inattention: 4 of 9");
  await expect(result).toContainText("Hyperactivity / impulsivity: 0 of 9");
  await expect(result).toContainText("not a diagnosis");
  await expect(result.getByRole("link", { name: /Table 4/ })).toHaveAttribute("href", /doi\.org/);

  // Email draft: built in the browser; a short summary that points to the PDF.
  // Reading the href alone would pass even if the button stayed hidden.
  await expect(page.locator("#result-actions")).toBeVisible();
  const emailLink = page.getByRole("link", { name: "Open in my email app" });
  await expect(emailLink).toBeVisible();
  const href = await emailLink.getAttribute("href");
  expect(href).toMatch(/^mailto:\?subject=/);
  const body = new URLSearchParams(href!.slice("mailto:?".length)).get("body")!;
  expect(body).toContain("Screening score: 4 out of 6");
  expect(body).toContain("68.7%");
  expect(body).toContain("download on the result page");
  expect(body).not.toContain("When you have a task"); // the answers are in the PDF only

  expect(new URL(page.url()).search).toBe(""); // no ?q1=… in the URL
  expect(requests).toEqual([]);
});

test("every page shows the test-version banner (until go-live)", async ({ page }) => {
  for (const path of ["/", "/test"]) {
    await page.goto(path);
    await expect(page.getByText("Test version:")).toBeVisible();
  }
});

test("clicking an answer moves on by itself; Back returns, Next keeps the answer", async ({ page }) => {
  await page.goto("/test");
  await expect(page.getByText("Choosing an answer takes you to the next question")).toBeVisible();
  await expect(page.getByText("Question 1 of 18")).toBeVisible();
  await expect(page.locator("#q2")).toBeHidden();
  await expect(page.getByRole("button", { name: "Next" })).toBeDisabled();

  await answer(page, 1, 1);
  await expect(page.getByText("Question 2 of 18")).toBeVisible();
  await expect(page.locator("#q1")).toBeHidden();

  // Back to an answered question: answer kept, Next moves on without re-answering.
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.locator("#q1").getByLabel("Rarely", { exact: true })).toBeChecked();
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText("Question 2 of 18")).toBeVisible();
});

test("keyboard: arrow keys change the answer without moving on, Enter moves on", async ({ page }) => {
  await page.goto("/test");
  await page.locator("#q1 input").first().focus();
  await page.keyboard.press("ArrowDown"); // selects "Rarely"
  await page.keyboard.press("ArrowDown"); // selects "Sometimes"
  await page.waitForTimeout(600); // longer than the auto-advance delay
  await expect(page.getByText("Question 1 of 18")).toBeVisible();
  await expect(page.locator("#q1").getByLabel("Sometimes", { exact: true })).toBeChecked();

  await page.keyboard.press("Enter");
  await expect(page.getByText("Question 2 of 18")).toBeVisible();
});

test("Download PDF: a PDF of the result, built in the browser with code from this site only", async ({ page }) => {
  await page.goto("/test");
  for (let i = 1; i <= 18; i++) await answer(page, i, i <= 4 ? 3 : 0);
  await page.getByRole("button", { name: "Show my result" }).click();

  // From here on, record every request: the only one allowed is our own PDF code.
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));

  const downloadStarted = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF" }).click();
  const download = await downloadStarted;

  expect(download.suggestedFilename()).toMatch(/^asrs-result-\d{4}-\d{2}-\d{2}\.pdf$/);
  const pdf = readFileSync(await download.path()).toString("latin1");
  expect(pdf.startsWith("%PDF-")).toBe(true);
  expect(pdf).toContain("Screening score: 4 out of 6");

  // Exactly one request: our own PDF code, loaded on click (not before). jsPDF's
  // optional parts (html2canvas, DOMPurify, canvg) are built but must never load.
  const origin = new URL(page.url()).origin;
  expect(requests).toHaveLength(1);
  expect(requests[0]).toMatch(new RegExp(`^${origin}/_astro/pdf\\.[\\w-]+\\.js$`));
});


/** Golden answers by clicking, then show the result. */
async function finishGolden(page: Page) {
  await page.goto("/test");
  for (let i = 1; i <= 18; i++) await answer(page, i, i <= 3 ? 2 : i === 4 ? 3 : 0);
  await page.getByRole("button", { name: "Show my result" }).click();
}

test("Copy result text: the full text with all answers, announced, nothing sent", async ({ page, context }) => {
  // Headless Chromium only allows clipboard access when granted explicitly.
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await finishGolden(page);
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));

  await page.getByRole("button", { name: "Copy result text" }).click();

  await expect(page.getByRole("status")).toHaveText(/^Copied\./);
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain("Screening score: 4 out of 6");
  expect(copied).toContain("68.7%");
  expect(copied).toMatch(/4\. When you have a task .* — Often/); // the answers appendix
  expect(requests).toEqual([]);
});

test("Copy result text: if the browser refuses, it says so and points to the PDF", async ({ page }) => {
  await finishGolden(page);
  // Simulate a browser that refuses clipboard access.
  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new DOMException("denied", "NotAllowedError"));
  });

  await page.getByRole("button", { name: "Copy result text" }).click();

  await expect(page.getByRole("status")).toHaveText(/didn't allow copying.*Download PDF/);
});
