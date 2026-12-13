import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { formatJson, type FormatOptions, MAX_DEPTH, MAX_LENGTH, minifyJson } from "../index";

function format(text: string, options?: FormatOptions): string {
  const result = formatJson(text, options);
  if (!result.ok) throw new Error(`${result.error.code}: ${result.error.message}`);
  return result.value;
}

function minify(text: string, sortKeys = false): string {
  const result = minifyJson(text, { sortKeys });
  if (!result.ok) throw new Error(`${result.error.code}: ${result.error.message}`);
  return result.value;
}

function errorOf(text: string) {
  const result = formatJson(text);
  if (result.ok) throw new Error(`expected an error, got ${result.value}`);
  return result.error;
}

describe("formatJson", () => {
  const compact = '{"a":[1,{"b":null}],"c":"d"}';

  it("indents with two spaces by default", () => {
    expect(format(compact)).toBe(
      '{\n  "a": [\n    1,\n    {\n      "b": null\n    }\n  ],\n  "c": "d"\n}',
    );
  });

  it("indents with four spaces or tabs", () => {
    expect(format("[[1]]", { indent: 4 })).toBe("[\n    [\n        1\n    ]\n]");
    expect(format("[[1]]", { indent: "tab" })).toBe("[\n\t[\n\t\t1\n\t]\n]");
  });

  it.each(["{}", "[]", '""', "0", "true", "false", "null"])("keeps %s as it is", (text) => {
    expect(format(` ${text}\n`)).toBe(text);
    expect(minify(`\t${text}\r\n`)).toBe(text);
  });

  it("keeps empty containers on one line", () => {
    expect(format('{"a":{ },"b":[\n]}')).toBe('{\n  "a": {},\n  "b": []\n}');
  });

  it("gives the same output when run twice", () => {
    expect(format(format(compact))).toBe(format(compact));
  });

  it("skips a byte order mark", () => {
    expect(format("\uFEFF1")).toBe("1");
  });
});

describe("minifyJson", () => {
  it("removes whitespace between tokens but not in strings", () => {
    expect(minify('{ "a b" : [ 1 , 2 ] ,\r\n\t"c" : " d " }')).toBe('{"a b":[1,2],"c":" d "}');
  });
});

describe("exact values", () => {
  it.each([
    "9007199254740993",
    "-123456789012345678901234567890",
    "0.1000000000000000055511151231257827",
    "1.0",
    "1E400",
    "1e-7",
    "-0",
    "-0.0e+10",
  ])("keeps the number %s", (number) => {
    expect(minify(`[${number}]`)).toBe(`[${number}]`);
  });

  it.each([
    String.raw`"\"\\\/\b\f\n\r\t"`,
    String.raw`"\u00e9\uD83D\uDE00"`,
    String.raw`"\ud800"`,
    '"Привіт, 世界 👋"',
    '"a\u2028b\u00a0c\u007f"',
    "\"// not a comment, 'quoted', {[,:]}\"",
  ])("keeps the string %s", (string) => {
    expect(minify(`[${string}]`)).toBe(`[${string}]`);
  });
});

describe("sortKeys", () => {
  it("sorts objects at every level, also in arrays", () => {
    expect(minify('{"b":{"d":1,"c":[{"z":1,"y":2}]},"a":3}', true)).toBe(
      '{"a":3,"b":{"c":[{"y":2,"z":1}],"d":1}}',
    );
  });

  it("keeps the order of arrays and the formatting", () => {
    expect(format('{"b":[3,1,2],"a":{}}', { sortKeys: true })).toBe(
      '{\n  "a": {},\n  "b": [\n    3,\n    1,\n    2\n  ]\n}',
    );
  });

  it("compares decoded keys by code unit", () => {
    expect(minify(String.raw`{"b":1,"\u0061":2,"B":3,"10":4,"9":5,"":6}`, true)).toBe(
      String.raw`{"":6,"10":4,"9":5,"B":3,"\u0061":2,"b":1}`,
    );
  });

  it("keeps duplicate keys in their order", () => {
    expect(minify('{"b":1,"a":1,"b":2,"a":2}', true)).toBe('{"a":1,"a":2,"b":1,"b":2}');
  });

  it("treats __proto__ like any other key", () => {
    expect(minify('{"b":1,"__proto__":{"x":1}}', true)).toBe('{"__proto__":{"x":1},"b":1}');
  });
});

describe("duplicate keys", () => {
  it("warns with the position of the repeated key", () => {
    expect(
      formatJson(String.raw`{"a":1,
  "\u0061":2}`),
    ).toMatchObject({
      ok: true,
      warnings: [{ code: "duplicate-key", severity: "warning", line: 2, column: 3 }],
    });
  });

  it("doesn't mix up different objects", () => {
    expect(formatJson('[{"a":1},{"a":{"a":2}}]')).toMatchObject({ ok: true, warnings: [] });
  });

  it("reports at most 20", () => {
    const result = formatJson(`{${Array.from({ length: 50 }, () => '"a":1').join(",")}}`);

    expect(result).toMatchObject({ ok: true });
    expect(result.ok && result.warnings.length).toBe(20);
  });
});

describe("nesting", () => {
  it(`supports ${MAX_DEPTH} levels`, () => {
    const text = "[".repeat(MAX_DEPTH) + "]".repeat(MAX_DEPTH);

    expect(minify(text)).toBe(text);
    expect(minify(format(text))).toBe(text);
  });

  it("reports deeper input instead of crashing", () => {
    expect(errorOf("[".repeat(100_000))).toMatchObject({ code: "too-deep", column: 1001 });
  });
});

describe("errors", () => {
  // [name, input, code, line, column]
  it.each<[string, string, string, number, number]>([
    ["empty input", "", "empty-input", 1, 1],
    ["only whitespace", " \n ", "empty-input", 2, 2],
    ["trailing comma in an object", '{\n  "a": 1,\n}', "trailing-comma", 2, 9],
    ["trailing comma in an array", "[1, 2, ]", "trailing-comma", 1, 6],
    ["only a comma", "[,]", "extra-comma", 1, 2],
    ["two commas in an array", "[1,,2]", "extra-comma", 1, 4],
    ["two commas in an object", '{"a":1,,"b":2}', "extra-comma", 1, 8],
    ["single-quoted key", "{'a': 1}", "single-quotes", 1, 2],
    ["single-quoted value", "{\"a\": 'b'}", "single-quotes", 1, 7],
    ["backticks", "[`a`]", "single-quotes", 1, 2],
    ["curly quotes", "{“a”: 1}", "smart-quotes", 1, 2],
    ["unquoted key", '{\r\n  name: "x"}', "unquoted-key", 2, 3],
    ["numeric key", "{1: 2}", "unquoted-key", 1, 2],
    ["line comment", "{\n  // hi\n}", "comment", 2, 3],
    ["block comment after a value", "[1 /* one */]", "comment", 1, 4],
    ["hash comment", "# hi\n{}", "comment", 1, 1],
    ["comment after the end", "{} // done", "comment", 1, 4],
    ["NaN", '{"a": NaN}', "not-finite", 1, 7],
    ["Infinity", "[Infinity]", "not-finite", 1, 2],
    ["-Infinity", "[-Infinity]", "not-finite", 1, 2],
    ["undefined", '{"a": undefined}', "undefined", 1, 7],
    ["Python True", "[True]", "wrong-literal", 1, 2],
    ["Python None", "[None]", "wrong-literal", 1, 2],
    ["unquoted text", '{"a": hello world}', "unquoted-string", 1, 7],
    ["inherited property name", "[constructor]", "unquoted-string", 1, 2],
    ["text that starts like a literal", "[nullable]", "unquoted-string", 1, 2],
    ["leading zero", "[007]", "invalid-number", 1, 2],
    ["plus sign", "[+1]", "invalid-number", 1, 2],
    ["no digit before the point", "[.5]", "invalid-number", 1, 2],
    ["no digit after the point", "[5.]", "invalid-number", 1, 2],
    ["hexadecimal", "[0xFF]", "invalid-number", 1, 2],
    ["empty exponent", "[1e]", "invalid-number", 1, 2],
    ["underscores", "[1_000]", "invalid-number", 1, 2],
    ["date", "[2026-12-11]", "invalid-number", 1, 2],
    ["lone minus", "[-]", "unexpected-character", 1, 2],
    ["missing closing quote", '{"a": "b\n}', "unterminated-string", 1, 7],
    ["string cut off", '["abc', "unterminated-string", 1, 2],
    ["backslash at the end", '["abc\\', "unterminated-string", 1, 6],
    ["tab in a string", '["a\tb"]', "control-character", 1, 4],
    ["control character in a string", '["a\u0001b"]', "control-character", 1, 4],
    ["invalid escape", '["C:\\dir"]', "invalid-escape", 1, 5],
    ["short unicode escape", '["\\u12"]', "invalid-escape", 1, 3],
    ["missing comma in an array", "[1 2]", "missing-comma", 1, 4],
    ["missing comma in an object", '{"a":1\n"b":2}', "missing-comma", 2, 1],
    ["missing comma before a single quote", "[1 'a']", "missing-comma", 1, 4],
    ["semicolon", "[1; 2]", "missing-comma", 1, 3],
    ["missing colon", '{"a" 1}', "missing-colon", 1, 6],
    ["equals sign", '{"a" = 1}', "missing-colon", 1, 6],
    ["missing value", '{"a": }', "missing-value", 1, 7],
    ["two colons", '{"a":: 1}', "missing-value", 1, 6],
    ["non-breaking space", '{\u00a0"a": 1}', "invalid-whitespace", 1, 2],
    ["bracket as a key", '{["a"]}', "expected-key", 1, 2],
    ["object closed with ]", '{"a": 1]', "mismatched-bracket", 1, 8],
    ["array closed with }", "[1}", "mismatched-bracket", 1, 3],
    ["extra closing bracket", "{}}", "mismatched-bracket", 1, 3],
    ["unclosed object", '{"a": 1', "unclosed-bracket", 1, 8],
    ["unclosed array after a comma", "[1,", "unclosed-bracket", 1, 4],
    ["cut off before a key", "{", "unexpected-end", 1, 2],
    ["cut off before a colon", '{"a"', "unexpected-end", 1, 5],
    ["cut off before a value", '{"a":', "unexpected-end", 1, 6],
    ["JSON Lines", '{"a":1}\n{"a":2}', "extra-content", 2, 1],
    ["text after the end", "{} done", "extra-content", 1, 4],
    ["symbol as a value", "[@]", "unexpected-character", 1, 2],
  ])("explains: %s", (_name, text, code, line, column) => {
    const error = errorOf(text);

    expect(error).toMatchObject({ code, line, column, severity: "error" });
    expect(error.message).not.toBe("");
    expect(error.hint).toBeTruthy();
    expect(minifyJson(text)).toEqual({ ok: false, error });
  });

  it("says how to fix it", () => {
    expect(errorOf("{name: 1}").hint).toBe('Write "name".');
    expect(errorOf("[True]").hint).toBe("Write true in lower case.");
    expect(errorOf("[007]").hint).toBe("Remove the leading zeros, or use a string to keep them.");
    expect(errorOf('{"a": [1, 2}').hint).toBe("Close the array with ] first.");
  });

  it("says where an unclosed bracket was opened", () => {
    expect(errorOf('{\n  "a": [1').message).toBe("The array from line 2, column 8 is not closed.");
  });

  it("keeps messages short for huge broken input", () => {
    expect(errorOf(`[${"0".repeat(100_000)}]`).message.length).toBeLessThan(100);
    expect(errorOf(`[${"x".repeat(100_000)}]`).message.length).toBeLessThan(200);
  });
});

describe("compared with JSON.parse", () => {
  const json = fc.json({ maxDepth: 5 });

  it("formatting and minifying never change the data", () => {
    fc.assert(
      fc.property(json, fc.constantFrom<FormatOptions["indent"]>(2, 4, "tab"), (text, indent) => {
        const expected: unknown = JSON.parse(text);
        expect(JSON.parse(format(text, { indent }))).toEqual(expected);
        expect(JSON.parse(format(text, { indent, sortKeys: true }))).toEqual(expected);
        expect(JSON.parse(minify(text))).toEqual(expected);
      }),
    );
  });

  it("formats like JSON.stringify", () => {
    fc.assert(
      fc.property(fc.jsonValue({ maxDepth: 5 }), (value) => {
        const text = JSON.stringify(value);
        expect(format(text)).toBe(JSON.stringify(value, null, 2));
        expect(minify(text)).toBe(text);
      }),
    );
  });

  it("accepts and rejects the same input", () => {
    const token = fc.constantFrom(
      ..."{}[],:\"' \n\\-+.0123eE/#".split(""),
      "true",
      "null",
      '"a"',
      '"b":',
      "1.5",
      "\u00a0",
    );
    fc.assert(
      fc.property(fc.array(token, { maxLength: 12 }), (tokens) => {
        const text = tokens.join("");
        let valid = true;
        try {
          JSON.parse(text);
        } catch {
          valid = false;
        }
        expect(formatJson(text).ok, text).toBe(valid);
      }),
      { numRuns: 5000 },
    );
  });
});

describe("large inputs", () => {
  it("reports progress", () => {
    const reports: number[] = [];
    const text = `[${"1234567890,".repeat(50_000)}0]`;
    format(text, { onProgress: (done) => reports.push(done) });

    expect(reports).toHaveLength(5);
    expect(reports).toEqual(reports.toSorted((a, b) => a - b));
    expect(reports.every((done) => done > 0 && done < 1)).toBe(true);
  });

  it("rejects inputs over the limit", () => {
    expect(errorOf(" ".repeat(MAX_LENGTH + 1))).toMatchObject({
      code: "too-large",
      message: "The JSON is larger than 50 MB.",
    });
  });
});
