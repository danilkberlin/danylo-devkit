import { expect, type Page, test } from "@playwright/test";

const SHA256 = "d7a8fbb307d7809469ca9abcb0082e4f8d5651e46d3cdb762d02d0bf37c9e592";

const calculate = (page: Page) => page.getByRole("button", { name: "Calculate", exact: true });

/** On small screens, the input and the hashes are behind tabs. */
async function showPane(page: Page, name: "Input" | "Hashes"): Promise<void> {
  const tab = page.getByRole("tab", { name, exact: true });
  if (await tab.isVisible()) await tab.click();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/tools/hash-generator");
});

test("hashes text and compares it with a checksum", async ({ page }) => {
  await expect(page).toHaveTitle("Hash Generator · Danylo DevKit");
  await page.getByRole("button", { name: "Load sample" }).click();
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(page.getByText(SHA256)).toBeVisible();
  await expect(page.getByText("Not for security")).toHaveCount(2);

  await page.getByRole("textbox", { name: "Compare with" }).fill(`${SHA256}  fox.txt`);
  await expect(page.getByText("It matches SHA-256.")).toBeVisible();
});

test("calculates an HMAC", async ({ page }) => {
  await page.getByRole("button", { name: "Load sample" }).click();
  await page.getByRole("switch", { name: /HMAC/ }).click();
  await calculate(page).click();
  await expect(page.getByText("The key is empty.")).toBeVisible();

  await page.getByRole("textbox", { name: "Key" }).fill("key");
  await calculate(page).click();
  await expect(
    page.getByText("f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8"),
  ).toBeVisible();
});

test("hashes a file in the worker", async ({ page }) => {
  await page.getByTestId("file-input").setInputFiles({
    name: "fox.bin",
    mimeType: "application/octet-stream",
    buffer: Buffer.from("The quick brown fox jumps over the lazy dog"),
  });
  await expect(page.getByText(SHA256)).toBeVisible();
  await showPane(page, "Input");
  await expect(page.getByText("fox.bin")).toBeVisible();
});

test("remembers the algorithms", async ({ page }) => {
  await page.getByRole("checkbox", { name: "MD5" }).uncheck();
  await page.getByRole("checkbox", { name: "SHA3-512" }).check();
  await page.reload();
  await expect(page.getByRole("checkbox", { name: "MD5" })).not.toBeChecked();
  await expect(page.getByRole("checkbox", { name: "SHA3-512" })).toBeChecked();
});

test("fits a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const overflow = () =>
    page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
  await page.getByRole("switch", { name: /HMAC/ }).click();
  expect(await overflow()).toBe(0);
  await page.getByRole("switch", { name: /HMAC/ }).click();
  await calculate(page).click();
  await expect(page.getByRole("list", { name: "Hashes" })).toBeVisible();
  expect(await overflow()).toBe(0);
});
