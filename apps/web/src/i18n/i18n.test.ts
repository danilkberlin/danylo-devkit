import { describe, expect, it } from "vitest";

import { checkCatalog } from "@/i18n/catalog";
import { localePath, resolveLocale } from "@/i18n/config";
import { manifestText } from "@/i18n/manifest-text";

describe("checkCatalog", () => {
  const english = { nav: { tools: "Tools", docs: "Docs" }, close: "Close" };
  const check = (catalog: Parameters<typeof checkCatalog>[1]) => () => {
    checkCatalog("de", catalog, english);
  };

  it("accepts a complete catalog, with or without manifest translations", () => {
    const german = { nav: { tools: "Werkzeuge", docs: "Doku" }, close: "Schließen" };

    expect(check(german)).not.toThrow();
    expect(check({ ...german, manifests: { tools: { jwt: { name: "JWT" } } } })).not.toThrow();
  });

  it("lists missing, unknown and empty keys", () => {
    const run = check({ nav: { tools: "", doc: "Doku" }, close: "Schließen" });

    expect(run).toThrow(/messages\/de\.json/);
    expect(run).toThrow(/missing: nav\.docs/);
    expect(run).toThrow(/unknown: nav\.doc\n/);
    expect(run).toThrow(/empty: nav\.tools/);
  });
});

describe("locales", () => {
  it("defaults to English at the root", () => {
    expect(resolveLocale(undefined)).toBe("en");
    expect(localePath("en")).toBe("");
  });

  it("rejects unknown locales", () => {
    expect(() => resolveLocale("xx")).toThrow(/Unknown locale "xx"/);
  });
});

it("translates manifests field by field, with English as the fallback", () => {
  const english = { name: "JWT Debugger", description: "Decode tokens." };
  const messages = { manifests: { tools: { jwt: { description: "Tokens dekodieren." } } } };

  expect(manifestText(messages, "tools", "jwt", english)).toEqual({
    name: "JWT Debugger",
    description: "Tokens dekodieren.",
  });
  expect(manifestText({}, "tools", "jwt", english)).toEqual(english);
});
