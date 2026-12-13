import { expect, type Page, test } from "@playwright/test";

const PIXEL =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

const content = (page: Page) => page.getByRole("textbox", { name: "Text to encode" });
const encoded = (page: Page) => page.getByRole("textbox", { name: "Base64 output" });
const input = (page: Page) => page.getByRole("textbox", { name: "Base64 to decode" });
const preview = (page: Page) => page.getByRole("img", { name: "Preview of the decoded image" });

/** On small screens, the input and the result are behind tabs. */
async function showPane(page: Page, name: "Base64" | "Result"): Promise<void> {
  const tab = page.getByRole("tab", { name, exact: true });
  if (await tab.isVisible()) await tab.click();
}

async function download(page: Page): Promise<{ name: string; content: Buffer }> {
  const started = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download" }).click();
  const file = await started;
  const chunks: Buffer[] = [];
  for await (const chunk of await file.createReadStream()) chunks.push(chunk as Buffer);
  return { name: file.suggestedFilename(), content: Buffer.concat(chunks) };
}

test.beforeEach(async ({ page }) => {
  await page.goto("/tools/base64");
});

test("encodes text with emoji and Cyrillic, and decodes it again", async ({ page }) => {
  await expect(page).toHaveTitle("Base64 Encoder & Decoder · Danylo DevKit");
  await content(page).fill("Привіт 👋");
  await showPane(page, "Base64");
  await expect(encoded(page)).toHaveText("0J/RgNC40LLRltGCIPCfkYs=");

  await page.getByRole("tab", { name: "Decode" }).click();
  await input(page).fill("0J/RgNC40LLRltGCIPCfkYs=");
  await showPane(page, "Result");
  await expect(page.getByRole("textbox", { name: "Decoded text" })).toHaveText("Привіт 👋");
});

test("turns a file into a data URL", async ({ page }) => {
  await page.getByRole("combobox", { name: "Output format" }).click();
  await page.getByRole("option", { name: "Data URL" }).click();
  await page.getByTestId("file-input").setInputFiles({
    name: "pixel.png",
    mimeType: "image/png",
    buffer: Buffer.from(PIXEL, "base64"),
  });
  await expect(encoded(page)).toHaveText(`data:image/png;base64,${PIXEL}`);
});

test("previews a decoded image and downloads it unchanged", async ({ page }) => {
  await page.getByRole("tab", { name: "Decode" }).click();
  await input(page).fill(PIXEL);
  await showPane(page, "Result");
  await expect(preview(page)).toBeVisible();
  expect(await preview(page).evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(1);

  const file = await download(page);
  expect(file.name).toBe("decoded.png");
  expect(file.content.toString("base64")).toBe(PIXEL);
});

test("marks a wrong character and jumps to it", async ({ page }) => {
  await page.getByRole("tab", { name: "Decode" }).click();
  await input(page).fill("SGVsbG8*");
  await expect(page.getByText("“*” is not allowed in Base64.")).toBeVisible();
  await page.getByRole("button", { name: "Line 1, column 8" }).click();
  await expect(input(page)).toBeFocused();
});

test("handles a file of 10 MB", async ({ page }) => {
  await page.getByTestId("file-input").setInputFiles({
    name: "large.bin",
    mimeType: "application/octet-stream",
    buffer: Buffer.alloc(10 * 1024 * 1024, 1),
  });
  await expect(encoded(page)).toContainText("AQEBAQEB", { timeout: 15_000 });
  const file = await download(page);
  expect(file.content.length).toBe(Math.ceil((10 * 1024 * 1024) / 3) * 4);
});

test("fits a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const overflow = () =>
    page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
  await page.getByRole("button", { name: "Load sample" }).click();
  await expect(encoded(page)).toBeVisible();
  expect(await overflow()).toBe(0);

  await page.getByRole("tab", { name: "Decode" }).click();
  await page.getByRole("button", { name: "Load sample" }).click();
  await expect(preview(page)).toBeVisible();
  expect(await overflow()).toBe(0);
});
