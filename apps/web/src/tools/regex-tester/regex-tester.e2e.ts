import { expect, type Page, test } from "@playwright/test";

const pattern = (page: Page) => page.getByRole("textbox", { name: "Regular expression" });
const text = (page: Page) => page.getByRole("textbox", { name: "Text to test the pattern on" });

/** On small screens, the input and the result are behind tabs. */
async function showPane(page: Page, name: string): Promise<void> {
  const tab = page.getByRole("tab", { name, exact: true });
  if (await tab.isVisible()) await tab.click();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/tools/regex-tester");
});

test("finds matches and groups, and replaces them", async ({ page }) => {
  await expect(page).toHaveTitle("Regex Tester · Danylo DevKit");
  await page.getByRole("button", { name: "Load sample" }).click();
  await showPane(page, "Matches");
  await expect(page.getByTestId("match-count")).toHaveText("3 matches");
  await expect(page.getByRole("columnheader", { name: "1: year" })).toBeVisible();

  await page.getByRole("tab", { name: "Replace" }).click();
  await showPane(page, "Output");
  await expect(page.getByRole("textbox", { name: "Text after the replacement" })).toContainText(
    "Release 1.0 shipped on 14.03.2026",
  );
});

test("colors the matches in the text", async ({ page }) => {
  await text(page).fill("one two three");
  await pattern(page).fill("t\\w+");
  await expect(text(page).locator(".bg-info\\/20")).toHaveText(["two"]);
  await expect(text(page).locator(".bg-warning\\/25")).toHaveText(["three"]);
});

test("explains the pattern and jumps to a part", async ({ page }) => {
  await pattern(page).fill("(?<=\\$)\\d+");
  const explanation = page.getByTestId("explanation");
  await expect(explanation).toContainText("Checks that the position is preceded by");
  await page.getByRole("button", { name: "Show “\\d” in the pattern" }).click();
  await expect(pattern(page)).toBeFocused();
});

test("stops a pattern that takes too long", async ({ page, browserName }) => {
  // Safari stops such patterns itself and says that there is no match.
  test.skip(browserName === "webkit", "WebKit has its own limit");
  await text(page).fill(`${"a".repeat(40)}!`);
  await pattern(page).fill("(a+)+$");
  await expect(page.getByText("the pattern needs too many steps for this text")).toBeVisible({
    timeout: 10_000,
  });
  // The tool still works after the worker was stopped.
  await pattern(page).fill("a+");
  await showPane(page, "Matches");
  await expect(page.getByTestId("match-count")).toHaveText("1 match");
});

test("remembers the flags", async ({ page }) => {
  await page.getByRole("button", { name: /^i:/ }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: /^i:/ })).toHaveAttribute("aria-pressed", "true");
});

test("fits a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.getByRole("button", { name: "Load sample" }).click();
  await showPane(page, "Matches");
  await expect(page.getByTestId("match-count")).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});
