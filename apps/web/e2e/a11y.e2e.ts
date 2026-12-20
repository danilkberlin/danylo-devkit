import { AxeBuilder } from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

/** Pages that stand for the rest. */
const PAGES = [
  { name: "home", path: "/" },
  { name: "catalog", path: "/tools" },
  { name: "empty catalog", path: "/tools?q=no-such-tool" },
  { name: "categories", path: "/categories" },
  { name: "category", path: "/categories/json" },
  { name: "empty category", path: "/categories/webhooks" },
  { name: "tool", path: "/tools/json-formatter" },
  { name: "docs", path: "/docs/guides/files" },
  { name: "about", path: "/about" },
  { name: "UI kit", path: "/dev/ui" },
  { name: "editor", path: "/dev/editor" },
  { name: "worker", path: "/dev/worker" },
  { name: "404", path: "/tools/json-format" },
];

/** Serious and critical violations: what fails the check, and on which elements. */
async function violations(page: Page): Promise<string[]> {
  const { violations: found } = await new AxeBuilder({ page }).analyze();
  return found
    .filter(({ impact }) => impact === "serious" || impact === "critical")
    .map(({ id, help, nodes }) => `${id}: ${help}\n${nodes.map((n) => n.html).join("\n")}`);
}

for (const { name, path } of PAGES) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`${name} page has no serious axe violations (${colorScheme})`, async ({ page }) => {
      // Without motion, so that axe doesn't measure colors halfway through a transition.
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await page.goto(path, { waitUntil: "networkidle" });

      expect(await violations(page)).toEqual([]);
    });
  }
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`JSON tree has no serious axe violations (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.goto("/tools/json-formatter", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Load sample" }).click();
    await page.getByRole("button", { name: "Format", exact: true }).click();
    await page.getByRole("tab", { name: "Tree" }).click();
    await page.getByRole("searchbox", { name: "Search keys and values" }).fill("k");
    await expect(page.getByRole("treeitem", { selected: true })).toBeVisible();

    expect(await violations(page)).toEqual([]);
  });
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`JWT Debugger has no serious axe violations (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.goto("/tools/jwt-debugger", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Load sample" }).click();
    await expect(page.getByText("Not expired")).toBeVisible();
    expect(await violations(page)).toEqual([]);

    await page.getByRole("tab", { name: "Verify" }).click();
    await page.getByRole("button", { name: "Verify signature" }).click();
    await expect(page.getByText("The signature matches")).toBeVisible();
    expect(await violations(page)).toEqual([]);
  });
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`UUID Generator has no serious axe violations (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.goto("/tools/uuid-generator", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Generate", exact: true }).click();
    await expect(page.getByRole("textbox", { name: "Generated UUIDs" })).toBeVisible();
    expect(await violations(page)).toEqual([]);

    await page.getByRole("tab", { name: "Inspect" }).click();
    await page.getByRole("button", { name: "Load sample" }).click();
    await expect(page.getByText("Version 7: time-ordered and random")).toBeVisible();
    expect(await violations(page)).toEqual([]);
  });
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`Hash Generator has no serious axe violations (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.goto("/tools/hash-generator", { waitUntil: "networkidle" });
    await page.getByRole("switch", { name: /HMAC/ }).click();
    expect(await violations(page)).toEqual([]);

    await page.getByRole("textbox", { name: "Key" }).fill("key");
    await page.getByRole("button", { name: "Calculate", exact: true }).click();
    await expect(page.getByText("HMAC with SHA-256")).toBeVisible();
    await page.getByRole("textbox", { name: "Compare with" }).fill("abc");
    expect(await violations(page)).toEqual([]);
  });
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`Base64 has no serious axe violations (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.goto("/tools/base64", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Load sample" }).click();
    expect(await violations(page)).toEqual([]);

    await page.getByRole("tab", { name: "Decode" }).click();
    await page.getByRole("button", { name: "Load sample" }).click();
    await expect(page.getByRole("img", { name: "Preview of the decoded image" })).toBeVisible();
    expect(await violations(page)).toEqual([]);
  });
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`URL Encoder has no serious axe violations (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.goto("/tools/url-encoder", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Load sample" }).click();
    expect(await violations(page)).toEqual([]);

    await page.getByRole("tab", { name: "Parse" }).click();
    await page.getByRole("button", { name: "Load sample" }).click();
    await expect(page.getByText("shop.example.com", { exact: true })).toBeVisible();
    expect(await violations(page)).toEqual([]);
  });
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`Timestamp Converter has no serious axe violations (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.goto("/tools/timestamp-converter", { waitUntil: "networkidle" });
    expect(await violations(page)).toEqual([]);

    await page.getByRole("button", { name: "Load sample" }).click();
    await expect(page.getByText("Unix time in milliseconds")).toBeVisible();
    expect(await violations(page)).toEqual([]);
  });
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`Cron Expression Parser has no serious axe violations (${colorScheme})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.goto("/tools/cron-parser", { waitUntil: "networkidle" });
    const input = page.getByRole("textbox", { name: "Cron expression" });
    await input.fill("0,30 9-17 * * 1-5");
    await expect(page.getByRole("button", { name: "30", exact: true })).toBeVisible();
    expect(await violations(page)).toEqual([]);

    await input.fill("61 9-17 * * 1-5");
    await expect(page.getByRole("status")).toContainText("61 is not a minute.");
    expect(await violations(page)).toEqual([]);
  });
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`Environment Diff has no serious axe violations (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.goto("/tools/env-diff", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Load sample" }).click();
    await page.getByRole("button", { name: "Show PORT in .env", exact: true }).click();
    expect(await violations(page)).toEqual([]);

    await page.getByRole("switch", { name: "Names only" }).click();
    await expect(page.getByText("In both", { exact: true }).first()).toBeVisible();
    expect(await violations(page)).toEqual([]);
  });
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`JSON Diff has no serious axe violations (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.goto("/tools/json-diff", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Load sample" }).click();
    await page.getByRole("button", { name: "Compare", exact: true }).click();
    await page.getByRole("button", { name: "Next" }).click();
    await expect(page.getByRole("option", { selected: true })).toBeVisible();

    expect(await violations(page)).toEqual([]);
  });
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`JSON to Types has no serious axe violations (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.goto("/tools/json-to-types", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Load sample" }).click();
    await page.getByRole("button", { name: "Generate", exact: true }).click();
    await expect(page.getByRole("textbox", { name: "Generated types" })).toContainText("Root");

    expect(await violations(page)).toEqual([]);
  });
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`JSON Schema has no serious axe violations (Generate, ${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.goto("/tools/json-schema", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Load sample" }).click();
    await page.getByRole("button", { name: "Generate", exact: true }).click();
    await expect(page.getByRole("textbox", { name: "Generated schema" })).toContainText("$schema");

    expect(await violations(page)).toEqual([]);
  });

  test(`JSON Schema has no serious axe violations (Validate, ${colorScheme})`, async ({
    page,
    browserName,
  }) => {
    // The e2e tests of the tool run the same check in Firefox without axe.
    test.skip(browserName === "firefox", "Firefox crashes when axe runs after a check");
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.goto("/tools/json-schema", { waitUntil: "networkidle" });
    await page.getByRole("tab", { name: "Validate", exact: true }).click();
    await page.getByRole("button", { name: "Load sample" }).click();
    await page.getByRole("button", { name: "Validate", exact: true }).click();
    await expect(page.getByRole("list", { name: "Problems in the JSON" })).toBeVisible();

    expect(await violations(page)).toEqual([]);
  });
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`SQL Formatter has no serious axe violations (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.goto("/tools/sql-formatter", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Load sample" }).click();
    await page.getByRole("button", { name: "Format", exact: true }).click();
    await expect(page.getByRole("textbox", { name: "SQL output" })).toContainText("select");

    expect(await violations(page)).toEqual([]);
  });
}

test("the skip link moves focus past the navigation", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "Safari's Tab key skips links by default");
  await page.goto("/");
  const skipLink = page.getByRole("link", { name: "Skip to content" });
  await expect(skipLink).toHaveCSS("opacity", "0");

  await page.keyboard.press("Tab");
  await expect(skipLink).toBeFocused();
  await expect(skipLink).toHaveCSS("opacity", "1");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();

  await page.keyboard.press("Tab");
  await expect(page.getByRole("searchbox", { name: "Search tools" })).toBeFocused();
});

test("animations are off when the user prefers reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/dev/ui");
  const running = () =>
    page.evaluate(() =>
      document
        .getAnimations()
        .map((animation) => Number(animation.effect?.getComputedTiming().activeDuration))
        .filter((duration) => duration > 1),
    );

  await page.getByRole("button", { name: "Open dialog" }).click();
  expect(await running()).toEqual([]);

  // Closing still works: Radix waits for the end of the exit animation.
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`HTTP Headers Analyzer has no serious axe violations (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.goto("/tools/headers-analyzer", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Load sample" }).click();
    await expect(page.getByTestId("score")).toBeVisible();
    expect(await violations(page)).toEqual([]);
  });
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`cURL Converter has no serious axe violations (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.goto("/tools/curl-converter", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Load sample" }).click();
    // Waiting for the notes by their role made Firefox crash in axe here.
    await expect(page.getByRole("textbox", { name: "Generated code" })).toContainText("fetch");
    expect(await violations(page)).toEqual([]);

    await page.getByRole("tab", { name: "Java", exact: true }).click();
    expect(await violations(page)).toEqual([]);
  });
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`Regex Tester has no serious axe violations (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.goto("/tools/regex-tester", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Load sample" }).click();
    await expect(page.getByTestId("explanation")).toBeVisible();
    expect(await violations(page)).toEqual([]);

    await page.getByRole("tab", { name: "Replace" }).click();
    await page.getByText("Cheat sheet").click();
    expect(await violations(page)).toEqual([]);
  });
}
