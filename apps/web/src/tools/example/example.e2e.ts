import { expect, type Page, test } from "@playwright/test";

test("counts text", async ({ page }) => {
  await page.goto("/tools/example");
  await expect(page).toHaveTitle("Example Tool · Danylo DevKit");

  await page.getByRole("button", { name: "Load sample" }).click();

  await expect(page.getByRole("textbox", { name: "Text to count" })).toHaveValue(/Hello DevKit/);
  const resultTab = page.getByRole("tab", { name: "Result" });
  if (await resultTab.isVisible()) await resultTab.click();
  await expect(page.getByText("Characters", { exact: true })).toBeVisible();
  await expect(page.getByRole("definition").first()).toHaveText("24");
});

test("shows a skeleton until the tool's code has loaded", async ({ page }) => {
  await page.route("**/_next/static/**/*.js", (route) => route.abort());
  await page.goto("/tools/example");

  await expect(page.getByRole("heading", { level: 1, name: "Example Tool" })).toBeVisible();
  await expect(page.getByText("Loading tool…")).toBeAttached();
});

test("the tool's code loads only on its own page", async ({ page }) => {
  // A string from the tool's UI, so it is in the tool's chunk only.
  const marker = "Text to count";

  expect((await loadedScripts(page, "/")).some((code) => code.includes(marker))).toBe(false);
  expect((await loadedScripts(page, "/tools/example")).some((code) => code.includes(marker))).toBe(
    true,
  );
});

test("unknown tools are 404", async ({ page }) => {
  expect((await page.goto("/tools/no-such-tool"))?.status()).toBe(404);
});

/** Source of every script the page requests. */
async function loadedScripts(page: Page, path: string): Promise<string[]> {
  await page.goto(path, { waitUntil: "networkidle" });
  const urls = await page.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .map((entry) => entry.name)
      .filter((name) => new URL(name).pathname.endsWith(".js")),
  );
  expect(urls.length).toBeGreaterThan(0);
  return Promise.all(urls.map(async (url) => (await page.request.get(url)).text()));
}
