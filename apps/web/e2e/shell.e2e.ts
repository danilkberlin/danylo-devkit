import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  // A laptop screen at 400% zoom.
  { width: 320, height: 256 },
  { width: 360, height: 800 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
];

for (const viewport of VIEWPORTS) {
  test(`header fits and stays visible at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    // A long page, so there is something to scroll.
    await page.goto("/dev/ui");

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);

    const isDesktop = viewport.width >= 768;
    await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible({
      visible: isDesktop,
    });
    await expect(page.getByRole("button", { name: "Open menu" })).toBeVisible({
      visible: !isDesktop,
    });

    await page.evaluate(() => {
      window.scrollTo(0, document.documentElement.scrollHeight);
    });
    await expect(page.getByRole("banner")).toBeInViewport();
    expect((await page.getByRole("banner").boundingBox())?.y).toBe(0);
  });
}

test.describe("mobile drawer", () => {
  test.use({ viewport: { width: 360, height: 800 } });

  test("closes after navigating", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Open menu" }).click();
    const drawer = page.getByRole("dialog", { name: "Menu" });
    await expect(drawer).toBeVisible();

    await drawer.getByRole("link", { name: "Docs" }).click();

    await expect(page).toHaveURL(/\/docs$/);
    await expect(page.getByRole("dialog")).toBeHidden();
  });
});
