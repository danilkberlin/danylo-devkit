import { expect, type Page, test } from "@playwright/test";

const editor = (page: Page) =>
  page.getByRole("textbox", { name: "Response headers to analyze", includeHidden: true });

// On Android, the editor loses a line break when the next key follows at once.
const TYPING = { delay: 20 };

async function enter(page: Page, text: string): Promise<void> {
  await editor(page).click();
  await page.keyboard.type(text, TYPING);
}

async function showInput(page: Page): Promise<void> {
  const tab = page.getByRole("tab", { name: "Response headers", exact: true });
  if (await tab.isVisible()) await tab.click();
  await expect(editor(page)).toBeVisible();
}

async function showResult(page: Page): Promise<void> {
  const tab = page.getByRole("tab", { name: "Analysis", exact: true });
  if (await tab.isVisible()) await tab.click();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/tools/headers-analyzer");
});

test("grades typed headers and points at their lines", async ({ page }) => {
  await expect(page).toHaveTitle("HTTP Headers Analyzer · Danylo DevKit");
  await showInput(page);
  await enter(
    page,
    "HTTP/1.1 200 OK\nContent-Type: text/html\nServer: Apache/2.4.1\nX-Powered-By: PHP/8.3",
  );
  await showResult(page);

  await expect(page.getByTestId("score")).toContainText(/Indicative score: [DF]/);
  await expect(page.getByText(/It is not a security audit/)).toBeVisible();
  const security = page.getByRole("region", { name: "Security" });
  await expect(security).toContainText("Content-Security-Policy is missing.");
  await expect(security).toContainText("Apache/2.4.1");

  await security.getByRole("button", { name: "line 3" }).first().click();
  await expect(editor(page)).toBeFocused();
});

test("explains the sample by category with links to MDN", async ({ page }) => {
  await page.getByRole("button", { name: "Load sample" }).click();

  await expect(page.getByTestId("score")).toBeVisible();
  await expect(page.getByRole("region", { name: "CORS" })).toContainText("https://app.example.com");
  await expect(page.getByRole("region", { name: "Caching" })).toContainText("10 minutes");
  const link = page.getByRole("link", { name: "More about Strict-Transport-Security" });
  await expect(link).toHaveAttribute("href", /^https:\/\/developer\.mozilla\.org\//);
});

test("reads curl -v output and warns about lines that are no header", async ({ page }) => {
  await showInput(page);
  await enter(page, "* Connected\n> GET / HTTP/1.1\n< HTTP/1.1 301 Moved\n< Location: /new\n");
  await showResult(page);
  await expect(page.getByRole("region", { name: "1 header" })).toContainText("Location");

  await page.getByRole("button", { name: "Reset" }).click();
  await showInput(page);
  await enter(page, "Location: /new\nnot a header");
  await expect(page.getByRole("status")).toContainText("is not a header");
});
