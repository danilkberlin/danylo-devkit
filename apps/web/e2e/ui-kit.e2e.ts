import { expect, test } from "@playwright/test";

const COMPONENTS = [
  "Button",
  "Input",
  "Textarea",
  "Select",
  "Switch",
  "Tabs",
  "Badge",
  "Kbd",
  "Tooltip",
  "Dialog",
  "Dropdown menu",
  "Toast",
];

test.beforeEach(async ({ page }) => {
  await page.goto("/dev/ui");
});

test("shows every component and is hidden from search engines", async ({ page }) => {
  for (const name of COMPONENTS) {
    await expect(page.getByRole("heading", { level: 2, name, exact: true })).toBeVisible();
  }
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test("fits the viewport without horizontal scrolling", async ({ page }) => {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});

test("overlays open and close", async ({ page }) => {
  await page.getByRole("button", { name: "Open dialog" }).click();
  await expect(page.getByRole("dialog", { name: "Clear local data?" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();

  await page.getByRole("button", { name: "Open dropdown" }).click();
  await page.getByRole("menuitemcheckbox", { name: "Wrap lines" }).click();
  await expect(page.getByRole("menu")).toBeHidden();

  await page.getByRole("button", { name: "success toast" }).click();
  await expect(page.getByText("Message: success")).toBeVisible();
});
