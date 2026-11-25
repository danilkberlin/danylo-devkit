import { createHash } from "node:crypto";

import { expect, type Page, test } from "@playwright/test";

import { THEME_STORAGE_KEY } from "../src/lib/theme";
import { THEME_SCRIPT_CSP_HASH } from "../src/lib/theme-script";

const html = (page: Page) => page.locator("html");
const themeButton = (page: Page, name: "Light" | "Dark" | "System") =>
  page.getByRole("button", { name: `${name} theme` });
const savedTheme = (page: Page) =>
  page.evaluate((key) => localStorage.getItem(key), THEME_STORAGE_KEY);

test.describe("with a dark OS theme", () => {
  test.use({ colorScheme: "dark" });

  test("defaults to the OS theme", async ({ page }) => {
    await page.goto("/");

    await expect(html(page)).toHaveClass(/\bdark\b/);
    await expect(themeButton(page, "System")).toHaveAttribute("aria-pressed", "true");
  });
});

test("applies the saved theme before any app code runs (no flash)", async ({ page }) => {
  // OS is light, "dark" is saved. With the app's JS blocked, only the inline <head>
  // script can set the theme, so this is what the first paint looks like.
  await page.addInitScript((key) => {
    localStorage.setItem(key, "dark");
  }, THEME_STORAGE_KEY);
  await page.route("**/_next/static/**/*.js", (route) => route.abort());

  await page.goto("/");

  await expect(html(page)).toHaveClass(/\bdark\b/);
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe(
    "dark",
  );
});

test("remembers the chosen theme across reloads", async ({ page }) => {
  await page.goto("/");

  await themeButton(page, "Dark").click();
  await expect(html(page)).toHaveClass(/\bdark\b/);
  expect(await savedTheme(page)).toBe("dark");

  await page.reload();
  await expect(html(page)).toHaveClass(/\bdark\b/);
  await expect(themeButton(page, "Dark")).toHaveAttribute("aria-pressed", "true");

  // An explicit light choice wins over a dark OS.
  await page.emulateMedia({ colorScheme: "dark" });
  await themeButton(page, "Light").click();
  await page.reload();
  await expect(html(page)).not.toHaveClass(/\bdark\b/);
});

test("system follows OS changes live", async ({ page }) => {
  await page.goto("/");
  await themeButton(page, "Dark").click();

  await themeButton(page, "System").click();
  expect(await savedTheme(page)).toBeNull();
  await expect(html(page)).not.toHaveClass(/\bdark\b/);

  await page.emulateMedia({ colorScheme: "dark" });
  await expect(html(page)).toHaveClass(/\bdark\b/);
});

test("inline theme script matches its CSP hash", async ({ request }) => {
  const body = await (await request.get("/")).text();
  const script = /<script id="theme-script">([\s\S]*?)<\/script>/.exec(body)?.[1];

  expect(script, "theme script not found in the HTML").toBeDefined();
  const hash = `sha256-${createHash("sha256")
    .update(script ?? "")
    .digest("base64")}`;
  expect(hash).toBe(THEME_SCRIPT_CSP_HASH);
});
