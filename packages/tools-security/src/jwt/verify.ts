import { err, ok, type Result, type ToolError } from "@devkit/core";

import { fromBase64Url } from "../encoding/base64url";
import { type Algorithm, findAlgorithm, hashLength } from "./algorithms";
import type { Jwt, JwtPart } from "./decode";
import { type KeyData, readPublicKey, readSecret, type SecretEncoding } from "./keys";

/** What a signature covers. A `Jwt` has all of it. */
export interface SignedToken {
  header: Pick<JwtPart, "encoded" | "value">;
  payload: Pick<JwtPart, "encoded">;
  signature: Jwt["signature"];
}

export interface KeyInput {
  /** A shared secret for HS*; otherwise a public key in PEM or JWK, or a JWK set. */
  text: string;
  /** Only for shared secrets. */
  encoding?: SecretEncoding;
}

export interface Verification {
  /** Whether the signature matches. `false` means that the token must not be trusted. */
  verified: boolean;
  alg: string;
}

/**
 * Checks the signature of a token with Web Crypto; the key is never sent anywhere.
 * A signature that doesn't match is a result. Errors mean that it could not be checked.
 */
export async function verifySignature(
  { header, payload, signature }: SignedToken,
  key: KeyInput,
): Promise<Result<Verification>> {
  const { alg, crit, kid } = header.value;
  if (typeof alg !== "string" || alg === "") {
    return err({
      code: "missing-alg",
      message: "The header doesn't name the signature algorithm.",
      hint: "Without “alg”, the signature can't be checked.",
    });
  }
  if (alg.toLowerCase() === "none") {
    return err({
      code: "unsigned-token",
      message: "This token is not signed (alg: none), so there is nothing to verify.",
      hint: "Anyone can write or change it. Servers must not accept it.",
    });
  }
  const algorithm = findAlgorithm(alg);
  if (!algorithm) {
    return err({
      code: "unsupported-algorithm",
      message: `The algorithm “${alg}” is not supported.`,
      hint: "Supported: HS, RS, PS and ES with 256, 384 or 512, and EdDSA with Ed25519.",
    });
  }
  if (crit !== undefined) {
    return err({
      code: "critical-extension",
      message: "The token uses extensions (“crit”) that this tool doesn't know.",
      hint: "Such tokens must be rejected by programs that don't understand the extensions.",
    });
  }
  const signatureBytes = fromBase64Url(signature);
  if (!signatureBytes || signatureBytes.length === 0) {
    return err({
      code: "missing-signature",
      message: "The token has no signature to verify.",
      hint: "It was removed or not copied. Servers must not accept this token.",
    });
  }
  if (key.text.trim() === "") {
    return err({
      code: "empty-key",
      message: algorithm.key === "secret" ? "The secret is missing." : "The public key is missing.",
      hint:
        algorithm.key === "secret"
          ? `${alg} uses the same secret to sign and to verify.`
          : "Paste it as PEM or JWK. Issuers often publish it at a “jwks_uri”.",
    });
  }

  const read =
    algorithm.key === "secret"
      ? readSecret(key.text, key.encoding ?? "text", alg, algorithm)
      : readPublicKey(key.text, alg, algorithm, kid);
  if (!read.ok) return read;

  const { subtle } = crypto as Partial<Crypto>;
  if (!subtle) {
    return err({
      code: "no-web-crypto",
      message: "The browser only checks signatures on secure pages.",
      hint: "Open this page over https or on localhost.",
    });
  }

  let cryptoKey: CryptoKey;
  try {
    cryptoKey = await importKey(subtle, read.value, importParams(algorithm));
  } catch (error) {
    if (error instanceof DOMException && error.name === "NotSupportedError") {
      return err({
        code: "unsupported-by-browser",
        message: `Your browser doesn't support ${alg}.`,
        hint: "Try a current version of Chrome, Firefox or Safari.",
      });
    }
    return err({
      code: "invalid-key",
      message: "The key is damaged or not supported by your browser.",
      hint: "Copy the key again, completely.",
    });
  }

  const verified = await subtle.verify(
    verifyParams(algorithm),
    cryptoKey,
    signatureBytes,
    new TextEncoder().encode(`${header.encoded}.${payload.encoded}`),
  );
  return ok({ verified, alg }, [...read.warnings, ...keyWarnings(cryptoKey, alg)]);
}

function importKey(
  subtle: SubtleCrypto,
  key: KeyData,
  params: ReturnType<typeof importParams>,
): Promise<CryptoKey> {
  return key.format === "jwk"
    ? subtle.importKey("jwk", key.data, params, false, ["verify"])
    : subtle.importKey(key.format, key.data, params, false, ["verify"]);
}

function importParams(algorithm: Algorithm) {
  switch (algorithm.key) {
    case "secret":
      return { name: "HMAC", hash: algorithm.hash };
    case "RSA":
      return { name: algorithm.name, hash: algorithm.hash };
    case "EC":
      return { name: "ECDSA", namedCurve: algorithm.curve };
    case "OKP":
      return { name: "Ed25519" };
  }
}

function verifyParams(algorithm: Algorithm) {
  switch (algorithm.key) {
    case "secret":
      return { name: "HMAC" };
    case "RSA":
      return { name: algorithm.name, saltLength: hashLength(algorithm.hash) };
    case "EC":
      return { name: "ECDSA", hash: algorithm.hash };
    case "OKP":
      return { name: "Ed25519" };
  }
}

function keyWarnings({ algorithm }: CryptoKey, alg: string): ToolError[] {
  const { modulusLength } = algorithm as Partial<RsaHashedKeyAlgorithm>;
  if (modulusLength === undefined || modulusLength >= 2048) return [];
  return [
    {
      code: "weak-key",
      message: `The RSA key has only ${modulusLength} bits.`,
      hint: `${alg} needs at least 2048 bits. Shorter keys can be broken.`,
      severity: "warning",
    },
  ];
}
