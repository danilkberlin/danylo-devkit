import { expect, type Page, test } from "@playwright/test";

const ITEM = '{"id":1234567890,"name":"Item name","price":49.90,"active":true,"tags":["a","b"]}';

async function open(page: Page, megabytes: number): Promise<void> {
  const count = Math.floor((megabytes * 1024 * 1024 - 1) / (ITEM.length + 1));
  const json = `[${Array.from({ length: count }, () => ITEM).join(",")}]`;
  await page.goto("/tools/json-formatter");
  await page.getByTestId("file-input").setInputFiles({
    name: "large.json",
    mimeType: "application/json",
    buffer: Buffer.from(json),
  });
  await expect(page.getByRole("button", { name: "Reset" })).toBeEnabled({ timeout: 30_000 });
}

test("the page stays responsive while it formats 20 MB", async ({ page }) => {
  await open(page, 20);
  // The longest time without a new frame, while the worker is busy and when the result arrives.
  await page.evaluate(() => {
    const gaps = { working: 0, done: 0 };
    Object.assign(window, { gaps });
    let previous = performance.now();
    const measure = (now: number) => {
      const phase = document.querySelector("progress") ? "working" : "done";
      gaps[phase] = Math.max(gaps[phase], now - previous);
      previous = now;
      requestAnimationFrame(measure);
    };
    requestAnimationFrame(measure);
  });

  await page.getByRole("button", { name: "Format", exact: true }).click();
  await expect(page.getByRole("button", { name: "Cancel" })).toBeVisible();
  await expect(page.getByRole("status")).toContainText("Done in", { timeout: 60_000 });

  const gaps = await page.evaluate(
    () => (window as unknown as { gaps: { working: number; done: number } }).gaps,
  );
  const description = `${gaps.working.toFixed(0)} ms working, ${gaps.done.toFixed(0)} ms done`;
  test.info().annotations.push({ type: "longest frame", description });
  expect(gaps.working).toBeLessThan(200);
  // The editor takes a moment to show 40 MB of output.
  expect(gaps.done).toBeLessThan(2000);
});

test("cancel stops the work on a large file", async ({ page }) => {
  await open(page, 45);
  await page.getByRole("button", { name: "Format", exact: true }).click();
  await page.getByRole("button", { name: "Cancel" }).click();

  await expect(page.getByRole("status")).toContainText("Cancelled.");
  await expect(page.getByRole("button", { name: "Copy" })).toBeDisabled();
  // The next run works: a new worker took over.
  await page.getByRole("button", { name: "Minify" }).click();
  await expect(page.getByRole("status")).toContainText("Done in", { timeout: 60_000 });
});

test("the tree scrolls smoothly with 100,000 nodes", async ({ page }) => {
  const items = Array.from({ length: 25_000 }, (_, id) => ({ id, name: "Item", active: true }));
  await page.goto("/tools/json-formatter");
  await page.getByTestId("file-input").setInputFiles({
    name: "nodes.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(items)),
  });
  await page.getByRole("button", { name: "Format", exact: true }).click();
  await page.getByRole("tab", { name: "Tree" }).click();
  const tree = page.getByRole("tree");
  await expect(tree.getByRole("treeitem").first()).toContainText("25,000 items");

  // Half a screen per frame, then a jump to the end.
  const times = await tree.evaluate(async (element) => {
    const frame = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));
    const result: number[] = [];
    let previous = await frame();
    for (let i = 0; i < 120; i++) {
      element.scrollTop += 250;
      const now = await frame();
      result.push(now - previous);
      previous = now;
    }
    element.scrollTop = element.scrollHeight;
    return result.sort((a, b) => a - b);
  });

  await expect(tree.getByRole("treeitem").filter({ hasText: "24999:" })).toBeVisible();
  const p95 = times[Math.floor(times.length * 0.95)] ?? Infinity;
  test.info().annotations.push({ type: "95% of frames", description: `${p95.toFixed(1)} ms` });
  expect(p95).toBeLessThan(1000 / 30);
});
