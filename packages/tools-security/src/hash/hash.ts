import { hmac } from "@noble/hashes/hmac.js";

import { err, ok, type Result } from "@devkit/core";

import { HASH_ALGORITHMS, HASH_FUNCTIONS, type HashAlgorithm } from "./algorithms";
import { type HmacKey, readHmacKey } from "./key";

export interface HashOptions {
  algorithms: readonly HashAlgorithm[];
  /** Calculates HMACs with this key instead of plain hashes. */
  key?: HmacKey;
}

export interface Hash {
  algorithm: HashAlgorithm;
  bytes: Uint8Array;
}

interface Hasher {
  algorithm: HashAlgorithm;
  state: { update: (data: Uint8Array) => unknown; digest: () => Uint8Array };
}

/** Files are read in pieces of this size, so that they never have to fit into memory. */
export const CHUNK_BYTES = 4 * 1024 * 1024;

function createHashers({ algorithms, key }: HashOptions): Result<Hasher[]> {
  if (algorithms.length === 0) {
    return err({
      code: "no-algorithm",
      message: "No algorithm is chosen.",
      hint: "Choose at least one algorithm.",
    });
  }
  const bytes = key && readHmacKey(key);
  if (bytes && !bytes.ok) return bytes;

  return ok(
    HASH_ALGORITHMS.filter((algorithm) => algorithms.includes(algorithm)).map((algorithm) => {
      const fn = HASH_FUNCTIONS[algorithm];
      return { algorithm, state: bytes ? hmac.create(fn, bytes.value) : fn.create() };
    }),
  );
}

const finish = (hashers: readonly Hasher[]): Hash[] =>
  hashers.map(({ algorithm, state }) => ({ algorithm, bytes: state.digest() }));

/** Hashes of a text in UTF-8. */
export function hashText(text: string, options: HashOptions): Result<Hash[]> {
  const hashers = createHashers(options);
  if (!hashers.ok) return hashers;
  const data = new TextEncoder().encode(text);
  for (const { state } of hashers.value) state.update(data);
  return ok(finish(hashers.value));
}

/** Hashes of a file of any size. `onProgress` gets values from 0 to 1. */
export async function hashBlob(
  blob: Blob,
  options: HashOptions,
  onProgress?: (done: number) => void,
): Promise<Result<Hash[]>> {
  const hashers = createHashers(options);
  if (!hashers.ok) return hashers;

  for (let start = 0; start < blob.size; start += CHUNK_BYTES) {
    let data: Uint8Array;
    try {
      data = new Uint8Array(await blob.slice(start, start + CHUNK_BYTES).arrayBuffer());
    } catch {
      return err({
        code: "unreadable-file",
        message: "The file can't be read.",
        hint: "It may have been changed, moved or deleted. Open it again.",
      });
    }
    for (const { state } of hashers.value) state.update(data);
    onProgress?.(Math.min(1, (start + data.length) / blob.size));
  }
  return ok(finish(hashers.value));
}
