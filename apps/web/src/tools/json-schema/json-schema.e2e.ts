import { expect, type Page, test } from "@playwright/test";

const PATH = "/tools/json-schema";
const json = (page: Page) => page.getByRole("textbox", { name: "JSON input" });
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
const choose = (page: Page, mode: string) =>
  page.getByRole("tab", { name: mode, exact: true }).click();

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

  // A second `fill` adds to the text instead of replacing it on the mobile profile.
  await json(page).press("ControlOrMeta+a");
  await page.keyboard.insertText('{"id": "x"}');
  await expect(json(page)).toHaveText('{"id": "x"}');
  await expect(page.getByText("The JSON matches the schema.")).toBeHidden();
  await press(page, "Validate");
  await page.getByRole("button", { name: /Expected a whole number/ }).click();
  await expect(json(page)).toBeFocused();
});

test("stops a check that takes too long", async ({ page }) => {
  await choose(page, "Validate");
  const open = (label: string, text: string) =>
    page
      .locator(`button[aria-label="${label}"] + input[type="file"]`)
      .setInputFiles({ name: "a.json", mimeType: "application/json", buffer: Buffer.from(text) });
  await open("Open file as schema", '{"pattern": "^(a+)+$"}');
  await open("Open file as JSON", `"${"a".repeat(60)}!"`);
  await expect(json(page)).toContainText("aaa");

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
