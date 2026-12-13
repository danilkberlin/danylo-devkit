import { open, rm } from "node:fs/promises";

import { expect, test } from "@playwright/test";

const GIGABYTE = 1024 ** 3;

test("hashes a file of 1 GB while the page stays usable", async ({ page }, testInfo) => {
  test.setTimeout(180_000);
  const path = testInfo.outputPath("zeros.bin");
  // A sparse file: it has the full size, but takes no space on the disk.
  const file = await open(path, "w");
  await file.truncate(GIGABYTE);
  await file.close();

  await page.goto("/tools/hash-generator");
  for (const name of ["MD5", "SHA-1", "SHA-512"]) {
    await page.getByRole("checkbox", { name }).uncheck();
  }
  await page.getByTestId("file-input").setInputFiles(path);
  await expect(page.getByRole("progressbar")).toBeVisible();

  // The page still answers while the worker is busy.
  await page.getByRole("textbox", { name: "Compare with" }).fill("abc", { timeout: 2000 });
  await expect(page.getByRole("progressbar")).toBeVisible();

  await expect(
    page.getByText("49bc20df15e412a64472421e13fe86ff1c5165e18b2afccf160d4dc19fe68a14"),
  ).toBeVisible({ timeout: 150_000 });
  await rm(path);
});

test("cancel stops hashing a large file", async ({ page }, testInfo) => {
  const path = testInfo.outputPath("zeros.bin");
  const file = await open(path, "w");
  await file.truncate(GIGABYTE);
  await file.close();

  await page.goto("/tools/hash-generator");
  await page.getByTestId("file-input").setInputFiles(path);
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("status")).toContainText("Cancelled.");
  await rm(path);
});
