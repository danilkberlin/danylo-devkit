import { expect, type Locator, type Page } from "@playwright/test";

import { MARKER } from "./network";

const base64url = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");

/** Input that the different tools accept, each with the marker in it. */
const INPUTS = [
  MARKER,
  JSON.stringify({ [MARKER]: MARKER }),
  `https://example.com/${MARKER}?q=${MARKER}#${MARKER}`,
  `${base64url({ alg: "HS256" })}.${base64url({ sub: MARKER })}.${base64url({})}`,
];

const FIELDS = [
  'input:is([type="text"], [type="search"], [type="password"], [type="url"], :not([type]))',
  "textarea",
  '[contenteditable="true"]',
]
  .map((field) => `${field}:visible:not([readonly], [aria-readonly="true"], [disabled])`)
  .join(", ");

/** They would replace the input, or open a dialog of the browser. */
const OTHER_BUTTONS = /^(Load sample|Reset|Upload|Open file|Use current time)/;

/** Longer lists, such as time zones, are only more of the same. */
const MAX_OPTIONS = 12;

const ACTION = { timeout: 2_000 };

const names = async (controls: Locator) => [
  ...new Set((await controls.allInnerTexts()).map((text) => text.trim()).filter(Boolean)),
];

/** Stops a tool that adds a field for every field that is filled in. */
const MAX_FIELDS = 30;

/** Types into every field of the open view and runs the tool, once for each text. */
async function typeEverywhere(tool: Locator, texts = INPUTS): Promise<number> {
  let typed = 0;
  for (const text of texts) {
    const fields = tool.locator(FIELDS);
    // Counts again each time: valid input can bring up more fields, e.g. the key of a token.
    for (let i = 0; i < Math.min(await fields.count(), MAX_FIELDS); i++) {
      await fields.nth(i).fill(text, ACTION);
      await fields.nth(i).press("ControlOrMeta+Enter", ACTION);
      typed++;
    }
  }
  return typed;
}

/** Chooses every option of every list: some show further fields. */
async function tryOptions(page: Page, tool: Locator): Promise<void> {
  const lists = tool.getByRole("combobox");
  for (let i = 0; i < (await lists.count()); i++) {
    await lists.nth(i).click(ACTION);
    const count = await page.getByRole("option").count();
    await page.keyboard.press("Escape");
    if (count > MAX_OPTIONS) continue;
    for (let option = 0; option < count; option++) {
      await lists.nth(i).click(ACTION);
      await page.getByRole("option").nth(option).click(ACTION);
      await typeEverywhere(tool, [MARKER]);
    }
  }
}

/** Tools with a worker show "Cancel" while it runs, and enable some buttons only afterwards. */
const waitUntilDone = (tool: Locator) =>
  expect(tool.getByRole("button", { name: "Cancel" })).toHaveCount(0);

async function pressButtons(page: Page, tool: Locator): Promise<void> {
  await waitUntilDone(tool);
  const buttons = tool.locator("button:visible:enabled:not([role])");
  for (const name of await names(buttons)) {
    if (OTHER_BUTTONS.test(name)) continue;
    const button = buttons.filter({ hasText: name }).first();
    // The button before may have closed the view that this one is in.
    if ((await button.count()) === 0) continue;
    await button.click(ACTION);
    await waitUntilDone(tool);
    await page.keyboard.press("Escape");
  }
}

/**
 * Uses a tool without knowing it: opens every tab, types the marker into every field, turns
 * every switch on, chooses options, opens a file and presses the buttons.
 */
export async function useWholeTool(page: Page, tool: Locator): Promise<void> {
  await expect(tool.getByRole("button", { name: "Reset" })).toBeVisible();
  let typed = 0;

  const opened = new Set<string>();
  const switched = new Set<string>();
  for (;;) {
    for (const control of await tool.getByRole("switch").all()) {
      const id = (await control.getAttribute("id")) ?? "";
      if (switched.has(id) || (await control.isChecked())) continue;
      switched.add(id);
      await control.click(ACTION);
    }
    await tryOptions(page, tool);
    typed += await typeEverywhere(tool);
    await pressButtons(page, tool);

    const files = tool.locator('input[type="file"]');
    if ((await files.count()) > 0) {
      const file = { name: `${MARKER}.txt`, mimeType: "text/plain", buffer: Buffer.from(MARKER) };
      await files.first().setInputFiles(file);
      await pressButtons(page, tool);
    }

    // Tabs can contain further tabs, so look again after each one.
    const next = (await names(tool.getByRole("tab"))).find((name) => !opened.has(name));
    if (!next) break;
    opened.add(next);
    await tool.getByRole("tab", { name: next, exact: true }).first().click(ACTION);
  }
  expect(typed, "the guard found a field to type into").toBeGreaterThan(0);
}
