import { md5, sha1 } from "@noble/hashes/legacy.js";
import { sha256, sha384, sha512 } from "@noble/hashes/sha2.js";
import { sha3_256, sha3_384, sha3_512 } from "@noble/hashes/sha3.js";

/** In the order they are shown. */
export const HASH_ALGORITHMS = [
  "MD5",
  "SHA-1",
  "SHA-256",
  "SHA-384",
  "SHA-512",
  "SHA3-256",
  "SHA3-384",
  "SHA3-512",
] as const;
export type HashAlgorithm = (typeof HASH_ALGORITHMS)[number];

export const HASH_FUNCTIONS = {
  MD5: md5,
  "SHA-1": sha1,
  "SHA-256": sha256,
  "SHA-384": sha384,
  "SHA-512": sha512,
  "SHA3-256": sha3_256,
  "SHA3-384": sha3_384,
  "SHA3-512": sha3_512,
} as const;

/**
 * Whether files with the same hash can be made on purpose, so that the algorithm must not
 * be used for security.
 */
export function isWeakHash(algorithm: HashAlgorithm): boolean {
  return algorithm === "MD5" || algorithm === "SHA-1";
}
