import { expect, type Page, test } from "@playwright/test";

/** Width and height of an image, as the browser decodes it. */
const imageSize = (page: Page, src: string) =>
  page.evaluate(async (url) => {
    const image = new Image();
    image.src = url;
    await image.decode();
    return [image.naturalWidth, image.naturalHeight];
  }, src);

test("the page links icons that exist", async ({ page, request }) => {
  await page.goto("/");
  const icons = page.locator('link[rel="icon"], link[rel="apple-touch-icon"]');
  const urls = await icons.evaluateAll((links) =>
    links.map((link) => (link as HTMLLinkElement).href),
  );
  expect(urls.map((url) => new URL(url).pathname).toSorted()).toEqual([
    "/apple-icon.png",
    "/favicon.ico",
    "/icon.svg",
  ]);
  for (const url of urls) {
    const response = await request.get(url);
    expect(response.ok()).toBe(true);
    expect(response.headers()["content-type"]).toMatch(/^image\//);
  }
});

test("the web manifest names the site and its icons", async ({ page, request }) => {
  await page.goto("/");
  const href = await page.locator('link[rel="manifest"]').getAttribute("href");
  const manifest = (await (await request.get(href ?? "")).json()) as {
    name: string;
    icons: { src: string; sizes: string }[];
  };
  expect(manifest.name).toBe("Danylo DevKit");
  for (const { src, sizes } of manifest.icons) {
    expect((await imageSize(page, src)).join("x")).toBe(sizes);
  }
});

test("the default preview image is 1200 × 630", async ({ page }) => {
  await page.goto("/");
  expect(await imageSize(page, "/og/default.png")).toEqual([1200, 630]);
});
