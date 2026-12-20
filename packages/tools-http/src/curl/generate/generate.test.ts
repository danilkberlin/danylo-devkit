import { describe, expect, it } from "vitest";

import { checkJavaScript } from "./compile.fixture";
import { type CODE_TARGETS, generateCode } from "./index";
import { SAMPLES } from "./samples.fixture";
import { basicToken, jsonBody, mergeHeaders } from "./shared";

const all = (target: (typeof CODE_TARGETS)[number]) =>
  Object.values(SAMPLES).map((request) => generateCode(request, target));

describe("shared parts", () => {
  it("joins headers with the same name", () => {
    expect(mergeHeaders(SAMPLES.json)).toEqual([
      { name: "Accept", value: "application/json" },
      { name: "Cookie", value: "a=1; b=2" },
      { name: "Content-Type", value: "application/json" },
    ]);
  });

  it("leaves out the Content-Type of a multipart body", () => {
    const request = {
      ...SAMPLES.multipart,
      headers: [{ name: "content-type", value: "multipart/form-data" }],
    };
    expect(mergeHeaders(request)).toEqual([]);
  });

  it("writes JSON as a value only if it stays the same", () => {
    expect(jsonBody(SAMPLES.json)).not.toBeNull();
    expect(jsonBody(SAMPLES.longNumber)).toBeNull();
    expect(jsonBody(SAMPLES.form)).toBeNull();
  });

  it("encodes Basic credentials as UTF-8", () => {
    expect(basicToken("ada", "s3cr€t")).toBe(Buffer.from("ada:s3cr€t").toString("base64"));
  });
});

describe("fetch", () => {
  it.each(Object.entries(SAMPLES))("writes %s", (_, request) => {
    expect(generateCode(request, "fetch")).toMatchSnapshot();
  });

  it("writes valid JavaScript", () => {
    expect(checkJavaScript(all("fetch"))).toBe("");
  });
});
