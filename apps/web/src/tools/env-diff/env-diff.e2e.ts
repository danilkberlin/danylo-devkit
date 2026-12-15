import { readFile } from "node:fs/promises";

import { expect, type Page, test } from "@playwright/test";

// On Android, the editor loses a line break when the next key follows at once.
const TYPING = { delay: 50 };

type Name = "First" | "Second";

// On small screens, one of the two files is in a hidden tab.
const editor = (page: Page, name: Name) =>
  page.getByRole("textbox", { name: `${name} .env file`, includeHidden: true });
const row = (page: Page, name: string) =>
  page.getByRole("row").filter({ has: page.getByRole("rowheader", { name }) });

/** Opens a file on one side, which also brings its tab to the front. */
async function open(page: Page, name: Name, text: string, filename: string): Promise<void> {
  await page
    .getByTestId("file-input")
    .nth(name === "First" ? 0 : 1)
    .setInputFiles({ name: filename, mimeType: "", buffer: Buffer.from(text) });
  await expect(editor(page, name)).not.toContainText("Paste, type or drop a .env file…");
}

async function showFile(page: Page, name: Name): Promise<void> {
  const tab = page.getByRole("tab", { name: `${name} file`, exact: true });
  if (await tab.isVisible()) await tab.click();
  await expect(editor(page, name)).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/tools/env-diff");
});

test("compares typed files and hides what is typed", async ({ page }) => {
  await expect(page).toHaveTitle("Environment Diff · Danylo DevKit");
  await showFile(page, "First");
  await editor(page, "First").click();
  await page.keyboard.type("PORT=3000\nDB_PASSWORD=hunter1", TYPING);
  await expect(editor(page, "First").locator(".cm-line")).toHaveText([
    "PORT=••••••",
    "DB_PASSWORD=••••••",
  ]);
  await showFile(page, "Second");
  await editor(page, "Second").click();
  await page.keyboard.type("PORT=3001\nDEBUG=hunter2", TYPING);

  await expect(row(page, "PORT")).toContainText("Different");
  await expect(row(page, "DB_PASSWORD")).toContainText("Missing");
  await expect(row(page, "DEBUG")).toContainText("Extra");
  expect(await page.content()).not.toContain("hunter");

  await page.getByRole("button", { name: "Show DB_PASSWORD in First file" }).click();
  await expect(row(page, "DB_PASSWORD")).toContainText("hunter1");
  expect(await page.content()).not.toContain("hunter2");
});

test("compares only the names", async ({ page }) => {
  await open(page, "First", "A=1\nB=2\n", ".env.example");
  await open(page, "Second", "A=3\nC=4\n", ".env.local");
  await page.getByRole("switch", { name: "Names only" }).click();
  await expect(row(page, "A")).toContainText("In both");
  await page.getByRole("switch", { name: "Only differences" }).click();
  await expect(page.getByRole("rowheader")).toHaveText(["B", "C"]);

  // The switches are saved, the files are not.
  await page.reload();
  await expect(page.getByRole("switch", { name: "Names only" })).toBeChecked();
  await expect(editor(page, "First")).toHaveText("Paste, type or drop a .env file…");
});

test("downloads a report without values", async ({ page }) => {
  await open(page, "First", "A=hunter1\nB=hunter2\n", ".env.example");
  await open(page, "Second", "A=hunter3\nA=hunter4\n", ".env");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download report" }).click();

  const file = await download;
  expect(file.suggestedFilename()).toBe("env-diff.md");
  const report = await readFile(await file.path(), "utf8");
  expect(report).toContain("## Missing in .env (1)\n\n- `B`");
  expect(report).toContain("- `A` (lines 1, 2)");
  expect(report).not.toContain("hunter");
});

test("explains a mistake and goes to it", async ({ page }) => {
  await open(page, "Second", "A=1\nPASS=abc#def\n", ".env");
  await open(page, "First", "A=1\n", ".env.example");

  await expect(page.getByRole("status")).toContainText(
    ".env: The value ends before the “#”: the rest is a comment.",
  );
  await page.getByRole("button", { name: "Line 2, column 1" }).click();
  await expect(editor(page, "Second")).toBeFocused();
});

test("refuses other files", async ({ page }) => {
  await page
    .getByTestId("file-input")
    .first()
    .setInputFiles({ name: "photo.png", mimeType: "image/png", buffer: Buffer.from("x") });
  await expect(page.getByText(/photo\.png/)).toBeVisible();
  await expect(editor(page, "First")).toHaveText("Paste, type or drop a .env file…");
});

test("fits a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.getByRole("button", { name: "Load sample" }).click();
  await expect(page.getByRole("table")).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});
