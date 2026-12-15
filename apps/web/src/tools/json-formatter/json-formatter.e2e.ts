import { expect, type Page, test } from "@playwright/test";

const PATH = "/tools/json-formatter";
const input = (page: Page) => page.getByRole("textbox", { name: "JSON input" });
const output = (page: Page) => page.getByRole("textbox", { name: "JSON output" });

/** `fill` returns before the editor has told the app about the text; Reset shows when it has. */
async function enter(page: Page, text: string): Promise<void> {
  await input(page).fill(text);
  await expect(page.getByRole("button", { name: "Reset" })).toBeEnabled();
}

test.beforeEach(async ({ page }) => {
  await page.goto(PATH);
});

test("formats typed JSON with the keyboard", async ({ page }) => {
  await expect(page).toHaveTitle("JSON Formatter · Danylo DevKit");
  await enter(page, '{"b":1,"a":[true]}');
  await page.keyboard.press("ControlOrMeta+Enter");

  // On small screens this also shows that the output tab opens by itself.
  await expect(output(page)).toBeVisible();
  await expect(output(page).locator(".cm-line")).toHaveText([
    "{",
    '  "b": 1,',
    '  "a": [',
    "    true",
    "  ]",
    "}",
  ]);

  await page.getByRole("button", { name: "Minify" }).click();
  await expect(output(page)).toHaveText('{"b":1,"a":[true]}');
});

test("explains an error, marks it and jumps to it", async ({ page }) => {
  await enter(page, '{\n  "a": 1,\n}');
  await page.getByRole("button", { name: "Format", exact: true }).click();

  await expect(page.getByText("Trailing comma after the last item.")).toBeVisible();
  await expect(input(page).locator(".cm-lintRange-error")).toHaveText(",");

  const tab = page.getByRole("tab", { name: "Output" });
  if (await tab.isVisible()) await tab.click();
  await page.getByRole("button", { name: "Line 2, column 9" }).click();
  await expect(input(page)).toBeFocused();
  await page.keyboard.press("Delete");
  await page.getByRole("button", { name: "Format", exact: true }).click();
  await expect(output(page)).toContainText('"a": 1');
});

test("remembers the settings but not the JSON", async ({ page }) => {
  await enter(page, '{"b":1,"a":2}');
  await page.getByRole("switch", { name: "Sort keys" }).click();
  await page.getByRole("combobox", { name: "Indentation" }).click();
  await page.getByRole("option", { name: "Tabs" }).click();

  await page.reload();

  await expect(page.getByRole("switch", { name: "Sort keys" })).toBeChecked();
  await expect(page.getByRole("combobox", { name: "Indentation" })).toHaveText("Tabs");
  await expect(input(page)).toHaveText("Paste, type or drop JSON…");
});

test("remembers the JSON only on request, until local data is cleared", async ({ page }) => {
  const remember = page.getByRole("switch", { name: "Remember input" });
  await expect(remember).not.toBeChecked();
  await remember.click();
  await enter(page, '{"b":1}');
  await page.reload();
  await expect(input(page)).toHaveText('{"b":1}');
  await expect(remember).toBeChecked();

  await page.getByRole("button", { name: "Clear local data" }).click();
  await expect(page.getByText("Local data cleared")).toBeVisible();
  await expect(remember).not.toBeChecked();
  const keys = await page.evaluate(() => Object.keys(localStorage));
  expect(keys.filter((key) => key.startsWith("dk:"))).toEqual([]);

  await page.reload();
  await expect(input(page)).toHaveText("Paste, type or drop JSON…");
});

test("opens a file and downloads the result", async ({ page }) => {
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Open file" }).click();
  await (
    await chooser
  ).setFiles({ name: "a.json", mimeType: "application/json", buffer: Buffer.from("[1, 2]") });
  await expect(input(page)).toHaveText("[1, 2]");
  await page.getByRole("button", { name: "Minify" }).click();

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download" }).click();

  expect((await download).suggestedFilename()).toBe("minified.json");
  await expect(page.getByText("Saved as minified.json")).toBeVisible();
});

test("shows the output as a tree", async ({ page }) => {
  await enter(page, '{"user":{"first-name":"Ann","tags":["a","b"]},"ok":true}');
  await page.getByRole("button", { name: "Format", exact: true }).click();
  await page.getByRole("tab", { name: "Tree" }).click();
  const tree = page.getByRole("tree", { name: "JSON output as a tree" });
  const selected = tree.getByRole("treeitem", { selected: true });
  await expect(tree.getByRole("treeitem")).toHaveCount(7);

  await tree.focus();
  await page.keyboard.press("ArrowDown");
  await expect(selected).toContainText("user:");
  await page.keyboard.press("Enter");
  await expect(tree.getByRole("treeitem")).toHaveCount(3);

  // Searching opens what the match is in.
  await page.getByRole("searchbox", { name: "Search keys and values" }).fill("ANN");
  await expect(page.getByText("1 match")).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(selected).toContainText("first-name:");
  await expect(page.getByText("$.user['first-name']")).toBeVisible();

  // The view is a setting.
  await page.reload();
  await expect(page.getByRole("tab", { name: "Tree", includeHidden: true })).toHaveAttribute(
    "aria-selected",
    "true",
  );
});

test("formats a large file in the worker", async ({ page }) => {
  // Over a million characters, with an error at the end for the second run.
  const items = Array.from({ length: 60_000 }, () => '{"id":1,"tag":"a"}').join(",");
  const open = (text: string) =>
    page.getByTestId("file-input").setInputFiles({
      name: "large.json",
      mimeType: "application/json",
      buffer: Buffer.from(text),
    });

  await open(`[${items}]`);
  await expect(input(page)).toContainText('"id":1');
  await page.getByRole("button", { name: "Format", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Done in");
  await expect(output(page).locator(".cm-line").nth(2)).toHaveText('    "id": 1,');

  await page.getByRole("button", { name: "Reset" }).click();
  await open(`[\n${items},\n]`);
  await expect(page.getByRole("button", { name: "Reset" })).toBeEnabled();
  await page.getByRole("button", { name: "Minify" }).click();
  await expect(page.getByText("Trailing comma after the last item.")).toBeVisible();
});

test("copies the result", async ({ page, context, browserName }) => {
  // Chromium without a window asks for permission; the others have none to grant.
  if (browserName === "chromium") await context.grantPermissions(["clipboard-write"]);
  await enter(page, '{ "a": [1, 2] }');
  await page.getByRole("button", { name: "Minify" }).click();
  await page.getByRole("button", { name: "Copy" }).click();
  await expect(page.getByText("Copied to clipboard")).toBeVisible();

  // Pasting works in every browser; reading the clipboard from a script doesn't.
  await page.getByRole("button", { name: "Reset" }).click();
  await input(page).click();
  await page.keyboard.press("ControlOrMeta+v");
  await expect(input(page)).toHaveText('{"a":[1,2]}');
});

test("explains why a dropped file is rejected", async ({ page }) => {
  await expect(input(page)).toBeVisible();
  const transfer = await page.evaluateHandle(() => {
    const data = new DataTransfer();
    data.items.add(new File(["x"], "photo.png", { type: "image/png" }));
    return data;
  });

  await input(page).dispatchEvent("drop", { dataTransfer: transfer });

  await expect(page.getByText("“photo.png” is not a supported file.")).toBeVisible();
});

test("lists shortcuts", async ({ page }) => {
  await expect(input(page)).toBeVisible();
  await page.keyboard.press("?");

  await expect(page.getByRole("dialog", { name: "Keyboard shortcuts" })).toContainText("Format");
});

test("fits a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.getByRole("button", { name: "Load sample" }).click();
  await page.getByRole("button", { name: "Format", exact: true }).click();
  await expect(output(page)).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});
