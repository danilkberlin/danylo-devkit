import { AxeBuilder } from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

/** On small screens the sidebar is inside a disclosure. */
async function openSidebar(page: Page) {
  const summary = page.getByText("All documentation pages");
  if (await summary.isVisible()) await summary.click();
  return page.getByRole("navigation", { name: "Documentation" });
}

test("moves between pages with the sidebar and the pager", async ({ page }) => {
  await page.goto("/docs");
  await expect(page).toHaveTitle("Introduction · Docs · Danylo DevKit");

  await (await openSidebar(page)).getByRole("link", { name: "Working with files" }).click();
  await expect(page).toHaveURL(/\/docs\/guides\/files$/);
  await expect(page.getByRole("heading", { level: 1, name: "Working with files" })).toBeVisible();
  await expect(
    (await openSidebar(page)).getByRole("link", { name: "Working with files" }),
  ).toHaveAttribute("aria-current", "page");

  await page
    .getByRole("navigation", { name: "Previous and next page" })
    .getByRole("link", { name: "Previous" })
    .click();
  await expect(page).toHaveURL(/\/docs\/guides\/keyboard-shortcuts$/);
});

test("copies code", async ({ page, context, browserName }) => {
  test.skip(browserName !== "chromium", "Only Chromium lets tests read the clipboard");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/docs/guides/files");
  await page.getByRole("button", { name: "Copy" }).click();

  await expect(page.getByText("Copied to clipboard")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    "iconv -f ISO-8859-1 -t UTF-8 data.json > data-utf8.json",
  );
});

test("the table of contents jumps to sections, below the header", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 400 });
  await page.goto("/docs/guides/files");
  await page
    .getByRole("navigation", { name: "On this page" })
    .getByRole("link", { name: "Change the encoding" })
    .click();

  await expect(page).toHaveURL(/#change-the-encoding$/);
  const heading = page.getByRole("heading", { name: "Change the encoding" });
  await expect(heading).toBeInViewport();
  expect((await heading.boundingBox())?.y).toBeGreaterThan(56);
});

test("docs fit a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  for (const path of ["/docs/guides/files", "/docs/guides/keyboard-shortcuts"]) {
    await page.goto(path);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  }
});

test("searches the docs, also offline, and opens the section", async ({ page, context }) => {
  const index = page.waitForResponse(/\/docs\/search-index\.json$/);
  await page.goto("/docs/guides/files", { waitUntil: "networkidle" });
  await (await index).finished();
  await context.setOffline(true);

  await page.getByRole("searchbox", { name: "Search the documentation" }).fill("encoding iconv");
  const results = page.getByRole("region", { name: "Search results" });
  await expect(results.getByRole("link")).toHaveCount(1);
  await expect(results.getByRole("link")).toContainText("Working with files");
  await expect(results.getByRole("link")).toContainText("Change the encoding");

  // A section of the open page: the page comes back and scrolls to it.
  await results.getByRole("link").click();
  await expect(page).toHaveURL(/\/docs\/guides\/files#change-the-encoding$/);
  await expect(page.getByRole("heading", { name: "Change the encoding" })).toBeInViewport();
  await expect(results).toBeHidden();
});

test("Enter opens the first result on another page", async ({ page }) => {
  await page.goto("/docs");
  const search = page.getByRole("searchbox", { name: "Search the documentation" });
  await search.fill("iconv");
  await expect(page.getByRole("status").filter({ hasText: "1 result" })).toBeVisible();
  await search.press("Enter");

  await expect(page).toHaveURL(/\/docs\/guides\/files#change-the-encoding$/);
  await expect(page.getByRole("heading", { name: "Change the encoding" })).toBeInViewport();
  await expect(search).toHaveValue("");
});

test("search results have no serious axe violations and fit a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.goto("/docs");
    await page.getByRole("searchbox", { name: "Search the documentation" }).fill("json");
    await expect(page.getByRole("region", { name: "Search results" })).toBeVisible();

    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(
      violations.filter(({ impact }) => impact === "serious" || impact === "critical"),
    ).toEqual([]);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  }
});

test("unknown docs pages are 404", async ({ page }) => {
  expect((await page.goto("/docs/no-such-page"))?.status()).toBe(404);
});
