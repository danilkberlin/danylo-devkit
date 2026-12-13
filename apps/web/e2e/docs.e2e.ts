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

test("unknown docs pages are 404", async ({ page }) => {
  expect((await page.goto("/docs/no-such-page"))?.status()).toBe(404);
});
