import { expect, type Page, test } from "@playwright/test";

const PATH = "/tools/json-formatter";

test("shows a skeleton until the tool's code has loaded", async ({ page }) => {
  await page.route("**/_next/static/**/*.js", (route) => route.abort());
  await page.goto(PATH);

  await expect(page.getByRole("heading", { level: 1, name: "JSON Formatter" })).toBeVisible();
  await expect(page.getByText("Loading tool…")).toBeAttached();
});

test("the tool's code loads only on its own page", async ({ page }) => {
  // Used by the tool only, so it is in no other chunk.
  const marker = "minified.json";

  expect((await loadedScripts(page, "/")).some((code) => code.includes(marker))).toBe(false);
  expect((await loadedScripts(page, PATH)).some((code) => code.includes(marker))).toBe(true);
});

test("short docs are collapsed and lead to the full page", async ({ page }) => {
  await page.goto(PATH);
  const docs = page.getByRole("region", { name: "Documentation" });
  const link = docs.getByRole("link", { name: "Full documentation" });
  await expect(link).toBeHidden();

  await docs.getByText("How to use").click();
  await expect(docs.getByRole("listitem").first()).toBeVisible();
  await link.click();

  await expect(page).toHaveURL(/\/docs\/tools\/json-formatter$/);
  await expect(page.getByRole("heading", { level: 1, name: "JSON Formatter" })).toBeVisible();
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
