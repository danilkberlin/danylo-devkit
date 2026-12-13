import { err, ok, type Result, type ToolError } from "@devkit/core";

import { fromBase64Url } from "../encoding/base64url";
import { keyObjectIds, wrapRsaKey } from "../encoding/der";
import { type Algorithm, hashLength } from "./algorithms";

/** How the text of a shared secret becomes bytes. */
export type SecretEncoding = "text" | "base64";

/** Key material that fits the algorithm, ready for `crypto.subtle.importKey`. */
export type KeyData =
  | { format: "raw"; data: Uint8Array<ArrayBuffer> }
  | { format: "spki"; data: Uint8Array<ArrayBuffer> }
  | { format: "jwk"; data: JsonWebKey };

type Jwk = Readonly<Record<string, unknown>>;

const PEM = /-----BEGIN ([A-Z0-9 ]+)-----([^-]*)-----END \1-----/;

const invalidKey = (message: string, hint: string) => err({ code: "invalid-key", message, hint });

const mismatch = (alg: string, expected: string, found: string) =>
  err({
    code: "key-mismatch",
    message: `${alg} needs ${expected}, but this is ${found}.`,
    hint: "Use the key that belongs to the token, or check who made the token.",
  });

/** Bytes of base64 or base64url, with or without padding and line breaks. */
function fromAnyBase64(text: string): Uint8Array<ArrayBuffer> | null {
  const compact = text.replaceAll(/\s/g, "").replace(/={1,2}$/, "");
  return fromBase64Url(compact.replaceAll("+", "-").replaceAll("/", "_"));
}

function parseObject(text: string): Jwk | null {
  if (!text.trimStart().startsWith("{")) return null;
  try {
    return JSON.parse(text) as Jwk;
  } catch {
    return null;
  }
}

/** A JWK, or the one of a key set (JWKS) that has the token's key id. */
function findJwk(text: string, kid: unknown): Result<Jwk> | null {
  const parsed = parseObject(text);
  if (!parsed) return null;
  if (!Array.isArray(parsed.keys)) return typeof parsed.kty === "string" ? ok(parsed) : null;

  const keys = (parsed.keys as unknown[]).filter(
    (key): key is Jwk => typeof key === "object" && key !== null,
  );
  const found = keys.find((key) => kid !== undefined && key.kid === kid);
  const [only] = keys;
  if (found) return ok(found);
  if (only && keys.length === 1 && (kid === undefined || only.kid === undefined)) return ok(only);
  return err({
    code: "key-not-found",
    message:
      typeof kid === "string"
        ? `The key set has no key with the id “${kid}”.`
        : "The token doesn't say which key of the set to use.",
    hint: "Paste the key you want to check with. Issuers replace their keys from time to time.",
  });
}

/** Reads a shared secret for an HMAC algorithm. */
export function readSecret(
  text: string,
  encoding: SecretEncoding,
  alg: string,
  { hash }: Extract<Algorithm, { key: "secret" }>,
): Result<KeyData> {
  // Checking HMAC with a public key as the secret is a known attack on careless servers.
  if (PEM.test(text)) return mismatch(alg, "a shared secret", "a PEM key or certificate");

  let bytes: Uint8Array<ArrayBuffer> | null;
  const warnings: ToolError[] = [];
  const jwk = findJwk(text, undefined);
  if (jwk) {
    if (!jwk.ok) return jwk;
    if (jwk.value.kty !== "oct") {
      return mismatch(alg, "a shared secret", `a JWK of type ${String(jwk.value.kty)}`);
    }
    bytes = typeof jwk.value.k === "string" ? fromBase64Url(jwk.value.k) : null;
    if (!bytes) return invalidKey("The JWK has no usable secret in “k”.", "Copy the JWK again.");
  } else if (encoding === "base64") {
    bytes = fromAnyBase64(text);
    if (!bytes) {
      return invalidKey("The secret is not valid base64.", "If it is normal text, choose Text.");
    }
  } else {
    bytes = new TextEncoder().encode(text);
    if (text !== text.trim()) {
      warnings.push({
        code: "secret-whitespace",
        message: "The secret starts or ends with a space or line break.",
        hint: "It counts as a part of the secret. Remove it if it was copied by accident.",
        severity: "warning",
      });
    }
  }
  if (bytes.length === 0) return invalidKey("The secret is empty.", "Enter the shared secret.");

  if (bytes.length < hashLength(hash)) {
    warnings.push({
      code: "weak-secret",
      message: `The secret is too short for ${alg}: ${bytes.length} of at least ${hashLength(hash)} bytes.`,
      hint: "Short secrets can be guessed from a single token. Use a long random one.",
      severity: "warning",
    });
  }
  return ok({ format: "raw", data: bytes }, warnings);
}

/** Object ids of public keys and curves in DER, see RFC 3279, 5480 and 8410. */
const KEY_TYPES: Readonly<Record<string, string>> = {
  "2a864886f70d010101": "RSA",
  "2a864886f70d01010a": "RSA",
  "2a8648ce3d0201": "EC",
  "2b6570": "OKP",
  "2b6571": "OKP",
};
const CURVES: Readonly<Record<string, string>> = {
  "2a8648ce3d030107": "P-256",
  "2b81040022": "P-384",
  "2b81040023": "P-521",
  "2b8104000a": "secp256k1",
  "2b6570": "Ed25519",
  "2b6571": "Ed448",
};

type PublicAlgorithm = Exclude<Algorithm, { key: "secret" }>;

const describeKey = (type: string, curve?: string) =>
  type === "RSA" ? "an RSA key" : `a key for ${curve ?? "an unknown curve"}`;

/** An error when the key is of another type or curve than the algorithm needs. */
function checkType(algorithm: PublicAlgorithm, alg: string, type: string, curve?: string) {
  const wanted = algorithm.key === "RSA" ? undefined : algorithm.curve;
  if (type === algorithm.key && (type === "RSA" || curve === wanted)) return null;
  return mismatch(alg, describeKey(algorithm.key, wanted), describeKey(type, curve));
}

/** Reads a public key in PEM or JWK, or a JWK set, for the algorithm of the token. */
export function readPublicKey(
  text: string,
  alg: string,
  algorithm: PublicAlgorithm,
  kid: unknown,
): Result<KeyData> {
  const pem = PEM.exec(text);
  if (pem) return readPem(pem[1] ?? "", pem[2] ?? "", alg, algorithm);

  const jwk = findJwk(text, kid);
  if (jwk) return jwk.ok ? readJwk(jwk.value, alg, algorithm) : jwk;

  return invalidKey(
    `${alg} needs a public key in PEM or JWK format.`,
    "PEM starts with -----BEGIN PUBLIC KEY-----. A JWK is a JSON object with “kty”.",
  );
}

function readPem(
  label: string,
  body: string,
  alg: string,
  algorithm: PublicAlgorithm,
): Result<KeyData> {
  if (label.endsWith("PRIVATE KEY")) {
    return err({
      code: "private-key",
      message: "This is a private key. Signatures are checked with the public key.",
      hint: "Get the public key with: openssl pkey -in private.pem -pubout",
    });
  }
  if (label === "CERTIFICATE") {
    return err({
      code: "certificate",
      message: "This is a certificate, not a public key.",
      hint: "Get its public key with: openssl x509 -in cert.pem -pubkey -noout",
    });
  }
  const bytes = fromAnyBase64(body);
  const data = bytes && label === "RSA PUBLIC KEY" ? wrapRsaKey(bytes) : bytes;
  const [typeId = "", curveId = typeId] = (data && keyObjectIds(data)) ?? [];
  const type = KEY_TYPES[typeId];
  if (!data || !type) {
    return invalidKey("The PEM key can't be read.", "Copy it again, with the BEGIN and END lines.");
  }
  return checkType(algorithm, alg, type, CURVES[curveId]) ?? ok({ format: "spki", data });
}

function readJwk(jwk: Jwk, alg: string, algorithm: PublicAlgorithm): Result<KeyData> {
  if (jwk.kty === "oct") return mismatch(alg, "a public key", "a shared secret");
  const curve = typeof jwk.crv === "string" ? jwk.crv : undefined;
  const wrong = checkType(algorithm, alg, String(jwk.kty), curve);
  if (wrong) return wrong;
  if (typeof jwk.alg === "string" && jwk.alg !== alg && algorithm.key !== "OKP") {
    return mismatch(alg, `a key for ${alg}`, `a key for ${jwk.alg}`);
  }

  const warnings: ToolError[] = [];
  if (jwk.d !== undefined) {
    warnings.push({
      code: "private-key",
      message: "This JWK contains a private key. Only its public part was used.",
      hint: "Checking a signature never needs the private key. Keep it secret.",
      severity: "warning",
    });
  }
  // Only the public numbers: fields such as `key_ops` could make the import fail.
  const names = { RSA: ["n", "e"], EC: ["crv", "x", "y"], OKP: ["crv", "x"] }[algorithm.key];
  const data: JsonWebKey = Object.fromEntries(
    ["kty", ...names].map((name) => [name, jwk[name]] as const),
  );
  return ok({ format: "jwk", data }, warnings);
}
