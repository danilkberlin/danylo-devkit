import { expect, type Page, test } from "@playwright/test";

const pattern = (page: Page) => page.getByRole("textbox", { name: "Regular expression" });
const text = (page: Page) => page.getByRole("textbox", { name: "Text to test the pattern on" });

test("updates the matches in less than 100 ms for 100 KB", async ({ page }) => {
  const line = "user-1234 logged in at 2026-12-20 from 10.0.0.1\n";
  // Typing 100 KB would take long: paste it, as a user would.
  await page.goto("/tools/regex-tester");
  await text(page).click();
  await page.evaluate(
    (value) => {
      const data = new DataTransfer();
      data.setData("text/plain", value);
      document.activeElement?.dispatchEvent(
        new ClipboardEvent("paste", { clipboardData: data, bubbles: true }),
      );
    },
    line.repeat(Math.ceil(100_000 / line.length)),
  );
  await pattern(page).fill("\\d+");
  await expect(page.getByTestId("match-count")).toContainText("matches");

  // From the input event of the pattern to the new count, measured in the page.
  const measured = await page.evaluateHandle(() => ({
    done: new Promise<number>((resolve) => {
      const input = document.querySelector("#regex-pattern");
      const count = document.querySelector("[data-testid=match-count]");
      if (!input || !count) throw new Error("The tool is not there");
      let start = 0;
      input.addEventListener(
        "input",
        () => {
          start = performance.now();
        },
        { capture: true, once: true },
      );
      const observer = new MutationObserver(() => {
        observer.disconnect();
        resolve(performance.now() - start);
      });
      observer.observe(count, { childList: true, characterData: true, subtree: true });
    }),
  }));
  await pattern(page).fill("\\d{4}");
  const ms = await measured.evaluate(({ done }) => done);
  test.info().annotations.push({ type: "update", description: `${ms.toFixed(1)} ms` });
  expect(ms).toBeLessThan(100);
});
