import { type APIRequestContext, expect, test } from "@playwright/test";

const TOOL = "/tools/json-formatter";

/** Paths of the sitemap. Its address differs from the one of the test server. */
async function sitemapPaths(request: APIRequestContext): Promise<string[]> {
  const xml = await (await request.get("/sitemap.xml")).text();
  return [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => new URL(url ?? "").pathname);
}

test("the sitemap lists the public pages, and they all exist", async ({ request }) => {
  const paths = await sitemapPaths(request);

  expect(paths).toEqual(expect.arrayContaining(["/", "/tools", TOOL, "/docs", `/docs${TOOL}`]));
  expect(paths.filter((path) => path.startsWith("/dev"))).toEqual([]);
  for (const path of paths) expect((await request.get(path)).status(), path).toBe(200);
});

test("every page in the sitemap has its own title and canonical URL", async ({ request }) => {
  const titles = new Map<string, string>();
  for (const path of await sitemapPaths(request)) {
    const html = await (await request.get(path)).text();
    const title = /<title>(.*?)<\/title>/.exec(html)?.[1] ?? "";
    const canonical = /<link rel="canonical" href="(.*?)"/.exec(html)?.[1] ?? "";

    expect(titles.get(title), `"${title}" is the title of two pages`).toBeUndefined();
    titles.set(title, path);
    expect(new URL(canonical).pathname).toBe(path);
  }
});

test("a tool page has a link preview with its own image", async ({ page }) => {
  await page.goto(TOOL);
  const meta = (name: string) =>
    page.locator(`meta[property="${name}"], meta[name="${name}"]`).getAttribute("content");

  expect(await meta("og:title")).toBe("JSON Formatter");
  expect(await meta("og:description")).toBe(await meta("description"));
  expect(await meta("twitter:card")).toBe("summary_large_image");
  expect(await meta("twitter:image")).toBe(await meta("og:image"));

  const { pathname } = new URL((await meta("og:image")) ?? "");
  expect(pathname).toBe("/og/tools/json-formatter.png");
  const response = await page.request.get(pathname);
  expect(response.headers()["content-type"]).toBe("image/png");
  // Width and height, from the header of the PNG.
  const png = await response.body();
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
});

test("a tool page has structured data", async ({ page }) => {
  await page.goto(TOOL);
  const json = await page.locator('script[type="application/ld+json"]').textContent();
  const data = JSON.parse(json ?? "") as { "@graph": { "@type": string | string[] }[] };

  expect(data["@graph"].flatMap((entry) => entry["@type"])).toEqual([
    "SoftwareApplication",
    "WebApplication",
    "BreadcrumbList",
  ]);
});

test("builds without a public address ask not to be indexed", async ({ request }) => {
  expect(await (await request.get("/robots.txt")).text()).toMatch(/Disallow: \/$/m);
});
