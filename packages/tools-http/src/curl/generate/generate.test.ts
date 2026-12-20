import { describe, expect, it } from "vitest";

import { checkJavaScript, checkPython, HAS_PYTHON, output } from "./compile.fixture";
import { type CODE_TARGETS, generateCode } from "./index";
import { pythonValue } from "./python";
import { SAMPLES } from "./samples.fixture";
import { basicToken, jsonBody, mergeHeaders, quoted } from "./shared";

/** Texts that need escapes in some language. */
const TRICKY = [
  "it's",
  '"q"',
  "back\\slash\\",
  "$HOME {$x} ${y}",
  "a\nb\r\nc\td",
  "\u0000\u0007\u001b\u007f",
  "é € 😀",
  "\\n literal",
];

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

  it("writes JSON values for Python", () => {
    expect(pythonValue([true, false, null, 1.5, "a", {}, []])).toMatchInlineSnapshot(`
      "[
          True,
          False,
          None,
          1.5,
          "a",
          {},
          [],
      ]"
    `);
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

describe("Python requests", () => {
  it.each(Object.entries(SAMPLES))("writes %s", (_, request) => {
    expect(generateCode(request, "python")).toMatchSnapshot();
  });

  it.skipIf(!HAS_PYTHON)("writes strings that Python reads back unchanged", () => {
    const code = `import json, sys\nsys.stdout.write(json.dumps([${TRICKY.map(quoted).join(", ")}]))`;
    expect(JSON.parse(output("python3", ["-"], code))).toEqual(TRICKY);
  });

  it.skipIf(!HAS_PYTHON)("writes valid Python", () => {
    expect(checkPython(all("python"))).toBe("");
    expect(checkPython(["def ("])).toContain("SyntaxError");
  });
});
