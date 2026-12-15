import { parse as dotenv } from "dotenv";
import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { MAX_ENV_LENGTH, parseEnv } from "../index";

function read(text: string) {
  const result = parseEnv(text);
  if (!result.ok) throw new Error(result.error.message);
  return { ...result.value, warnings: result.warnings };
}

/** The variables as dotenv returns them: the last value of every name. */
const valuesOf = (text: string) =>
  Object.fromEntries(read(text).entries.map(({ name, value }) => [name, value]));

const problems = (text: string) =>
  read(text).warnings.map(({ code, line, column }) => [code, line, column]);

const FIXTURES: Record<string, string> = {
  basics: `
BASIC=basic
EMPTY=
SPACES =  around the value   
export EXPORTED=yes
  INDENTED=1
dotted.name-with-dash=ok
URL=https://example.com/?a=b&c=d
JSON={"foo": "bar"}
YAML: like
not a variable
NOT:ONE
=nothing
`,
  quotes: `
SINGLE='single'
DOUBLE="double"
BACKTICK=\`back "and" 'tick'\`
KEPT="  spaces  "
EMPTY_SINGLE=''
INNER='it has "double" quotes'
ESCAPED="say \\"hi\\""
ONLY_ESCAPED="ends with a backslash\\"
NEW_LINE="a\\nb\\rc"
NO_NEW_LINE='a\\nb'
UNQUOTED_NEW_LINE=a\\nb
OPEN="no end
TEXT_AFTER="a" b
TWO="a" and "b"
OPEN_WITH_NEW_LINE="a\\nb
`,
  comments: `
# COMMENTED=1
   # indented
AFTER=value # comment
CLOSE=value#comment
COLOR=#fff
QUOTED="a#b" # comment "with" quotes
QUOTED_CLOSE='a'#comment
OPEN="a#b" c
`,
  multiline: `
KEY="-----BEGIN KEY-----
abc=
# not a comment

-----END KEY-----"
SINGLE='a
B=c'
NEXT=1
BELOW=
"quoted"
NAME_ABOVE
=1
export
SPLIT=2
EMPTY=

LAST:
TEXT=3`,
  references: "HOST=localhost\nURL=http://${HOST}:${PORT:-80}\nRAW='${HOST}'\nESC=\\${HOST}",
  duplicates: "A=1\nB=2\nA=3\n",
};

describe("values", () => {
  it.each(Object.entries(FIXTURES))("are those of dotenv: %s", (_, text) => {
    expect(valuesOf(text)).toEqual(dotenv(text));
    expect(valuesOf(text.replaceAll("\n", "\r\n"))).toEqual(dotenv(text));
    expect(valuesOf(`\uFEFF${text}`)).toEqual(dotenv(text));
  });

  it("are those of dotenv for any text", () => {
    const token = fc.constantFrom(
      ..."A B.c export = : # ' \" ` \\ \\n \\\" \\' $".split(" "),
      ...[" ", "\t", "\n", "\r", "\r\n", "\u2028", "\u00A0", "A=", "\nB=", "export "],
    );
    const text = fc.array(token, { maxLength: 30 }).map((tokens) => tokens.join(""));
    fc.assert(
      fc.property(text, (input) => {
        expect(valuesOf(input)).toEqual(dotenv(input));
      }),
      { numRuns: 20_000 },
    );
  });

  it("can have the names of object properties", () => {
    expect(read("__proto__=1\nconstructor=2").entries.map(({ name }) => name)).toEqual([
      "__proto__",
      "constructor",
    ]);
  });
});

describe("entries", () => {
  it("know how they were written and where", () => {
    expect(read("# first\r\n\r\nexport  A='x'\r\n  B=\"1\r\n2\"\r\nC=3").entries).toMatchObject([
      { name: "A", value: "x", quote: "'", exported: true, references: [], line: 3, column: 9 },
      { name: "B", value: "1\n2", quote: '"', exported: false, references: [], line: 4, column: 3 },
      { name: "C", value: "3", quote: null, exported: false, references: [], line: 6, column: 1 },
    ]);
    expect(read("export\n\n  A=1").entries).toMatchObject([{ line: 3, column: 3 }]);
  });

  it("know where the value is", () => {
    const text = "export A = 'x' # one\nB=\"1\n2\"\nC=\nD=4";
    const values = read(text).entries.map(({ start, end }) => text.slice(start, end));
    expect(values).toEqual([" 'x' # one", '"1\n2"', "", "4"]);
  });

  it.each([
    ["http://${HOST}:${PORT}/${HOST}", ["HOST", "PORT"]],
    ["${A:-${B-x}} ${C:?no} ${D+y}", ["A", "B", "C", "D"]],
    ['"${A}"', ["A"]],
    ["'${A}'", []],
    ["\\${A} $B ${} ${1} ${A B} ${C", []],
  ])("know the references in %s", (value, references) => {
    expect(read(`X=${value}`).entries[0]).toMatchObject({ references });
  });
});

describe("problems", () => {
  it("reports duplicates with their lines", () => {
    const { duplicates } = read("A=1\nB=2\n\nexport A=3\nA='4'\nC=5\nB=2");
    expect(duplicates).toEqual([
      { name: "A", lines: [1, 4, 5] },
      { name: "B", lines: [2, 7] },
    ]);
    expect(problems("A=1\nexport A=2\nA=3")).toEqual([
      ["duplicate", 2, 8],
      ["duplicate", 3, 1],
    ]);
    expect(read("A=1\na=2").duplicates).toEqual([]);
  });

  it.each([
    ["A=1\n  some text\nB=2", "ignored-line", 2, 3],
    ["A B=1", "ignored-line", 1, 1],
    ['A=1\nB="open', "open-quote", 2, 1],
    ["B='a' b", "open-quote", 1, 1],
    ["A=pass#word", "cut-by-comment", 1, 1],
    ["A=#fff", "cut-by-comment", 1, 1],
  ])("warns about %j", (text, code, line, column) => {
    expect(problems(text)).toEqual([[code, line, column]]);
  });

  it.each(["", "\n\n", "# A B", "A=1 # b", "A= # b", "A='a#b'", 'A="a"#b', "A=it's"])(
    "has none in %j",
    (text) => {
      expect(problems(text)).toEqual([]);
    },
  );

  it("never shows values", () => {
    const text = "hunter2 is here\nA=hunter2#x\nA=\"hunter2\nA='hunter2' x";
    const { warnings } = read(text);
    expect(warnings).toHaveLength(6);
    expect(JSON.stringify(warnings)).not.toContain("hunter2");
  });

  it("refuses very large files", () => {
    expect(parseEnv("A".repeat(MAX_ENV_LENGTH + 1))).toMatchObject({
      ok: false,
      error: { code: "too-large" },
    });
  });
});

it.each(["A=1\n", "A='\n", "x \n", 'A="\\"', "\n", "export ", "a", "'\n"])(
  "stays fast with %j repeated",
  (part) => {
    const text = part.repeat(Math.floor(MAX_ENV_LENGTH / part.length));
    const start = performance.now();
    expect(parseEnv(text).ok).toBe(true);
    // Takes less than a second, but several on a busy CI runner. If the time grew with the square
    // of the length, it would be minutes.
    expect(performance.now() - start).toBeLessThan(20_000);
  },
);
