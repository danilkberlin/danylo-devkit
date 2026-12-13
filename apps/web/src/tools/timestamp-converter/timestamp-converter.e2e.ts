import { expect, type Page, test } from "@playwright/test";

const input = (page: Page) => page.getByRole("textbox", { name: "Unix time or date" });
const picker = (page: Page) => page.getByLabel("Or choose a date and time");

/** On small screens, the input and the result are behind tabs. */
async function showPane(page: Page, name: "Time" | "Result"): Promise<void> {
  const tab = page.getByRole("tab", { name, exact: true });
  if (await tab.isVisible()) await tab.click();
}

test.use({ timezoneId: "Europe/Berlin" });

test.beforeEach(async ({ page }) => {
  await page.goto("/tools/timestamp-converter");
});

test("converts a Unix time, and recognizes its unit", async ({ page }) => {
  await expect(page).toHaveTitle("Timestamp Converter · Danylo DevKit");
  await input(page).fill("1700000000123");
  await showPane(page, "Result");
  await expect(page.getByText("Unix time in milliseconds")).toBeVisible();
  await expect(page.getByText("2023-11-14T23:13:20.123+01:00")).toBeVisible();
  await expect(page.getByText("2023-11-14T22:13:20.123Z")).toBeVisible();
});

test("turns a picked date into a timestamp", async ({ page }) => {
  await picker(page).fill("2026-07-01T12:00:05");
  await expect(input(page)).toHaveValue("2026-07-01T12:00:05");
  await showPane(page, "Result");
  await expect(page.getByText("1782900005", { exact: true })).toBeVisible();
});

test("the date picker takes a date typed with the keyboard", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "Every browser has its own order and keys");
  await picker(page).focus();
  // Month, day, year, then hour, minute, second and half of the day.
  await page.keyboard.type("07012026");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.type("120005PM");
  await expect(input(page)).toHaveValue("2026-07-01T12:00:05");
  await page.keyboard.press("Shift+Tab");
});

test("warns when the clocks skip a time", async ({ page }) => {
  await input(page).fill("2026-03-29T02:30");
  await expect(page.getByText(/This time doesn't exist in Europe\/Berlin/)).toBeVisible();
});

test("shows the running clock and uses it", async ({ page }) => {
  const clock = page.getByTestId("current-time");
  const first = Number(await clock.textContent());
  await expect.poll(async () => Number(await clock.textContent())).toBeGreaterThan(first);
  await page.getByRole("button", { name: "Use current time" }).click();
  await expect(input(page)).toHaveValue(/^\d{10}$/);
});

test("remembers the time zone", async ({ page }) => {
  await page.getByRole("combobox", { name: "Time zone" }).click();
  await page.getByRole("option", { name: "UTC", exact: true }).click();
  await page.reload();
  await expect(page.getByRole("combobox", { name: "Time zone" })).toHaveText("UTC");
});

test("fits a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const overflow = () =>
    page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
  expect(await overflow()).toBe(0);
  await page.getByRole("button", { name: "Load sample" }).click();
  await expect(page.getByText("Unix time in milliseconds")).toBeVisible();
  expect(await overflow()).toBe(0);
});
