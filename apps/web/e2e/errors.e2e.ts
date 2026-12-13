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

test("a tool that crashes leaves the rest of the site working", async ({ page }) => {
  // Only the code of the JSON Formatter contains this name.
  let broken = true;
  await page.route("**/_next/static/**/*.js", async (route) => {
    const response = await route.fetch();
    const isTool = (await response.text()).includes("minified.json");
    if (broken && isTool) await route.abort();
    else await route.fulfill({ response });
  });
  await page.goto("/tools/json-formatter");

  const alert = page.getByRole("alert").filter({ hasText: "Something went wrong" });
  await expect(alert).toBeVisible();
  await expect(alert.getByRole("link", { name: "Report bug" })).toHaveAttribute(
    "href",
    /issues\/new\?template=bug_report\.yml&title=JSON\+Formatter/,
  );
  await expect(page.getByRole("banner")).toBeVisible();
  await expect(page.getByRole("contentinfo")).toBeVisible();

  broken = false;
  await alert.getByRole("button", { name: "Reload page" }).click();
  await expect(page.getByRole("button", { name: "Format", exact: true })).toBeVisible();
});
