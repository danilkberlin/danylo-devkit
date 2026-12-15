import { expect, type Page, test } from "@playwright/test";

const input = (page: Page) => page.getByRole("textbox", { name: "Cron expression" });
const field = (page: Page, name: string) => page.getByRole("tab", { name, exact: true });
const runs = (page: Page) => page.getByRole("list", { name: "Next runs" }).getByRole("listitem");

/** On small screens, the expression and the runs are behind tabs. */
async function showPane(page: Page, name: "Expression" | "Next runs"): Promise<void> {
  const tab = page.getByRole("tab", { name, exact: true });
  if (await tab.isVisible()) await tab.click();
}

async function choose(page: Page, list: string, option: string): Promise<void> {
  await page.getByRole("combobox", { name: list, exact: true }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}

test.use({ timezoneId: "Europe/Berlin" });

test.beforeEach(async ({ page }) => {
  await page.goto("/tools/cron-parser");
});

test("describes an expression and lists its next runs", async ({ page }) => {
  await expect(page).toHaveTitle("Cron Expression Parser · Danylo DevKit");
  await input(page).fill("0 9 * * 1-5");
  await expect(page.getByText("At 09:00, Monday to Friday", { exact: true })).toBeVisible();

  await showPane(page, "Next runs");
  await expect(page.getByText("In Europe/Berlin")).toBeVisible();
  await expect(runs(page)).toHaveCount(5);
  await expect(runs(page).first()).toContainText("09:00:00");
  await choose(page, "Number of runs", "Next 10 runs");
  await expect(runs(page)).toHaveCount(10);
});

test("keeps the text and the builder in sync", async ({ page }) => {
  await choose(page, "When it runs", "At chosen values");
  await page.getByRole("button", { name: "30", exact: true }).click();
  await expect(input(page)).toHaveValue("0,30 * * * *");

  await field(page, "Weekday").click();
  await choose(page, "When it runs", "In a range");
  await expect(input(page)).toHaveValue("0,30 * * * 1-5");
  await choose(page, "To", "Sun");
  await expect(input(page)).toHaveValue("0,30 * * * 1-7");

  await input(page).fill("0,30 * * * 2-4");
  await expect(page.getByRole("combobox", { name: "From" })).toHaveText("Tue");
  await expect(page.getByRole("combobox", { name: "To" })).toHaveText("Thu");
});

test("the cursor opens its field and highlights it", async ({ page }) => {
  await input(page).fill("0 9 1 * *");
  const active = page.locator('[data-field][data-active="true"]');
  await input(page).press("Home");
  await expect(field(page, "Minute")).toHaveAttribute("aria-selected", "true");
  await expect(active).toHaveText("0");
  for (let i = 0; i < 3; i++) await input(page).press("ArrowRight");
  await expect(field(page, "Hour")).toHaveAttribute("aria-selected", "true");
  await expect(active).toHaveText("9");
});

test("the highlights stay behind the text of a long expression", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await input(page).fill("0,5,10,15,20,25,30,35,40,45,50,55 0,2,4,6,8,10,12,14 * * 1-5");
  // The cursor is at the end already. WebKit scrolls only when it moves there.
  await input(page).press("Home");
  await input(page).press("End");
  const scrolled = () =>
    input(page).evaluate((element) => [
      element.scrollLeft,
      element.previousElementSibling?.scrollLeft ?? -1,
    ]);
  await expect.poll(async () => (await scrolled())[0]).toBeGreaterThan(0);
  await expect
    .poll(async () => {
      const [text = 0, marks = 0] = await scrolled();
      return Math.abs(text - marks);
    })
    .toBeLessThanOrEqual(2);
});

test("leads to a mistake and repairs it", async ({ page }) => {
  await input(page).fill("0 9 * 13 *");
  const status = page.getByRole("status").filter({ hasText: "13 is not a month." });
  await status.getByRole("button", { name: "Line 1, column 7" }).click();
  await expect(input(page)).toBeFocused();
  await expect(field(page, "Month")).toHaveAttribute("aria-selected", "true");

  await choose(page, "When it runs", "Every month");
  await expect(input(page)).toHaveValue("0 9 * * *");
});

test("builds Quartz expressions and remembers the dialect", async ({ page }) => {
  await choose(page, "Dialect", "Quartz");
  await choose(page, "Common schedules", "Every day at midnight");
  await field(page, "Weekday").click();
  await choose(page, "When it runs", "Last Monday, Tuesday, … of the month");
  await expect(input(page)).toHaveValue("0 0 0 ? * FRIL");
  await expect(page.getByText("At 00:00, on the last Friday of the month")).toBeVisible();

  await page.reload();
  await expect(page.getByRole("combobox", { name: "Dialect" })).toHaveText("Quartz");
  await expect(input(page)).toHaveValue("");
});

test("uses the chosen time zone", async ({ page }) => {
  await choose(page, "Time zone", "UTC");
  await input(page).fill("0 9 * * *");
  await showPane(page, "Next runs");
  await expect(page.getByText("In UTC")).toBeVisible();
  await expect(runs(page).first().locator("time")).toHaveAttribute("datetime", /T09:00:00Z$/);
});

test("fits a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const overflow = () =>
    page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
  expect(await overflow()).toBe(0);
  await choose(page, "Dialect", "Quartz");
  await choose(page, "When it runs", "At chosen values");
  expect(await overflow()).toBe(0);
  await page.getByRole("button", { name: "Load sample" }).click();
  await expect(runs(page)).toHaveCount(5);
  expect(await overflow()).toBe(0);
});
