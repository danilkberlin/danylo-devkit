import { expect, type Page, test } from "@playwright/test";

const PATH = "/tools/json-diff";
type Name = "Original" | "Changed";

// On small screens, one of the two documents is in a hidden tab.
const editor = (page: Page, name: Name) =>
  page.getByRole("textbox", { name: `${name} JSON`, includeHidden: true });
const changes = (page: Page) => page.getByRole("listbox", { name: "Changes" }).getByRole("option");
const compare = (page: Page) => page.getByRole("button", { name: "Compare", exact: true }).click();

async function showDocument(page: Page, name: Name): Promise<void> {
  const tab = page.getByRole("tab", { name, exact: true });
  if (await tab.isVisible()) await tab.click();
  await expect(editor(page, name)).toBeVisible();
}

/** Opens a file on one side, which also brings its tab to the front. */
async function open(page: Page, name: Name, text: string): Promise<void> {
  await page
    .getByTestId("file-input")
    .nth(name === "Original" ? 0 : 1)
    .setInputFiles({ name: "a.json", mimeType: "application/json", buffer: Buffer.from(text) });
  await expect(editor(page, name)).not.toContainText("Paste, type or drop JSON…");
}

test.beforeEach(async ({ page }) => {
  await page.goto(PATH);
});

test("compares typed JSON with the keyboard", async ({ page }) => {
  await expect(page).toHaveTitle("JSON Diff · Danylo DevKit");
  await showDocument(page, "Original");
  await editor(page, "Original").fill('{"a":1,"b":2}');
  await showDocument(page, "Changed");
  await editor(page, "Changed").fill('{ "b": "2", "c": 3 }');
  // `fill` returns before the editor has told the app about the text, so the first try can be early.
  await expect(async () => {
    await page.keyboard.press("ControlOrMeta+Enter");
    await expect(changes(page)).toHaveCount(3, { timeout: 500 });
  }).toPass();

  await expect(changes(page)).toHaveText([/^Removed\$\.a/, /^Type changed\$\.b/, /^Added\$\.c/]);
  const counts = page.getByRole("list", { name: "Number of changes" }).getByRole("listitem");
  await expect(counts).toHaveText(["1 added", "1 removed", "0 changed", "1 type changed"]);
});

test("goes through the changes and scrolls to them", async ({ page }) => {
  const lines = (last: number) =>
    JSON.stringify([0, ...Array.from({ length: 300 }, () => "same"), last], null, 2);
  await open(page, "Original", lines(1));
  await open(page, "Changed", lines(2).replace("0,", "5,"));
  await compare(page);
  await expect(changes(page)).toHaveCount(2);

  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText("1 of 2")).toBeVisible();
  const revealed = editor(page, "Changed").locator(".cm-revealed");
  await expect(revealed).toHaveText("5");
  await expect(revealed).toBeInViewport();

  await page.getByRole("listbox", { name: "Changes" }).press("ArrowDown");
  await expect(page.getByText("2 of 2")).toBeVisible();
  await expect(revealed).toHaveText("2");
  await expect(revealed).toBeInViewport();
  await expect(page.getByRole("button", { name: "Next" })).toBeDisabled();

  await showDocument(page, "Original");
  await expect(editor(page, "Original").locator(".cm-revealed")).toHaveText("1");
});

test("compares again when the options change", async ({ page }) => {
  await page.getByRole("button", { name: "Load sample" }).click();
  await compare(page);
  await expect(changes(page).filter({ hasText: "$.updatedAt" })).toHaveCount(1);
  // A pattern, because text would also match "Removed".
  await expect(changes(page).filter({ hasText: /Moved/ })).toHaveCount(0);

  await page.getByRole("combobox", { name: "Arrays" }).click();
  await page.getByRole("option", { name: "By key" }).click();
  await expect(changes(page).filter({ hasText: /Moved/ })).toHaveCount(1);

  await page.getByRole("textbox", { name: "Ignore" }).fill("updatedAt");
  await page.getByRole("textbox", { name: "Ignore" }).blur();
  await expect(changes(page).filter({ hasText: "$.updatedAt" })).toHaveCount(0);

  await page.getByRole("switch", { name: "Ignore array order" }).click();
  await expect(changes(page).filter({ hasText: /Moved/ })).toHaveCount(0);
});

test("says that documents with another format are equal", async ({ page }) => {
  await open(page, "Original", '{"a":1.0,"b":[true]}');
  await open(page, "Changed", '{\n  "b": [true],\n  "a": 1\n}');
  await compare(page);

  await expect(
    page.getByText("No differences. The documents have the same content."),
  ).toBeVisible();
});

test("says which document has an error and jumps to it", async ({ page }) => {
  await open(page, "Changed", '{\n  "a": 1,\n}');
  await open(page, "Original", "{}");
  await compare(page);

  await expect(page.getByText("Changed: Trailing comma after the last item.")).toBeVisible();
  await page.getByRole("button", { name: "Line 2, column 9" }).click();
  await expect(editor(page, "Changed")).toBeFocused();
  await page.keyboard.press("Delete");
  await compare(page);
  await expect(changes(page)).toHaveText([/^Added\$\.a/]);
});

test("remembers the array options, but not the documents and ignored paths", async ({ page }) => {
  await open(page, "Original", '{"secret":1}');
  await page.getByRole("combobox", { name: "Arrays" }).click();
  await page.getByRole("option", { name: "By position" }).click();
  await page.getByRole("switch", { name: "Ignore array order" }).click();
  await page.getByRole("textbox", { name: "Ignore" }).fill("secret");

  await page.reload();

  await expect(page.getByRole("combobox", { name: "Arrays" })).toHaveText("By position");
  await expect(page.getByRole("switch", { name: "Ignore array order" })).toBeChecked();
  await expect(page.getByRole("textbox", { name: "Ignore" })).toHaveValue("");
  await expect(editor(page, "Original")).toHaveText("Paste, type or drop JSON…");
});

test("compares large documents in the worker", async ({ page }) => {
  // Over the limit of 500,000 characters for both together.
  const items = (last: number) =>
    JSON.stringify([...Array.from({ length: 20_000 }, (_, id) => ({ id, tag: "a" })), last]);
  const worker = page.waitForEvent("worker");
  await open(page, "Original", items(1));
  await open(page, "Changed", items(2));
  await compare(page);

  await worker;
  await expect(changes(page)).toHaveText([/^Changed\$\[20000\]/]);
});

test("fits a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.getByRole("button", { name: "Load sample" }).click();
  await compare(page);
  await expect(changes(page).first()).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});
