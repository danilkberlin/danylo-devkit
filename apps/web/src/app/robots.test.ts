import { afterEach, describe, expect, it, vi } from "vitest";

async function robotsFor(siteUrl: string) {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", siteUrl);
  const { default: robots } = await import("./robots");
  return robots();
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("robots.txt", () => {
  it("opens the public site and names its sitemap", async () => {
    expect(await robotsFor("https://example.com")).toEqual({
      rules: { userAgent: "*", allow: "/" },
      sitemap: "https://example.com/sitemap.xml",
    });
  });

  it("closes builds without a public address", async () => {
    expect(await robotsFor("")).toEqual({ rules: { userAgent: "*", disallow: "/" } });
  });
});
