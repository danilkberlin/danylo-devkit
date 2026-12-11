import { expect, test } from "@playwright/test";

test("typing stays above 30 fps in a 5 MB document", async ({ page }) => {
  const editor = page.getByRole("textbox", { name: "Demo editor" });
  await page.goto("/dev/editor");
  await page.getByRole("button", { name: "Load 5 MB" }).click();
  await expect(page.locator("output")).toHaveText(/^5\d{6}$/);
  await page.getByRole("button", { name: "Go to line 3" }).click();
  // Let the first syntax pass over the new document finish.
  await page.waitForTimeout(1000);

  // Time from each edit to the next rendered frame, on the page itself.
  const times = await page.evaluate(async () => {
    const result: number[] = [];
    for (let i = 0; i < 40; i++) {
      const start = performance.now();
      document.execCommand("insertText", false, "x");
      await new Promise((resolve) => requestAnimationFrame(resolve));
      result.push(performance.now() - start);
    }
    return result.sort((a, b) => a - b);
  });

  await expect(editor).toContainText("xxxxx");
  const median = times[Math.floor(times.length / 2)] ?? Infinity;
  test.info().annotations.push({ type: "median frame", description: `${median.toFixed(1)} ms` });
  expect(median).toBeLessThan(1000 / 30);
});
