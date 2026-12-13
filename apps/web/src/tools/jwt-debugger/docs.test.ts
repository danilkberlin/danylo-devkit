import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { decodeJwt, type Jwt, usesSecret, verifySignature } from "@devkit/tools-security";

import { flattenDocs, readDocs } from "@/lib/docs/source";
import { findToolDoc, getSection } from "@/lib/docs/tool-docs";

const pages = flattenDocs(readDocs(join(process.cwd(), "content/docs")));
const page = findToolDoc(pages, "jwt-debugger");
if (!page) throw new Error("The JWT Debugger has no documentation");

const codeBlocks = (section: "Input examples" | "Output examples") =>
  [...getSection(page, section).matchAll(/```\w+\n(.*?)\n```/gs)].map((match) => match[1] ?? "");

const [token = "", secret = ""] = codeBlocks("Input examples");

function decode(input: string): Jwt {
  const result = decodeJwt(input);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

/** Rows of the error table: the input and the message. */
const errors = [...getSection(page, "Error handling").matchAll(/^\| `(.+?)` +\| (.+?) +\|$/gm)].map(
  ([, input = "", message = ""]): [string, string] => [input, message],
);

/** Every `alg` in the table of supported algorithms. */
const algorithms = [
  ...getSection(page, "Supported operations").matchAll(/^\| (`[A-Z]\w+`(?:, `\w+`)*) +\|/gm),
].flatMap(([, names = ""]) => names.replaceAll("`", "").split(", "));

describe("JWT Debugger documentation", () => {
  it("shows the real output for its example", () => {
    const { header, payload } = decode(token);
    expect([header.json, payload.json]).toEqual(codeBlocks("Output examples"));
  });

  it("gives the right secret for its example", async () => {
    expect(await verifySignature(decode(token), { text: secret })).toEqual({
      ok: true,
      value: { verified: true, alg: "HS256" },
      warnings: [],
    });
  });

  it("lists errors and algorithms", () => {
    expect(errors.length).toBeGreaterThan(0);
    expect(algorithms).toHaveLength(14);
  });

  it.each(errors)("shows the real message for %s", (input, message) => {
    expect(decodeJwt(input)).toMatchObject({ ok: false, error: { message } });
  });

  it.each(algorithms)("is right that %s is supported", async (alg) => {
    const jwt = decode(token);
    const result = await verifySignature(
      { ...jwt, header: { ...jwt.header, value: { alg } } },
      { text: "not a public key" },
    );
    // Secrets can be any text; public keys can't, but the algorithm is known.
    expect(result).toMatchObject(
      usesSecret(alg) ? { ok: true } : { ok: false, error: { code: "invalid-key" } },
    );
  });
});
