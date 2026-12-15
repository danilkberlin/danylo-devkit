// @vitest-environment node
import { gzipSync } from "node:zlib";

import MiniSearch from "minisearch";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getDocPages } from ".";
import { createDocEntries } from "./entries";
import { createDocsSearch, createExcerpt, type DocEntry } from "./search";

const entries: DocEntry[] = [
  { href: "/docs/files", page: "Files", text: "Open and save files." },
  { href: "/docs/files#encoding", page: "Files", heading: "Encoding", text: "Use UTF-8." },
  { href: "/docs/json", page: "JSON", text: "The encoding has to be UTF-8, with any content." },
];

describe("createDocsSearch", () => {
  const search = createDocsSearch(MiniSearch, entries);
  const find = (query: string) => search(query).map(({ href }) => href);

  it("finds headings before text", () => {
    expect(find("encoding")).toEqual(["/docs/files#encoding", "/docs/json"]);
  });

  it.each([
    ["the beginning of a word", "encod"],
    ["a typo", "encodnig"],
    ["other case", "ENCODING"],
  ])("finds %s", (_, query) => {
    expect(find(query)).toContain("/docs/files#encoding");
  });

  it("needs every word to match", () => {
    expect(find("files encoding")).toEqual(["/docs/files#encoding"]);
    expect(find("encoding nonsense")).toEqual([]);
  });

  it.each(["", " ", "?", "(", "\\"])("finds nothing for %j", (query) => {
    expect(find(query)).toEqual([]);
  });
});

describe("createExcerpt", () => {
  const show = (text: string, terms: string[]) =>
    createExcerpt(text, terms)
      .map(({ text: part, match }) => (match ? `[${part}]` : part))
      .join("");

  it("marks whole words, in any case", () => {
    expect(show("Use UTF-8, not utf16.", ["utf"])).toBe("Use [UTF]-8, not utf16.");
  });

  it("starts shortly before the first match and cuts long texts", () => {
    const words = Array.from({ length: 60 }, (_, index) => `w${index}`);
    const excerpt = show(words.join(" "), ["w30"]);

    expect(excerpt).toMatch(/^… w24 .* w29 \[w30\] w31 .* w47 …$/);
  });

  it("shows the beginning when only the heading matches", () => {
    expect(show("Use UTF-8.", ["encoding"])).toBe("Use UTF-8.");
    expect(show("", ["encoding"])).toBe("");
  });
});

describe("loadDocsSearch", () => {
  beforeEach(() => {
    vi.resetModules();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("loads the index once, and tries again after a failure", async () => {
    const fetch = vi
      .fn<() => Promise<Response>>()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValue(Response.json(entries));
    vi.stubGlobal("fetch", fetch);
    const { loadDocsSearch } = await import("./search");

    await expect(loadDocsSearch()).rejects.toThrow("status 503");
    const search = await loadDocsSearch();
    await loadDocsSearch();

    expect(fetch).toHaveBeenCalledTimes(2);
    expect(search("utf")).toHaveLength(2);
  });
});

describe("the index of content/docs", () => {
  it("has unique addresses, every page, and stays small", async () => {
    const pages = getDocPages();
    const index = await createDocEntries(pages);
    const hrefs = index.map(({ href }) => href);
    const json = JSON.stringify(index);

    expect(new Set(hrefs).size).toBe(hrefs.length);
    expect(hrefs).toEqual(expect.arrayContaining(pages.map(({ href }) => href)));
    // Every docs page loads it, so look for another way before raising these.
    expect(Buffer.byteLength(json)).toBeLessThan(500_000);
    expect(gzipSync(json).length).toBeLessThan(150_000);
  }, 60_000);
});
