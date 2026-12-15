import { expect, type Page, test } from "@playwright/test";

const PATH = "/tools/json-to-types";
const input = (page: Page) => page.getByRole("textbox", { name: "JSON input" });
const output = (page: Page) => page.getByRole("textbox", { name: "Generated types" });
const generate = (page: Page) =>
  page.getByRole("button", { name: "Generate", exact: true }).click();

/** `fill` returns before the editor has told the app about the text; Reset shows when it has. */
async function enter(page: Page, text: string): Promise<void> {
  await input(page).fill(text);
  await expect(page.getByRole("button", { name: "Reset" })).toBeEnabled();
}

async function choose(page: Page, list: string, option: string): Promise<void> {
  await page.getByRole("combobox", { name: list }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}

test.beforeEach(async ({ page }) => {
  await page.goto(PATH);
});

test("generates types with the keyboard, and schemas as soon as they are chosen", async ({
  page,
}) => {
  await expect(page).toHaveTitle("JSON to Types · Danylo DevKit");
  await enter(page, '[{"id": 1}, {"id": 2, "tag": null}]');
  await page.keyboard.press("ControlOrMeta+Enter");

  // On small screens this also shows that the output tab opens by itself.
  await expect(output(page)).toBeVisible();
  await expect(output(page).locator(".cm-line")).toHaveText([
    "export type Root = RootItem[];",
    "",
    "export interface RootItem {",
    "  id: number;",
    "  tag?: null;",
    "}",
    "",
  ]);

  await choose(page, "Language", "Zod");
  await expect(output(page)).toContainText("export const RootSchema = z.array(RootItemSchema);");
});

test("writes Python and PHP", async ({ page }) => {
  await enter(page, '{"gift-wrap": true}');
  await generate(page);
  await choose(page, "Language", "Python (Pydantic)");
  await expect(output(page)).toContainText('gift_wrap: bool = Field(alias="gift-wrap")');

  await choose(page, "Language", "PHP");
  await expect(output(page)).toContainText("public bool $giftWrap,");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download" }).click();
  expect((await download).suggestedFilename()).toBe("types.php");
});

test("writes Java in a file with the name of the type", async ({ page }) => {
  await enter(page, '{"gift-wrap": true}');
  await page.getByRole("textbox", { name: "Name" }).fill("order");
  await generate(page);
  await choose(page, "Language", "Java");
  await expect(output(page)).toContainText("public record Order(");

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download" }).click();
  expect((await download).suggestedFilename()).toBe("Order.java");
});

test("applies the options, and remembers them but not the JSON", async ({ page }) => {
  await enter(page, '{"secret": null}');
  await generate(page);
  await page.getByRole("textbox", { name: "Name" }).fill("my order");
  await choose(page, "Declarations", "type");
  await page.getByRole("switch", { name: "Export" }).click();
  await page.getByRole("switch", { name: "Null means missing" }).click();
  await expect(output(page).locator(".cm-line")).toHaveText([
    "type MyOrder = {",
    "  secret?: null;",
    "};",
    "",
  ]);

  await page.reload();

  await expect(page.getByRole("combobox", { name: "Declarations" })).toHaveText("type");
  await expect(page.getByRole("switch", { name: "Export" })).not.toBeChecked();
  await expect(page.getByRole("switch", { name: "Null means missing" })).toBeChecked();
  await expect(page.getByRole("textbox", { name: "Name" })).toHaveValue("");
  await expect(input(page)).toHaveText("Paste, type or drop JSON…");
});

test("explains an error and jumps to it", async ({ page }) => {
  await enter(page, '{\n"a": 1,}');
  await generate(page);

  await expect(page.getByText("Trailing comma after the last item.")).toBeVisible();
  await page.getByRole("button", { name: "Line 2, column 7" }).click();
  await expect(input(page)).toBeFocused();
  await page.keyboard.press("Delete");
  await generate(page);
  await expect(output(page)).toContainText("a: number;");
});

test("reads a file in the worker and downloads the result", async ({ page }) => {
  // Over the limit of 200,000 characters.
  const items = Array.from({ length: 10_000 }, (_, id) => ({ id, name: "Item" }));
  const worker = page.waitForEvent("worker");
  await page.getByTestId("file-input").setInputFiles({
    name: "items.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ items })),
  });
  await expect(input(page)).toContainText('{"items"');
  await choose(page, "Language", "Zod");
  await generate(page);
  await worker;
  await expect(output(page)).toContainText("items: z.array(ItemSchema),");

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download" }).click();
  expect((await download).suggestedFilename()).toBe("schemas.ts");
});

test("fits a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.getByRole("button", { name: "Load sample" }).click();
  await generate(page);
  await expect(output(page)).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});
