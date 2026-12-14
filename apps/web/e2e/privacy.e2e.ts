import { expect, test } from "@playwright/test";

import { tools } from "@/registry/tools";

import { containsMarker, MARKER, watchNetwork } from "./privacy/network";
import { useWholeTool } from "./privacy/use-tool";

// What a tool sends doesn't depend on the browser, and this takes a while.
test.skip(({ browserName, isMobile }) => browserName !== "chromium" || isMobile);

for (const tool of tools.filter(({ runsOn }) => runsOn === "client")) {
  test(`${tool.name} keeps the input in the browser`, async ({ page }) => {
    // Every list is tried again behind every tab, which adds up for tools with many of both.
    test.setTimeout(180_000);
    const findProblems = watchNetwork(page);
    await page.goto(`/tools/${tool.slug}`);
    await useWholeTool(page, page.getByRole("region", { name: tool.name, exact: true }));
    // Requests that were about to start.
    await page.waitForLoadState("networkidle");

    expect(await findProblems()).toEqual([]);
  });
}

test.describe("the guard itself", () => {
  const base64 = (text: string) => Buffer.from(text).toString("base64");

  for (const text of [
    MARKER,
    MARKER.toUpperCase(),
    encodeURIComponent(`{"a":"${MARKER}"}`),
    encodeURIComponent(base64(`??${MARKER}??`)),
    ...["", "a", "ab"].map((before) => base64(`${before}${MARKER}!`)),
    Buffer.from(MARKER).toString("hex"),
  ]) {
    test(`recognizes the marker in ${text}`, () => {
      expect(containsMarker(text)).toBe(true);
    });
  }

  test("ignores other text", () => {
    expect(containsMarker("https://example.com/?q=marker%20100%")).toBe(false);
  });

  test("notices what a page sends", async ({ page }) => {
    const findProblems = watchNetwork(page);
    await page.goto("/about");
    await page.evaluate(async (marker) => {
      await fetch(`/about?q=${btoa(marker)}`);
      await fetch("/about", { headers: { "X-Input": marker } });
      navigator.sendBeacon("/about", marker);
      const code = `fetch("${location.origin}/about?worker=${marker}").then(() => postMessage(0))`;
      const worker = new Worker(URL.createObjectURL(new Blob([code])));
      await new Promise((resolve) => (worker.onmessage = resolve));
    }, MARKER);

    const problems = await findProblems();
    expect(problems.filter((problem) => problem.startsWith("sends the input"))).toHaveLength(4);
    expect(problems.filter((problem) => problem.startsWith("sends data"))).toHaveLength(1);
  });
});
