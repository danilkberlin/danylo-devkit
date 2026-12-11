import { expect, type Page, test } from "@playwright/test";

const input = (page: Page) => page.getByRole("textbox", { name: "Text to count" });

/** On small screens the result is behind a tab. */
async function showResult(page: Page): Promise<void> {
  const tab = page.getByRole("tab", { name: "Result" });
  if (await tab.isVisible()) await tab.click();
}

test("counts text", async ({ page }) => {
  await page.goto("/tools/example");
  await expect(page).toHaveTitle("Example Tool · Danylo DevKit");

  await page.getByRole("button", { name: "Load sample" }).click();
  await expect(input(page)).toHaveValue(/Hello DevKit/);
  await page.keyboard.press("ControlOrMeta+Enter");

  await showResult(page);
  await expect(page.getByText("Characters", { exact: true })).toBeVisible();
  await expect(page.getByRole("definition").first()).toHaveText("24");
});

test("uploads a file, counts it and downloads the result", async ({ page }) => {
  await page.goto("/tools/example");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Upload" }).click();
  await (
    await chooser
  ).setFiles({ name: "a.txt", mimeType: "text/plain", buffer: Buffer.from("one two") });
  await expect(input(page)).toHaveValue("one two");
  await page.getByRole("button", { name: "Count", exact: true }).click();

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download" }).click();

  expect((await download).suggestedFilename()).toBe("counts.txt");
  await expect(page.getByText("Saved as counts.txt")).toBeVisible();
});

test("explains why a dropped file is rejected", async ({ page }) => {
  await page.goto("/tools/example");
  await expect(input(page)).toBeVisible();
  const transfer = await page.evaluateHandle(() => {
    const data = new DataTransfer();
    data.items.add(new File(["x"], "photo.png", { type: "image/png" }));
    return data;
  });

  await input(page).dispatchEvent("drop", { dataTransfer: transfer });

  await expect(page.getByText("“photo.png” is not a text file.")).toBeVisible();
  await expect(input(page)).toHaveValue("");
});

test("lists shortcuts", async ({ page }) => {
  await page.goto("/tools/example");
  await expect(input(page)).toBeVisible();
  await page.keyboard.press("?");

  await expect(page.getByRole("dialog", { name: "Keyboard shortcuts" })).toContainText("Count");
});

test("shows a skeleton until the tool's code has loaded", async ({ page }) => {
  await page.route("**/_next/static/**/*.js", (route) => route.abort());
  await page.goto("/tools/example");

  await expect(page.getByRole("heading", { level: 1, name: "Example Tool" })).toBeVisible();
  await expect(page.getByText("Loading tool…")).toBeAttached();
});

test("the tool's code loads only on its own page", async ({ page }) => {
  // A string from the tool's UI, so it is in the tool's chunk only.
  const marker = "Text to count";

  expect((await loadedScripts(page, "/")).some((code) => code.includes(marker))).toBe(false);
  expect((await loadedScripts(page, "/tools/example")).some((code) => code.includes(marker))).toBe(
    true,
  );
});

test("unknown tools are 404", async ({ page }) => {
  expect((await page.goto("/tools/no-such-tool"))?.status()).toBe(404);
});

/** Source of every script the page requests. */
async function loadedScripts(page: Page, path: string): Promise<string[]> {
  await page.goto(path, { waitUntil: "networkidle" });
  const urls = await page.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .map((entry) => entry.name)
      .filter((name) => new URL(name).pathname.endsWith(".js")),
  );
  expect(urls.length).toBeGreaterThan(0);
  return Promise.all(urls.map(async (url) => (await page.request.get(url)).text()));
}
