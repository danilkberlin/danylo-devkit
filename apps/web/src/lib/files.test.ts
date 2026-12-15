import { describe, expect, it, vi } from "vitest";

import {
  acceptAttribute,
  ENV_FILES,
  isAccepted,
  JSON_FILES,
  MAX_FILE_BYTES,
  readTextFile,
  TEXT_FILES,
} from "./files";

describe("isAccepted", () => {
  it.each([
    ["data.json", "", true],
    ["DATA.JSON", "", true],
    ["data", "application/json", true],
    ["photo.png", "image/png", false],
    ["data.json.zip", "application/zip", false],
  ])("%s with type %j: %s", (name, type, expected) => {
    expect(isAccepted(new File([], name, { type }), JSON_FILES)).toBe(expected);
  });

  it.each([
    [".env", true],
    [".env.local", true],
    [".ENV.production.example", true],
    ["staging.env", true],
    ["env.example", true],
    ["environment.ts", false],
    ["open.envelope", false],
  ])("%s as a .env file: %s", (name, expected) => {
    expect(isAccepted(new File([], name), ENV_FILES)).toBe(expected);
  });

  it("supports wildcard types", () => {
    expect(isAccepted(new File([], "x", { type: "text/html" }), TEXT_FILES)).toBe(true);
    expect(isAccepted(new File([], "x", { type: "texture/x" }), TEXT_FILES)).toBe(false);
  });
});

it("builds the accept attribute", () => {
  expect(acceptAttribute(JSON_FILES)).toBe(".json,application/json");
  expect(acceptAttribute(ENV_FILES)).toBe("");
});

describe("readTextFile", () => {
  it("reads UTF-8 without the byte order mark", async () => {
    const file = new File(["\uFEFFПривіт 👋"], "a.json");

    expect(await readTextFile(file, JSON_FILES)).toEqual({ ok: true, text: "Привіт 👋" });
  });

  it("rejects other file types", async () => {
    expect(await readTextFile(new File([], "a.png"), JSON_FILES)).toEqual({
      ok: false,
      problem: "type",
    });
  });

  it("rejects binary content", async () => {
    const file = new File([new Uint8Array([0xff, 0xfe, 0x00])], "a.json");

    expect(await readTextFile(file, JSON_FILES)).toEqual({ ok: false, problem: "encoding" });
  });

  it("rejects files over the limit without reading them", async () => {
    const file = new File([], "a.json");
    vi.spyOn(file, "size", "get").mockReturnValue(MAX_FILE_BYTES + 1);

    expect(await readTextFile(file, JSON_FILES)).toEqual({ ok: false, problem: "size" });
  });
});
