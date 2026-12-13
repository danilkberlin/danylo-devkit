import { describe, expect, it } from "vitest";

import { decodeJwt, listClaims, toBase64Url } from "../index";

const encode = (text: string) => toBase64Url(new TextEncoder().encode(text));

function claimsOf(payload: string, header = '{"alg":"HS256"}') {
  const result = decodeJwt(`${encode(header)}.${encode(payload)}.c2ln`);
  if (!result.ok) throw new Error(result.error.message);
  return {
    header: listClaims(result.value.header, "header"),
    payload: listClaims(result.value.payload, "payload"),
  };
}

describe("listClaims", () => {
  it.each(["iss", "sub", "aud", "exp", "nbf", "iat", "jti"])("explains %s", (name) => {
    expect(claimsOf(`{"${name}":1}`).payload[0]?.explanation).toBeTruthy();
  });

  it("lists claims in their order, with exact values", () => {
    const { payload } = claimsOf('{"z":1.0,"2":9007199254740993,"1":"a\\"b","aud":["x",{"y":[]}]}');
    expect(payload.map(({ name, text }) => [name, text])).toEqual([
      ["z", "1.0"],
      ["2", "9007199254740993"],
      ["1", 'a"b'],
      ["aud", '[\n  "x",\n  {\n    "y": []\n  }\n]'],
    ]);
  });

  it("marks only numbers as times", () => {
    const { payload } = claimsOf('{"exp":1300819380,"iat":"1300819380","custom":1300819380}');
    expect(payload.map(({ time }) => time)).toEqual([1300819380, undefined, undefined]);
  });

  it("explains header fields, but not unknown or inherited names", () => {
    const { header, payload } = claimsOf(
      '{"alg":"x","toString":1,"app":2}',
      '{"alg":"HS256","kid":"1"}',
    );
    expect(header.every(({ explanation }) => explanation)).toBe(true);
    expect(payload.map(({ explanation }) => explanation)).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
  });

  it("is empty for an empty object", () => {
    expect(claimsOf("{}").payload).toEqual([]);
  });
});
