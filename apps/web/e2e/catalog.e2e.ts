import { expect, type Page, test } from "@playwright/test";

const search = (page: Page) => page.getByRole("searchbox", { name: "Search tools" });
const card = (page: Page) => page.getByRole("main").getByRole("link", { name: "JSON Formatter" });

test("filters can be shared as a link", async ({ page, context }) => {
  await page.goto("/tools");
  // A keyword: not visible on the card.
  await search(page).fill("beautify");
  await page.getByRole("combobox", { name: "Category" }).click();
  await page.getByRole("option", { name: "JSON" }).click();
  await page.getByRole("combobox", { name: "Sort by" }).click();
  await page.getByRole("option", { name: "Recently added" }).click();
  await expect(page).toHaveURL("/tools?q=beautify&category=json&sort=recent");

  const shared = await context.newPage();
  await shared.goto(page.url());

  await expect(search(shared)).toHaveValue("beautify");
  await expect(shared.getByRole("combobox", { name: "Category" })).toHaveText("JSON");
  await expect(shared.getByRole("combobox", { name: "Sort by" })).toHaveText("Recently added");
  await expect(card(shared)).toBeVisible();
});

test("keeps the filters when coming back from a tool", async ({ page }) => {
  await page.goto("/tools");
  await search(page).fill("json");
  await card(page).click();
  await expect(page).toHaveURL(/\/tools\/json-formatter$/);

  await page.goBack();

  await expect(page).toHaveURL("/tools?q=json");
  await expect(search(page)).toHaveValue("json");
});

test("the menu link resets the filters", async ({ page, isMobile }) => {
  await page.goto("/tools?q=no-such-tool");
  await expect(page.getByRole("link", { name: "Request a tool" })).toBeVisible();

  if (isMobile) await page.getByRole("button", { name: "Open menu" }).click();
  await page
    .getByRole("navigation", { name: isMobile ? "Mobile" : "Main" })
    .getByRole("link", { name: "Tools" })
    .click();

  await expect(page).toHaveURL("/tools");
  await expect(search(page)).toHaveValue("");
  await expect(card(page)).toBeVisible();
});

test("lists the tools without JavaScript", async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  await page.goto("/tools");

  await expect(card(page)).toBeVisible();
  await page.close();
});
