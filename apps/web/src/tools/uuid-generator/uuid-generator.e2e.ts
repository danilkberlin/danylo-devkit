import { expect, type Page, test } from "@playwright/test";

const output = (page: Page) => page.getByRole("textbox", { name: "Generated UUIDs" });
const inspected = (page: Page) => page.getByRole("textbox", { name: "UUID to inspect" });
const generate = (page: Page) => page.getByRole("button", { name: "Generate", exact: true });

async function choose(page: Page, select: string, option: string): Promise<void> {
  await page.getByRole("combobox", { name: select }).click();
  await page.getByRole("option", { name: option }).click();
}

/** On small screens, the options and the result are behind tabs. */
async function showPane(page: Page, name: "Options" | "Details"): Promise<void> {
  const tab = page.getByRole("tab", { name, exact: true });
  if (await tab.isVisible()) await tab.click();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/tools/uuid-generator");
});

test("generates sorted UUIDs of version 7 and downloads them", async ({ page }) => {
  await expect(page).toHaveTitle("UUID Generator & Inspector · Danylo DevKit");
  await choose(page, "Version", "Version 7 – time-ordered");
  await page.getByRole("spinbutton", { name: "How many" }).fill("1000");
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(output(page).locator(".cm-line").first()).toHaveText(
    /^[0-9a-f-]{14}7[0-9a-f-]{21}$/,
  );

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("uuids.txt");
  const chunks: Buffer[] = [];
  for await (const chunk of await file.createReadStream()) chunks.push(chunk as Buffer);
  const uuids = Buffer.concat(chunks).toString().split("\n");
  expect(new Set(uuids).size).toBe(1000);
  expect(uuids).toEqual(uuids.toSorted());
});

test("makes version 5 from a name, in another format", async ({ page }) => {
  await choose(page, "Version", "Version 5 – from names");
  await page.getByRole("textbox", { name: "Names, one per line" }).fill("www.example.com");
  await generate(page).click();
  await expect(output(page)).toHaveText("2ed6657d-e927-568b-95e1-2665a8aea6a2");

  await showPane(page, "Options");
  await choose(page, "Format", "URN");
  await generate(page).click();
  await expect(output(page)).toHaveText("urn:uuid:2ed6657d-e927-568b-95e1-2665a8aea6a2");
});

test("explains a wrong number", async ({ page }) => {
  await page.getByRole("spinbutton", { name: "How many" }).fill("1001");
  await generate(page).click();
  await expect(page.getByText("The number of UUIDs must be from 1 to 1000.")).toBeVisible();
});

test("remembers the options", async ({ page }) => {
  await page.getByRole("spinbutton", { name: "How many" }).fill("12");
  await page.getByRole("switch", { name: "Upper case" }).click();
  await page.reload();
  await expect(page.getByRole("spinbutton", { name: "How many" })).toHaveValue("12");
  await expect(page.getByRole("switch", { name: "Upper case" })).toBeChecked();
});

test("inspects a UUID and jumps to a wrong character", async ({ page }) => {
  await page.getByRole("tab", { name: "Inspect" }).click();
  await inspected(page).fill("{C232AB00-9414-11EC-B3C8-9F6BDECED846}");
  await showPane(page, "Details");
  await expect(page.getByText("2022-02-22T19:22:22.000Z")).toBeVisible();
  await expect(page.getByText("9f:6b:de:ce:d8:46")).toBeVisible();

  // Also shows the input again on small screens.
  await page.getByRole("button", { name: "Reset" }).click();
  await inspected(page).fill("C232AB00-9414-11EC-B3C8-9F6BDECED84x");
  await expect(page.getByText("“x” is not allowed in a UUID.")).toBeVisible();
  await page.getByRole("button", { name: "Line 1, column 36" }).click();
  await expect(inspected(page)).toBeFocused();
});

test("fits a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const overflow = () =>
    page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
  await generate(page).click();
  await expect(output(page)).toBeVisible();
  expect(await overflow()).toBe(0);

  await page.getByRole("tab", { name: "Inspect" }).click();
  await page.getByRole("button", { name: "Load sample" }).click();
  await expect(page.getByText("Version 7: time-ordered and random")).toBeVisible();
  expect(await overflow()).toBe(0);
});
