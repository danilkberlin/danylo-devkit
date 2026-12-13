import { fromAnyBase64, toBase64 } from "../encoding/base64url";
import { fromHex, toHex } from "../encoding/hex";
import { HASH_ALGORITHMS, HASH_FUNCTIONS, type HashAlgorithm } from "./algorithms";
import type { Hash } from "./hash";

export const HASH_FORMATS = ["hex", "hexUpper", "base64"] as const;
export type HashFormat = (typeof HASH_FORMATS)[number];

export function formatHash(bytes: Uint8Array, format: HashFormat): string {
  if (format === "base64") return toBase64(bytes);
  const hex = toHex(bytes);
  return format === "hexUpper" ? hex.toUpperCase() : hex;
}

/** The outcome of comparing an expected hash with calculated ones. */
export type HashComparison =
  | { status: "match"; algorithm: HashAlgorithm }
  | { status: "mismatch" }
  /** It can only be from algorithms that were not calculated. */
  | { status: "not-calculated"; algorithms: HashAlgorithm[] }
  /** It isn't a hash of a known length, e.g. because a part is missing. */
  | { status: "invalid" };

/** Algorithm names that programs put in front of a hash, e.g. `sha256-` or `SHA256:`. */
const PREFIX = /^(?:md5|sha-?[\d-]*\d)[-:]/i;

/**
 * Looks for an expected hash among calculated ones. It may be hex or base64, with an
 * algorithm in front or a file name behind it, like in the output of `sha256sum`.
 */
export function compareHash(expected: string, hashes: readonly Hash[]): HashComparison {
  const [first = ""] = expected.trim().split(/\s+/);
  const text = first.replace(PREFIX, "");
  // Hex first: the hex of SHA-256 would also be base64, with the length of SHA-384.
  const bytes = fromHex(text) ?? fromAnyBase64(text);
  const algorithms = HASH_ALGORITHMS.filter(
    (algorithm) => HASH_FUNCTIONS[algorithm].outputLen === bytes?.length,
  );
  if (!bytes || algorithms.length === 0) return { status: "invalid" };

  const hex = toHex(bytes);
  const match = hashes.find((hash) => toHex(hash.bytes) === hex);
  if (match) return { status: "match", algorithm: match.algorithm };
  return hashes.some(({ algorithm }) => algorithms.includes(algorithm))
    ? { status: "mismatch" }
    : { status: "not-calculated", algorithms };
}
