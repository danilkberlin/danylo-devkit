import { describe, expect, it } from "vitest";

import {
  checkJavaScript,
  checkPhp,
  checkPython,
  compileJava,
  HAS_GO,
  HAS_JAVA,
  HAS_PHP,
  HAS_PYTHON,
  output,
  runGo,
  runJava,
  vetGo,
} from "./compile.fixture";
import { goString } from "./go";
import { type CODE_TARGETS, generateCode } from "./index";
import { javaString } from "./java";
import { phpString, phpValue } from "./php";
import { pythonValue } from "./python";
import { SAMPLES } from "./samples.fixture";
import { basicToken, jsonBody, mergeHeaders, quoted, wellFormed } from "./shared";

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

/** A cold build cache makes go vet and javac take far longer than other tests on CI. */
const COMPILER_TIMEOUT = 180_000;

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

  it("writes JSON values for Python and PHP", () => {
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
    expect(phpValue({ a: [1, { "0": "x" }], e: {} })).toMatchInlineSnapshot(`
      "[
          'a' => [
              1,
              (object) [
                  '0' => 'x',
              ],
          ],
          'e' => new \\stdClass(),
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

  it.skipIf(!HAS_PYTHON)(
    "writes strings that Python reads back unchanged",
    () => {
      const code = `import json, sys\nsys.stdout.write(json.dumps([${TRICKY.map(quoted).join(", ")}]))`;
      expect(JSON.parse(output("python3", ["-"], code))).toEqual(TRICKY);
    },
    COMPILER_TIMEOUT,
  );

  it.skipIf(!HAS_PYTHON)(
    "writes valid Python",
    () => {
      expect(checkPython(all("python"))).toBe("");
      expect(checkPython(["def ("])).toContain("SyntaxError");
    },
    COMPILER_TIMEOUT,
  );
});

describe("PHP Guzzle", () => {
  it.each(Object.entries(SAMPLES))("writes %s", (_, request) => {
    expect(generateCode(request, "php")).toMatchSnapshot();
  });

  it.skipIf(!HAS_PHP)(
    "writes strings that PHP reads back unchanged",
    () => {
      const code = `<?php echo json_encode([${TRICKY.map(phpString).join(", ")}]);`;
      expect(JSON.parse(output("php", [], code))).toEqual(TRICKY);
    },
    COMPILER_TIMEOUT,
  );

  it.skipIf(!HAS_PHP)(
    "writes valid PHP",
    () => {
      expect(checkPhp(all("php"))).toBe("");
      expect(checkPhp(["<?php class {"])).toContain("syntax error");
    },
    COMPILER_TIMEOUT,
  );
});

describe("Go net/http", () => {
  it.each(Object.entries(SAMPLES))("writes %s", (_, request) => {
    expect(generateCode(request, "go")).toMatchSnapshot();
  });

  it("writes JSON in a raw string, and other texts with escapes", () => {
    expect(goString('{"a":1}')).toBe('`{"a":1}`');
    expect(goString("a\nb")).toBe('"a\\nb"');
    expect(goString("`")).toBe('"`"');
    expect(goString("\ud800")).toBe('"\ufffd"');
  });

  it.skipIf(!HAS_GO)(
    "writes strings that Go reads back unchanged",
    () => {
      const texts = TRICKY.map(wellFormed);
      const code = `package main\n\nimport (\n\t"encoding/json"\n\t"os"\n)\n\nfunc main() {\n\tjson.NewEncoder(os.Stdout).Encode([]string{${texts.map(goString).join(", ")}})\n}\n`;
      expect(JSON.parse(runGo(code))).toEqual(texts);
    },
    COMPILER_TIMEOUT,
  );

  it.skipIf(!HAS_GO)(
    "writes code that passes go vet and gofmt",
    () => {
      expect(vetGo(all("go"))).toBe("");
      expect(vetGo(["package main\n\nfunc main() { fmt.Println() }\n"])).not.toBe("");
    },
    COMPILER_TIMEOUT,
  );
});

describe("Java HttpClient", () => {
  it.each(Object.entries(SAMPLES))("writes %s", (_, request) => {
    expect(generateCode(request, "java")).toMatchSnapshot();
  });

  it("escapes control characters and halves of emoji", () => {
    expect(javaString('a"\\\n\u0001😀\ud800')).toBe(String.raw`"a\"\\\n\001😀\ud800"`);
  });

  it.skipIf(!HAS_JAVA)(
    "writes strings that Java reads back unchanged",
    () => {
      // The code units of each text, one text per line: no encoding can change them.
      const code = `public class Main { public static void main(String[] args) { for (String text : new String[] {${TRICKY.map(javaString).join(", ")}}) System.out.println(text.chars().mapToObj(Integer::toString).reduce("", (a, b) -> a + b + ",")); } }`;
      const units = TRICKY.map((text) =>
        Array.from({ length: text.length }, (_, i) => `${text.charCodeAt(i)},`).join(""),
      );
      expect(runJava(code).trimEnd().split("\n")).toEqual(units);
    },
    COMPILER_TIMEOUT,
  );

  it.skipIf(!HAS_JAVA)(
    "writes code that compiles for Java 11",
    () => {
      expect(compileJava(all("java"))).toBe("");
      expect(compileJava(["public class Main { void x( }"])).not.toBe("");
    },
    COMPILER_TIMEOUT,
  );
});
