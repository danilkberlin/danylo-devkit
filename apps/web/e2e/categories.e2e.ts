import { expect, test } from "@playwright/test";

import { categories } from "@/registry/categories";
import { tools } from "@/registry/tools";

test("the header leads to every category", async ({ page, isMobile }) => {
  await page.goto("/");
  if (isMobile) await page.getByRole("button", { name: "Open menu" }).click();
  await page
    .getByRole("navigation", { name: isMobile ? "Mobile" : "Main" })
    .getByRole("link", { name: "Categories" })
    .click();

  await expect(page).toHaveURL("/categories");
  const links = page.getByRole("main").getByRole("link");
  await expect(links).toHaveText(categories.map(({ name }) => name));

  await links.filter({ hasText: "JSON" }).click();
  await expect(page).toHaveURL("/categories/json");
});

test("every category has a static page with its text and tools", async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false });

  for (const { slug, title, intro } of categories) {
    await page.goto(`/categories/${slug}`);
    const main = page.getByRole("main");
    await expect(main.getByRole("heading", { level: 1 })).toHaveText(title);
    await expect(main.getByText(intro)).toBeVisible();

    const names = tools.filter(({ category }) => category === slug).map(({ name }) => name);
    for (const name of names) {
      await expect(main.getByRole("link", { name, exact: true })).toBeVisible();
    }
    // Only a category without tools asks for ideas, and is hidden from search engines.
    await expect(main.getByRole("link", { name: "Request a tool" })).toHaveCount(
      names.length ? 0 : 1,
    );
    await expect(page.locator('meta[name="robots"]')).toHaveCount(names.length ? 0 : 1);
  }
  await page.close();
});

test("the catalog leads to the categories", async ({ page }) => {
  await page.goto("/tools");
  await page
    .getByRole("navigation", { name: "Categories" })
    .getByRole("link", { name: "Security" })
    .click();

  await expect(page).toHaveURL("/categories/security");
  await expect(page.getByRole("heading", { name: "Security tools" })).toBeVisible();
});

test("an unknown category is a 404", async ({ page }) => {
  expect((await page.goto("/categories/games"))?.status()).toBe(404);
});
