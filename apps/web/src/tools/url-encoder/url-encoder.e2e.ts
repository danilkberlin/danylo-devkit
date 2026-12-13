import { expect, type Page, test } from "@playwright/test";

const url = (page: Page) => page.getByRole("textbox", { name: "URL to parse" });
const field = (page: Page, name: string) => page.getByRole("textbox", { name, exact: true });

/** On small screens, the input and the result are behind tabs. */
async function showPane(page: Page, name: string): Promise<void> {
  const tab = page.getByRole("tab", { name, exact: true });
  if (await tab.isVisible()) await tab.click();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/tools/url-encoder");
});

test("encodes and decodes text", async ({ page }) => {
  await expect(page).toHaveTitle("URL Encoder, Decoder & Parser · Danylo DevKit");
  await page.getByRole("textbox", { name: "Text to encode" }).fill("salt & pepper");
  await showPane(page, "Encoded");
  await expect(page.getByRole("textbox", { name: "Encoded text" })).toHaveText(
    "salt%20%26%20pepper",
  );

  await page.getByRole("tab", { name: "Decode" }).click();
  await page.getByRole("textbox", { name: "Text to decode" }).fill("salt%20%26%20pepper");
  await showPane(page, "Text");
  await expect(page.getByRole("textbox", { name: "Decoded text" })).toHaveText("salt & pepper");
});

test("marks malformed percent-encoding and jumps to it", async ({ page }) => {
  await page.getByRole("tab", { name: "Decode" }).click();
  await page.getByRole("textbox", { name: "Text to decode" }).fill("caf%E9");
  await expect(page.getByText("“%E9” doesn't stand for a UTF-8 character.")).toBeVisible();
  await page.getByRole("button", { name: "Line 1, column 4" }).click();
  await expect(page.getByRole("textbox", { name: "Text to decode" })).toBeFocused();
});

test("keeps the URL and the table of parameters in sync", async ({ page }) => {
  await page.getByRole("tab", { name: "Parse" }).click();
  await url(page).fill("https://example.com/search?q=flat+white&page=1#top");
  await showPane(page, "Parts");
  await expect(page.getByText("example.com", { exact: true })).toBeVisible();
  await expect(field(page, "Value of parameter 1")).toHaveValue("flat white");

  await field(page, "Value of parameter 2").fill("2");
  await page.getByRole("button", { name: "Add parameter" }).click();
  await page.keyboard.type("sort");
  await page.keyboard.press("Tab");
  await page.keyboard.type("a&b");
  await page.getByRole("button", { name: "Remove parameter 1" }).click();
  await showPane(page, "URL");
  await expect(url(page)).toHaveText("https://example.com/search?page=2&sort=a%26b#top");
});

test("remembers what the text is", async ({ page }) => {
  await page.getByRole("combobox", { name: "What the text is" }).click();
  await page.getByRole("option", { name: "Form data" }).click();
  await page.reload();
  await expect(page.getByRole("combobox", { name: "What the text is" })).toHaveText("Form data");
});

test("fits a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const overflow = () =>
    page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
  await page.getByRole("button", { name: "Load sample" }).click();
  expect(await overflow()).toBe(0);

  await page.getByRole("tab", { name: "Parse" }).click();
  await page.getByRole("button", { name: "Load sample" }).click();
  await expect(field(page, "Value of parameter 1")).toBeVisible();
  expect(await overflow()).toBe(0);
});
