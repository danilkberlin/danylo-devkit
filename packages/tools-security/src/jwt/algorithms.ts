export type Curve = "P-256" | "P-384" | "P-521" | "Ed25519";

/** How a signature algorithm of RFC 7518, RFC 8037 or RFC 9864 works. */
export type Algorithm =
  | { key: "secret"; hash: HashName }
  | { key: "RSA"; name: "RSASSA-PKCS1-v1_5" | "RSA-PSS"; hash: HashName }
  | { key: "EC"; curve: Curve; hash: HashName }
  | { key: "OKP"; curve: "Ed25519" };

type HashName = "SHA-256" | "SHA-384" | "SHA-512";

const ALGORITHMS: Readonly<Record<string, Algorithm>> = {
  HS256: { key: "secret", hash: "SHA-256" },
  HS384: { key: "secret", hash: "SHA-384" },
  HS512: { key: "secret", hash: "SHA-512" },
  RS256: { key: "RSA", name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
  RS384: { key: "RSA", name: "RSASSA-PKCS1-v1_5", hash: "SHA-384" },
  RS512: { key: "RSA", name: "RSASSA-PKCS1-v1_5", hash: "SHA-512" },
  PS256: { key: "RSA", name: "RSA-PSS", hash: "SHA-256" },
  PS384: { key: "RSA", name: "RSA-PSS", hash: "SHA-384" },
  PS512: { key: "RSA", name: "RSA-PSS", hash: "SHA-512" },
  ES256: { key: "EC", curve: "P-256", hash: "SHA-256" },
  ES384: { key: "EC", curve: "P-384", hash: "SHA-384" },
  ES512: { key: "EC", curve: "P-521", hash: "SHA-512" },
  EdDSA: { key: "OKP", curve: "Ed25519" },
  Ed25519: { key: "OKP", curve: "Ed25519" },
};

/** The algorithm with this `alg` name. Names are case-sensitive. */
export function findAlgorithm(alg: string): Algorithm | undefined {
  return Object.hasOwn(ALGORITHMS, alg) ? ALGORITHMS[alg] : undefined;
}

/** Whether the algorithm uses a shared secret instead of a public key. */
export function usesSecret(alg: unknown): boolean {
  return typeof alg === "string" && findAlgorithm(alg)?.key === "secret";
}

/** Length of the hash in bytes. */
export function hashLength(hash: HashName): number {
  return Number(hash.slice(4)) / 8;
}
