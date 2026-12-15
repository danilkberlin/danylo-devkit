import { expect, type Page, test } from "@playwright/test";

const PATH = "/tools/json-schema";
const json = (page: Page) => page.getByRole("textbox", { name: "JSON input" });
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
const choose = (page: Page, mode: string) =>
  page.getByRole("tab", { name: mode, exact: true }).click();

/** Opens a file with its own button, and waits until the editor shows it. */
async function openFile(page: Page, button: string, text: string): Promise<void> {
  await page
    .locator(`button[aria-label="${button}"] + input[type="file"]`)
    .setInputFiles({ name: "a.json", mimeType: "application/json", buffer: Buffer.from(text) });
  const name = button === "Open file as JSON" ? "JSON input" : "JSON Schema";
  await expect(page.getByRole("textbox", { name })).toContainText(text.slice(0, 10).trim());
}

test.beforeEach(async ({ page }) => {
  await page.goto(PATH);
});

test("generates a schema, and checks JSON against it in the worker", async ({ page }) => {
  await expect(page).toHaveTitle("JSON Schema · Danylo DevKit");
  await json(page).fill('{"id": 1}');
  await expect(page.getByRole("button", { name: "Reset" })).toBeEnabled();
  await page.keyboard.press("ControlOrMeta+Enter");
  // On small screens this also shows that the schema's tab opens by itself.
  await expect(page.getByRole("textbox", { name: "Generated schema" })).toContainText("integer");

  await press(page, "Use to validate");
  await expect(json(page)).toHaveText('{"id": 1}');
  await press(page, "Validate");
  await expect(page.getByText("The JSON matches the schema.")).toBeVisible();

  // Not typed: on the mobile profile, replacing text in the editor sometimes adds to it.
  await openFile(page, "Open file as JSON", '{"id": "x"}');
  await expect(json(page)).toHaveText('{"id": "x"}');
  await expect(page.getByText("The JSON matches the schema.")).toBeHidden();
  await press(page, "Validate");
  await page.getByRole("button", { name: /Expected a whole number/ }).click();
  await expect(json(page)).toBeFocused();
});

test("applies the options, and remembers them but not the texts", async ({ page }) => {
  const output = page.getByRole("textbox", { name: "Generated schema" });
  await openFile(page, "Open file as JSON", '{"secret": "a@example.com"}');
  await press(page, "Generate");
  await expect(output).toContainText('"format": "email"');
  await page.getByRole("switch", { name: "Formats" }).click();
  await page.getByRole("switch", { name: "Allow other properties" }).click();
  await page.getByRole("textbox", { name: "Title" }).fill("Private");
  await expect(output).toContainText('"title": "Private"');
  await expect(output).toContainText('"additionalProperties": false');
  await expect(output).not.toContainText('"format"');

  await page.reload();

  await expect(page.getByRole("switch", { name: "Formats" })).not.toBeChecked();
  await expect(page.getByRole("switch", { name: "Allow other properties" })).not.toBeChecked();
  await expect(page.getByRole("textbox", { name: "Title" })).toHaveValue("");
  await expect(json(page)).toHaveText("Paste, type or drop JSON…");
});

test("keeps the texts when the mode changes", async ({ page }) => {
  await choose(page, "Validate");
  await openFile(page, "Open file as schema", '{"type": "array"}');
  await openFile(page, "Open file as JSON", '{"id": 1}');
  await choose(page, "Generate");
  await expect(json(page)).toHaveText('{"id": 1}');
  await press(page, "Generate");

  await choose(page, "Validate");
  await expect(json(page)).toHaveText('{"id": 1}');
  await press(page, "Validate");
  await expect(page.getByText("Expected an array, but found an object.")).toBeVisible();
});

test("explains a mistake in the schema and jumps to it", async ({ page }) => {
  await choose(page, "Validate");
  await openFile(page, "Open file as JSON", "1");
  await openFile(page, "Open file as schema", '{\n  "$ref": "#/$defs/order"\n}');
  await press(page, "Validate");

  await expect(page.getByRole("status")).toContainText(
    "Schema: The schema “#/$defs/order” was not found.",
  );
  await expect(page.getByText(/(matches|match) the schema/)).toHaveCount(0);
  await page.getByRole("button", { name: "Line 2, column 11" }).click();
  await expect(page.getByRole("textbox", { name: "JSON Schema" })).toBeFocused();
});

test("handles a large file in the worker and downloads the schema", async ({ page }) => {
  // Over the limit of 200,000 characters.
  const items = Array.from({ length: 10_000 }, (_, id) => ({ id, name: "Item" }));
  const worker = page.waitForEvent("worker");
  await openFile(page, "Open file as JSON", JSON.stringify(items));
  await press(page, "Generate");
  await worker;
  await expect(page.getByRole("textbox", { name: "Generated schema" })).toContainText("integer");

  const download = page.waitForEvent("download");
  await press(page, "Download");
  expect((await download).suggestedFilename()).toBe("schema.json");

  await choose(page, "Validate");
  await openFile(page, "Open file as schema", '{"items": {"required": ["price"]}}');
  await press(page, "Validate");
  // Takes less than a second, but much longer next to other tests.
  await expect(page.getByText("The JSON doesn’t match the schema: 10,000 problems.")).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText("The list shows the first 1,000 problems.")).toBeVisible();
});

test("stops a check that takes too long", async ({ page }) => {
  await choose(page, "Validate");
  await openFile(page, "Open file as schema", '{"pattern": "^(a+)+$"}');
  await openFile(page, "Open file as JSON", `"${"a".repeat(60)}!"`);

  await press(page, "Validate");
  await press(page, "Cancel");
  await expect(page.getByText("Cancelled.")).toBeVisible();
});

for (const mode of ["Generate", "Validate"]) {
  test(`fits a narrow screen (${mode})`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await choose(page, mode);
    await press(page, "Load sample");
    await press(page, mode);
    await expect(
      mode === "Generate"
        ? page.getByRole("textbox", { name: "Generated schema" })
        : page.getByRole("list", { name: "Problems in the JSON" }),
    ).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });
}
