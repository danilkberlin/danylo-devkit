import { describe, expect, it } from "vitest";

import { compareHash, formatHash, HASH_ALGORITHMS, type HashAlgorithm, hashText } from "../index";

function hashesOf(text: string, algorithms: readonly HashAlgorithm[] = HASH_ALGORITHMS) {
  const result = hashText(text, { algorithms });
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

const abc = hashesOf("abc");
const SHA256 = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
const SHA256_BASE64 = "ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0=";

describe("formatHash", () => {
  it("writes hex and base64", () => {
    const [{ bytes } = { bytes: new Uint8Array() }] = hashesOf("abc", ["SHA-256"]);
    expect(formatHash(bytes, "hex")).toBe(SHA256);
    expect(formatHash(bytes, "hexUpper")).toBe(SHA256.toUpperCase());
    expect(formatHash(bytes, "base64")).toBe(SHA256_BASE64);
  });
});

describe("compareHash", () => {
  it.each(abc)("finds $algorithm in every format", ({ algorithm, bytes }) => {
    for (const format of ["hex", "hexUpper", "base64"] as const) {
      expect(compareHash(formatHash(bytes, format), abc)).toEqual({ status: "match", algorithm });
    }
  });

  it.each([
    `  ${SHA256}\n`,
    `${SHA256}  download.zip`,
    `SHA256:${SHA256}`,
    `sha256-${SHA256_BASE64}`,
    SHA256_BASE64.replace("=", ""),
  ])("understands %j", (expected) => {
    expect(compareHash(expected, abc)).toEqual({ status: "match", algorithm: "SHA-256" });
  });

  it("removes a SHA-3 name in front", () => {
    const [hash] = hashesOf("abc", ["SHA3-512"]);
    const text = formatHash(hash?.bytes ?? new Uint8Array(), "base64");
    expect(compareHash(`sha3-512-${text}`, abc)).toMatchObject({ algorithm: "SHA3-512" });
  });

  it("tells a wrong hash from one that was not calculated", () => {
    const wrong = SHA256.replace("b", "c");
    expect(compareHash(wrong, abc)).toEqual({ status: "mismatch" });
    expect(compareHash(wrong, hashesOf("abc", ["MD5"]))).toEqual({
      status: "not-calculated",
      algorithms: ["SHA-256", "SHA3-256"],
    });
  });

  it.each(["", "abc", SHA256.slice(1), SHA256.slice(2), "not a hash"])("rejects %j", (expected) => {
    expect(compareHash(expected, abc)).toEqual({ status: "invalid" });
  });
});
