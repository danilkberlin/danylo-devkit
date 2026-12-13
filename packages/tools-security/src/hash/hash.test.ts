import { createHash } from "node:crypto";

import fc from "fast-check";
import { describe, expect, it, vi } from "vitest";

import { HASH_VECTORS } from "../../test/hash-vectors";
import { toHex } from "../encoding/hex";
import { HASH_ALGORITHMS, hashBlob, hashText, type HmacKey, isWeakHash } from "../index";
import { CHUNK_BYTES } from "./hash";

const all = { algorithms: HASH_ALGORITHMS };

/** The hashes in hex, by algorithm. */
function toRecord(result: ReturnType<typeof hashText>) {
  if (!result.ok) throw new Error(result.error.message);
  return Object.fromEntries(result.value.map(({ algorithm, bytes }) => [algorithm, toHex(bytes)]));
}

describe("hashText and hashBlob", () => {
  it.each(HASH_VECTORS)("match the published values: $name", async ({ text, key, hashes }) => {
    expect(toRecord(hashText(text, { ...all, key }))).toEqual(hashes);
    expect(toRecord(await hashBlob(new Blob([text]), { ...all, key }))).toEqual(hashes);
  });

  it("match the one million letters of NIST", () => {
    const options = { algorithms: ["SHA-1", "SHA-256"] } as const;
    expect(toRecord(hashText("a".repeat(1_000_000), options))).toEqual({
      "SHA-1": "34aa973cd4c4daa4f61eeb2bdbad27316534016f",
      "SHA-256": "cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0",
    });
  });

  it("use UTF-8", () => {
    fc.assert(
      fc.property(fc.string({ unit: "grapheme" }), (text) => {
        expect(toRecord(hashText(text, { algorithms: ["SHA3-256"] }))).toEqual({
          "SHA3-256": createHash("sha3-256").update(text).digest("hex"),
        });
      }),
    );
  });

  it("return only the chosen algorithms, in the usual order", () => {
    const result = hashText("", { algorithms: ["SHA-512", "MD5"] });
    expect(result).toMatchObject({ value: [{ algorithm: "MD5" }, { algorithm: "SHA-512" }] });
    expect(hashText("", { algorithms: [] })).toMatchObject({ error: { code: "no-algorithm" } });
  });
});

describe("hashBlob", () => {
  it("reads large files in pieces and reports progress", async () => {
    const data = new Uint8Array(CHUNK_BYTES * 2 + 5).fill(7);
    const onProgress = vi.fn();
    const result = await hashBlob(new Blob([data]), { algorithms: ["SHA-256"] }, onProgress);

    expect(toRecord(result)).toEqual({
      "SHA-256": createHash("sha256").update(data).digest("hex"),
    });
    const steps = onProgress.mock.calls.map(([done]) => done as number);
    expect(steps).toHaveLength(3);
    expect(steps[0]).toBeCloseTo(0.5, 2);
    expect(steps.at(-1)).toBe(1);
  });

  it("explains a file that can't be read anymore", async () => {
    const blob = new Blob(["abc"]);
    vi.spyOn(blob, "slice").mockReturnValue({
      arrayBuffer: () => Promise.reject(new DOMException("Gone", "NotReadableError")),
    } as unknown as Blob);
    expect(await hashBlob(blob, all)).toMatchObject({ error: { code: "unreadable-file" } });
  });

  it("checks the key first", async () => {
    const key: HmacKey = { text: "", encoding: "text" };
    expect(await hashBlob(new Blob(["abc"]), { ...all, key })).toMatchObject({
      error: { code: "invalid-key" },
    });
  });
});

describe("HMAC keys", () => {
  const hmac = (key: HmacKey) => hashText("abc", { algorithms: ["SHA-256"], key });

  it("can be text, hex or base64", () => {
    const expected = hmac({ text: "Jefe", encoding: "text" });
    expect(expected.ok).toBe(true);
    expect(hmac({ text: "4a 65 66 65", encoding: "hex" })).toEqual(expected);
    expect(hmac({ text: "SmVmZQ==", encoding: "base64" })).toEqual(expected);
    expect(hmac({ text: "SmVmZQ", encoding: "base64" })).toEqual(expected);
  });

  it.each<[HmacKey, string]>([
    [{ text: "", encoding: "text" }, "The key is empty."],
    [{ text: " ", encoding: "hex" }, "The key is empty."],
    [{ text: "abc", encoding: "hex" }, "The key is not valid hex."],
    [{ text: "a*c", encoding: "base64" }, "The key is not valid base64."],
  ])("explains the key %j", (key, message) => {
    expect(hmac(key)).toMatchObject({ ok: false, error: { message } });
  });
});

it("marks MD5 and SHA-1 as weak", () => {
  expect(HASH_ALGORITHMS.filter(isWeakHash)).toEqual(["MD5", "SHA-1"]);
});
