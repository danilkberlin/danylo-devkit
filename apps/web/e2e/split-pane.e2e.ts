import { expect, test } from "@playwright/test";

const SPLITTER = "Resize Source and Result";

test.describe("desktop", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("panes sit side by side; dragging resizes them and survives a reload", async ({ page }) => {
    await page.goto("/dev/ui");
    const splitter = page.getByRole("separator", { name: SPLITTER });
    const first = page.getByText("First pane");
    await splitter.scrollIntoViewIfNeeded();
    const widthBefore = (await first.boundingBox())?.width ?? 0;
    const box = await splitter.boundingBox();
    if (!box) throw new Error("splitter is not visible");

    const y = box.y + box.height / 2;
    await page.mouse.move(box.x + box.width / 2, y);
    await page.mouse.down();
    await page.mouse.move(box.x - 200, y, { steps: 5 });
    await page.mouse.up();

    const widthAfter = (await first.boundingBox())?.width ?? 0;
    expect(widthBefore - widthAfter).toBeGreaterThan(150);

    await page.reload();
    await expect
      .poll(async () => Math.abs(((await first.boundingBox())?.width ?? 0) - widthAfter))
      .toBeLessThan(2);
  });
});

test("a pane shows when it has the focus", async ({ page }) => {
  await page.goto("/dev/ui");
  const pane = page.getByRole("tabpanel").filter({ hasText: "First pane" });
  const ring = () => pane.evaluate((element) => getComputedStyle(element).boxShadow);
  const before = await ring();
  await pane.focus();
  // Browsers show the focus only after a key was used.
  await page.keyboard.press("Shift");
  await expect(pane).toBeFocused();
  await expect.poll(ring).not.toBe(before);
});

test.describe("mobile", () => {
  test.use({ viewport: { width: 360, height: 800 } });

  test("panes become tabs without horizontal scrolling", async ({ page }) => {
    await page.goto("/dev/ui");
    await expect(page.getByRole("separator", { name: SPLITTER })).toBeHidden();
    await expect(page.getByText("First pane")).toBeVisible();
    await expect(page.getByText("Second pane")).toBeHidden();

    await page.getByRole("tab", { name: "Result" }).click();

    await expect(page.getByText("Second pane")).toBeVisible();
    await expect(page.getByText("First pane")).toBeHidden();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });
});
