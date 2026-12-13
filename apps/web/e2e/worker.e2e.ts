import { expect, type Page, test } from "@playwright/test";

const button = (page: Page, name: string) => page.getByRole("button", { name });

test.beforeEach(async ({ page }) => {
  await page.goto("/dev/worker");
});

test("runs a task while the page stays responsive", async ({ page }) => {
  await button(page, "Run for 0.5 s").click();
  await button(page, "Clicks: 0").click();

  await expect(button(page, "Clicks: 1")).toBeVisible();
  await expect(button(page, "Cancel")).toBeEnabled();
  await expect(page.getByRole("status")).toContainText("Done in");
  await expect(button(page, "Cancel")).toBeDisabled();
});

test("cancels a busy task and runs the next one", async ({ page }) => {
  await button(page, "Run for 60 s").click();
  await expect
    .poll(() => page.getByRole("progressbar").evaluate((bar: HTMLProgressElement) => bar.value))
    .toBeGreaterThan(0);
  await button(page, "Cancel").click();
  await expect(page.getByRole("status")).toContainText("Cancelled.");

  await button(page, "Run for 0.5 s").click();
  await expect(page.getByRole("status")).toContainText("Done in");
});

test("stops a task after its timeout", async ({ page }) => {
  await button(page, "Run with a 0.5 s timeout").click();

  await expect(page.getByRole("status")).toContainText("Stopped after 0.5 seconds.");
});
