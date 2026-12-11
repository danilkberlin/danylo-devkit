import { expect, type Page, test } from "@playwright/test";

const editor = (page: Page) => page.getByRole("textbox", { name: "Demo editor" });

test.beforeEach(async ({ page }) => {
  await page.goto("/dev/editor");
  await expect(editor(page)).toBeVisible();
});

test("edits text and follows the app theme", async ({ page }) => {
  await page.getByRole("button", { name: "Go to line 3" }).click();
  await expect(editor(page)).toBeFocused();
  await page.keyboard.type("9");
  await expect(editor(page)).toContainText("922");

  const background = () =>
    page.locator(".cm-editor").evaluate((element) => getComputedStyle(element).backgroundColor);
  const light = await background();
  await page.getByRole("button", { name: "Dark theme" }).click();
  await expect.poll(background).not.toBe(light);
});

test("marks diagnostics", async ({ page }) => {
  await page.getByRole("button", { name: "Mark last comma" }).click();

  await expect(page.locator(".cm-lintRange-error")).toHaveText(",");
});

test("doesn't trap keyboard focus", async ({ page }) => {
  await editor(page).focus();
  await page.keyboard.press("Tab");

  await expect(editor(page)).not.toBeFocused();
});

test("loads a language only when it is used", async ({ page }) => {
  const scripts: string[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith(".js")) scripts.push(request.url());
  });

  await page.getByRole("combobox", { name: "Language" }).click();
  await page.getByRole("option", { name: "python" }).click();

  await expect(editor(page)).toContainText("def hello");
  await expect(editor(page).locator("span[class]").first()).toBeVisible();
  expect(scripts.length).toBeGreaterThan(0);
});
