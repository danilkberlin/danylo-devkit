import { expect, test } from "@playwright/test";

test("favorites and recently used tools appear on the home page", async ({ page }) => {
  await page.goto("/");
  const main = page.getByRole("main");
  await expect(main.getByRole("region", { name: "Favorites" })).toBeHidden();
  await expect(main.getByRole("region", { name: "Recently used" })).toBeHidden();

  // The star is on top of the card's link and must not open the tool.
  await page.goto("/tools");
  await main.getByRole("button", { name: "Favorite JSON Formatter" }).click();
  await expect(page).toHaveURL("/tools");
  await main.getByRole("link", { name: "JSON Formatter" }).click();

  const star = main.getByRole("button", { name: "Favorite JSON Formatter" });
  await expect(page).toHaveURL("/tools/json-formatter");
  await expect(star).toHaveAttribute("aria-pressed", "true");

  await page.goto("/");
  await expect(main.getByRole("region", { name: "Favorites" })).toBeVisible();
  await main
    .getByRole("region", { name: "Recently used" })
    .getByRole("link", { name: "JSON Formatter" })
    .click();
  await expect(page).toHaveURL("/tools/json-formatter");
  await star.click();
  await expect(star).toHaveAttribute("aria-pressed", "false");

  await page.goto("/");
  await expect(main.getByRole("region", { name: "Recently used" })).toBeVisible();
  await expect(main.getByRole("region", { name: "Favorites" })).toBeHidden();
});
