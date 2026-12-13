import { expect, test } from "@playwright/test";

test("the 404 page suggests tools by words in the address", async ({ page }) => {
  expect((await page.goto("/tools/json-format"))?.status()).toBe(404);
  await expect(page).toHaveTitle("This page could not be found. · Danylo DevKit");

  const suggestions = page.getByRole("region", { name: "Did you mean one of these?" });
  await suggestions.getByRole("link", { name: "JSON Formatter" }).click();
  await expect(page).toHaveURL(/\/tools\/json-formatter$/);
});

test("the 404 page has a tool search", async ({ page }) => {
  await page.goto("/zzzzzz", { waitUntil: "networkidle" });
  await expect(page.getByRole("main").getByRole("region")).toHaveCount(0);

  await page.getByRole("main").getByRole("searchbox", { name: "Search tools" }).fill("uuid");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/tools\/uuid-generator$/);
});
