import { expect, test } from "@playwright/test";

test("Enter in the search opens the first match", async ({ page }) => {
  await page.goto("/");
  const search = page.getByRole("searchbox", { name: "Search tools" });

  await search.fill("beautify");
  await expect(page.getByRole("region", { name: "Search results" })).toContainText(
    "JSON Formatter",
  );
  await search.press("Enter");

  await expect(page).toHaveURL("/tools/json-formatter");
});

test("keeps what was typed before the page became interactive", async ({ page }) => {
  let release = () => {};
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/_next/static/**/*.js", async (route) => {
    await released;
    await route.continue();
  });
  await page.goto("/", { waitUntil: "commit" });
  const search = page.getByRole("searchbox", { name: "Search tools" });

  await search.pressSequentially("beautify");
  release();

  await expect(page.getByRole("region", { name: "Search results" })).toBeVisible();
  await expect(search).toHaveValue("beautify");
});

test("categories lead to the filtered catalog", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "Categories" })
    .getByRole("link", { name: "JSON" })
    .click();

  await expect(page).toHaveURL("/tools?category=json");
  await expect(page.getByRole("combobox", { name: "Category" })).toHaveText("JSON");
});

for (const width of [360, 768, 1280]) {
  test(`fits at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");

    for (const name of ["Featured tools", "All tools", "Why DevKit?"]) {
      await expect(page.getByRole("region", { name })).toBeVisible();
    }
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });
}
