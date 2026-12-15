import { AxeBuilder } from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const palette = (page: Page) => page.getByRole("dialog", { name: "Command palette" });

for (const modifier of ["Control", "Meta"]) {
  test(`${modifier}+K opens the palette, Esc closes it`, async ({ page }) => {
    await page.goto("/tools/json-formatter");
    const input = page.getByRole("textbox", { name: "JSON input" });
    await input.click();

    await page.keyboard.press(`${modifier}+k`);
    await expect(palette(page)).toBeVisible();
    await page.keyboard.press("Escape");

    await expect(palette(page)).toBeHidden();
    await expect(input).toBeFocused();
  });
}

test("finds tools, docs and the actions of the open tool", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(palette(page).getByRole("combobox")).toBeFocused();
  await page.keyboard.type("beautify");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/tools/json-formatter");
  await expect(palette(page)).toBeHidden();

  await page.getByRole("button", { name: "Load sample" }).click();
  await page.keyboard.press("ControlOrMeta+k");
  await page.keyboard.type("minify json");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("textbox", { name: "JSON output" })).toContainText('{"order":');

  await page.keyboard.press("ControlOrMeta+k");
  await expect(palette(page).getByRole("group", { name: "Recently used" })).toContainText(
    "JSON Formatter",
  );
  await page.keyboard.type("keyboard");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/docs/guides/keyboard-shortcuts");
});

test("finds sections of the docs", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(palette(page).getByRole("combobox")).toBeFocused();
  await page.keyboard.type("iconv");
  await palette(page)
    .getByRole("group", { name: "In the documentation" })
    .getByRole("option", { name: "Working with files › Change the encoding" })
    .click();

  await expect(page).toHaveURL(/\/docs\/guides\/files#change-the-encoding$/);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`has no serious axe violations (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.goto("/");
    await page.getByRole("button", { name: "Search" }).click();
    // Not by name: that crashes Playwright's Firefox as soon as axe runs.
    await expect(page.getByRole("dialog")).toBeVisible();

    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(
      violations.filter(({ impact }) => impact === "serious" || impact === "critical"),
    ).toEqual([]);
  });
}
