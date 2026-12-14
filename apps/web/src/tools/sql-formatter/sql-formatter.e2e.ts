import { expect, type Page, test } from "@playwright/test";

const PATH = "/tools/sql-formatter";
const input = (page: Page) => page.getByRole("textbox", { name: "SQL input" });
const output = (page: Page) => page.getByRole("textbox", { name: "SQL output" });
const format = (page: Page) => page.getByRole("button", { name: "Format", exact: true }).click();

/** `fill` returns before the editor has told the app about the text; Reset shows when it has. */
async function enter(page: Page, text: string): Promise<void> {
  await input(page).fill(text);
  await expect(page.getByRole("button", { name: "Reset" })).toBeEnabled();
}

async function choose(page: Page, list: string, option: string): Promise<void> {
  await page.getByRole("combobox", { name: list }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}

test.beforeEach(async ({ page }) => {
  await page.goto(PATH);
});

test("formats typed SQL with the keyboard, and minifies it", async ({ page }) => {
  await expect(page).toHaveTitle("SQL Formatter · Danylo DevKit");
  await enter(page, "select a, b from t");
  await page.keyboard.press("ControlOrMeta+Enter");

  // On small screens this also shows that the output tab opens by itself.
  await expect(output(page)).toBeVisible();
  await expect(output(page).locator(".cm-line")).toHaveText([
    "select",
    "  a,",
    "  b",
    "from",
    "  t",
  ]);

  await page.getByRole("button", { name: "Minify", exact: true }).click();
  await expect(output(page)).toHaveText("select a,b from t");
});

test("remembers the dialect and the options, but not the SQL", async ({ page }) => {
  await enter(page, "select `secret`");
  await choose(page, "Dialect", "MySQL");
  await choose(page, "Keywords", "KEYWORDS in upper case");
  await choose(page, "Indentation", "Tabs");
  await page.getByRole("switch", { name: "Minify without comments" }).click();

  await page.reload();

  await expect(page.getByRole("combobox", { name: "Dialect" })).toHaveText("MySQL");
  await expect(page.getByRole("combobox", { name: "Keywords" })).toHaveText(
    "KEYWORDS in upper case",
  );
  await expect(page.getByRole("combobox", { name: "Indentation" })).toHaveText("Tabs");
  await expect(page.getByRole("switch", { name: "Minify without comments" })).toBeChecked();
  await expect(input(page)).toHaveText("Paste, type or drop SQL…");
});

test("formats again when the dialect changes", async ({ page }) => {
  await enter(page, "select `a`");
  await format(page);
  await expect(page.getByText("Unexpected “`a`”.")).toBeVisible();

  await choose(page, "Dialect", "MySQL");
  await expect(page.getByRole("status")).toContainText("Done in");
  await page.getByRole("button", { name: "Minify", exact: true }).click();
  await expect(output(page)).toHaveText("select `a`");
});

test("explains an error and jumps to it", async ({ page }) => {
  await enter(page, "select 1\n, 2)");
  await format(page);

  await expect(page.getByText("“)” closes a bracket that was not opened.")).toBeVisible();
  await page.getByRole("button", { name: "Line 2, column 4" }).click();
  await expect(input(page)).toBeFocused();
  await page.keyboard.press("Delete");
  await format(page);
  await expect(output(page)).toContainText("2");
});

test("formats a file in the worker and downloads the result", async ({ page }) => {
  // Over the limit of 20,000 characters.
  const worker = page.waitForEvent("worker");
  await page.getByTestId("file-input").setInputFiles({
    name: "query.sql",
    mimeType: "application/sql",
    buffer: Buffer.from("select a from t;\n".repeat(2_000)),
  });
  await expect(input(page)).toContainText("select a from t;");
  await format(page);
  await worker;
  await expect(output(page).locator(".cm-line").nth(1)).toHaveText("  a");

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download" }).click();
  expect((await download).suggestedFilename()).toBe("formatted.sql");
});

test("fits a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.getByRole("button", { name: "Load sample" }).click();
  await format(page);
  await expect(output(page)).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});
