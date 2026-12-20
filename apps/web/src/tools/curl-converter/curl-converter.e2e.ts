import { expect, type Page, test } from "@playwright/test";

const command = (page: Page) => page.getByRole("textbox", { name: "curl command to convert" });
const code = (page: Page) => page.getByRole("textbox", { name: "Generated code" });

/** On small screens, the input and the result are behind tabs. */
async function showPane(page: Page, name: string): Promise<void> {
  const tab = page.getByRole("tab", { name, exact: true });
  if (await tab.isVisible()) await tab.click();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/tools/curl-converter");
});

test("converts a command into each language", async ({ page }) => {
  await expect(page).toHaveTitle("cURL Converter · Danylo DevKit");
  await command(page).fill(
    `curl 'https://api.example.com/items' -H 'accept: application/json' -d 'q=tea'`,
  );
  await showPane(page, "Code");
  await expect(code(page)).toContainText(`await fetch("https://api.example.com/items"`);

  const expected = {
    "Python requests": "requests.post(",
    "PHP Guzzle": "$client->request('POST'",
    Go: "http.NewRequest(",
    Java: "HttpRequest.newBuilder()",
  };
  for (const [tab, text] of Object.entries(expected)) {
    await page.getByRole("tab", { name: tab, exact: true }).click();
    await expect(code(page)).toContainText(text);
  }
});

test("shows notes next to the code and jumps to the option", async ({ page }) => {
  await command(page).fill("curl -o out.html https://example.com");
  await showPane(page, "Code");
  const notes = page.getByRole("region", { name: "1 note about the conversion" });
  await expect(notes).toContainText("“-o” is not converted.");
  await notes.getByRole("button", { name: "Line 1, column 6" }).click();
  await expect(command(page)).toBeFocused();
});

test("reads Chrome's cmd form", async ({ page }) => {
  await command(page).fill('curl ^"https://example.com/a?x=1^&y=2^" -H ^"accept: */*^"');
  await showPane(page, "Code");
  await expect(code(page)).toContainText(`"https://example.com/a?x=1&y=2"`);
});

test("explains a command that isn't curl", async ({ page }) => {
  await command(page).fill("wget https://example.com");
  await expect(page.getByText("The command starts with “wget”, not with curl.")).toBeVisible();
});

test("remembers the language", async ({ page }) => {
  await page.getByRole("button", { name: "Load sample" }).click();
  await showPane(page, "Code");
  await page.getByRole("tab", { name: "Go", exact: true }).click();
  await page.reload();
  await expect(command(page)).toBeAttached();
  await showPane(page, "Code");
  await expect(page.getByRole("tab", { name: "Go", exact: true })).toHaveAttribute(
    "aria-selected",
    "true",
  );
});

test("fits a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.getByRole("button", { name: "Load sample" }).click();
  await expect(code(page)).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});
