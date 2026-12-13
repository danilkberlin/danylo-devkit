import { afterEach, describe, expect, it, vi } from "vitest";

import { VECTORS } from "../../test/vectors";
import {
  decodeJwt,
  fromBase64Url,
  type KeyInput,
  type SignedToken,
  toBase64Url,
  usesSecret,
  verifySignature,
} from "../index";

const encode = (text: string) => toBase64Url(new TextEncoder().encode(text));

/** Splits signed content whose payload, unlike that of a JWT, may be any text. */
function parse(jws: string): SignedToken {
  const [header = "", payload = "", signature = ""] = jws.split(".");
  const json = new TextDecoder().decode(fromBase64Url(header) ?? undefined);
  return {
    header: { encoded: header, value: JSON.parse(json) as Record<string, unknown> },
    payload: { encoded: payload },
    signature,
  };
}

/** A token with any header; the signature is garbage. */
const unsigned = (header: object, signature = "c2ln") =>
  parse(`${encode(JSON.stringify(header))}.${encode('{"sub":"1"}')}.${signature}`);

const verify = (token: string | SignedToken, text: string, encoding?: KeyInput["encoding"]) =>
  verifySignature(typeof token === "string" ? parse(token) : token, { text, encoding });

async function errorOf(token: string | SignedToken, key: string, encoding?: "text" | "base64") {
  const result = await verify(token, key, encoding);
  if (result.ok) throw new Error("expected an error");
  expect(result.error.hint).toBeTruthy();
  return result.error;
}

const toPem = (label: string, der: ArrayBuffer) => {
  const base64 = btoa(String.fromCharCode(...new Uint8Array(der)));
  return `-----BEGIN ${label}-----\n${base64.replaceAll(/.{64}/g, "$&\n")}\n-----END ${label}-----\n`;
};

type KeyParams = RsaHashedKeyGenParams | EcKeyGenParams | Algorithm;
type SignParams = Algorithm | RsaPssParams | EcdsaParams;

/** Makes a key pair and a token signed with it. */
async function sign(alg: string, keyParams: KeyParams, signParams: SignParams) {
  const pair = (await crypto.subtle.generateKey(keyParams, true, [
    "sign",
    "verify",
  ])) as CryptoKeyPair;
  const content = `${encode(JSON.stringify({ alg }))}.${encode('{"sub":"1"}')}`;
  const bytes = await crypto.subtle.sign(
    signParams,
    pair.privateKey,
    new TextEncoder().encode(content),
  );
  return {
    token: `${content}.${toBase64Url(new Uint8Array(bytes))}`,
    pem: toPem("PUBLIC KEY", await crypto.subtle.exportKey("spki", pair.publicKey)),
    jwk: await crypto.subtle.exportKey("jwk", pair.publicKey),
    privateJwk: await crypto.subtle.exportKey("jwk", pair.privateKey),
  };
}

const rsa = (name: string, hash: string, modulusLength = 2048): KeyParams => ({
  name,
  hash,
  modulusLength,
  publicExponent: Uint8Array.of(1, 0, 1),
});

const PUBLIC_KEY_ALGORITHMS: [string, KeyParams, SignParams][] = [
  ...[256, 384, 512].flatMap((size): [string, KeyParams, SignParams][] => [
    [`RS${size}`, rsa("RSASSA-PKCS1-v1_5", `SHA-${size}`), { name: "RSASSA-PKCS1-v1_5" }],
    [`PS${size}`, rsa("RSA-PSS", `SHA-${size}`), { name: "RSA-PSS", saltLength: size / 8 }],
    [
      `ES${size}`,
      { name: "ECDSA", namedCurve: size === 512 ? "P-521" : `P-${size}` },
      { name: "ECDSA", hash: `SHA-${size}` },
    ],
  ]),
  ["EdDSA", { name: "Ed25519" }, { name: "Ed25519" }],
  ["Ed25519", { name: "Ed25519" }, { name: "Ed25519" }],
];

const es256 = () =>
  sign("ES256", { name: "ECDSA", namedCurve: "P-256" }, { name: "ECDSA", hash: "SHA-256" });

describe("published examples", () => {
  it.each(VECTORS)("verifies $name", async ({ jwk, jws }) => {
    expect(await verify(jws, JSON.stringify(jwk))).toMatchObject({
      ok: true,
      value: { verified: true },
    });
  });

  it.each(VECTORS)("notices changes of $name", async ({ jwk, jws }) => {
    const token = parse(jws);
    const changes: SignedToken[] = [
      { ...token, payload: { encoded: `${token.payload.encoded}AA` } },
      { ...token, signature: token.signature.replace(/^./, (c) => (c === "A" ? "B" : "A")) },
      { ...token, signature: token.signature.slice(0, -4) },
    ];
    for (const changed of changes) {
      expect(await verify(changed, JSON.stringify(jwk))).toMatchObject({
        ok: true,
        value: { verified: false },
      });
    }
  });
});

describe("public keys", () => {
  it.each(PUBLIC_KEY_ALGORITHMS)("verifies %s with PEM and JWK", async (alg, key, params) => {
    const { token, pem, jwk } = await sign(alg, key, params);
    for (const text of [pem, pem.replaceAll("\n", "\r\n"), JSON.stringify(jwk)]) {
      expect(await verify(token, text)).toEqual({
        ok: true,
        value: { verified: true, alg },
        warnings: [],
      });
    }
  });

  it("reads PKCS #1 keys", async () => {
    const { token, pem } = await sign("RS256", rsa("RSASSA-PKCS1-v1_5", "SHA-256"), {
      name: "RSASSA-PKCS1-v1_5",
    });
    const der = atob(pem.replaceAll(/-----.*?-----|\s/g, ""));
    // The PKCS #1 key is what follows the 24 bytes of the SPKI header.
    const pkcs1 = Uint8Array.from(der.slice(24), (char) => char.charCodeAt(0));
    expect(await verify(token, toPem("RSA PUBLIC KEY", pkcs1.buffer))).toMatchObject({
      value: { verified: true },
    });
  });

  it("uses only the public part of a private JWK, and warns", async () => {
    const { token, privateJwk } = await es256();
    expect(await verify(token, JSON.stringify(privateJwk))).toMatchObject({
      value: { verified: true },
      warnings: [{ code: "private-key" }],
    });
  });

  it("warns about short RSA keys", async () => {
    const name = "RSASSA-PKCS1-v1_5";
    const { token, pem } = await sign("RS256", rsa(name, "SHA-256", 1024), { name });
    expect(await verify(token, pem)).toMatchObject({ warnings: [{ code: "weak-key" }] });
  });

  it("finds the key in a set by its id", async () => {
    const rsaVector = VECTORS[4];
    const ecVector = VECTORS[6];
    if (!rsaVector || !ecVector) throw new Error("missing vectors");
    const { kid } = rsaVector.jwk;
    const other = { ...rsaVector.jwk, kid: "other" };
    const set = (...keys: unknown[]) => JSON.stringify({ keys });

    expect(await verify(rsaVector.jws, set(null, other, rsaVector.jwk))).toMatchObject({
      value: { verified: true },
    });
    expect((await errorOf(rsaVector.jws, set(other))).message).toContain(String(kid));
    expect((await errorOf(rsaVector.jws, set())).code).toBe("key-not-found");

    const { token, jwk } = await es256();
    expect(await verify(token, set(jwk))).toMatchObject({ value: { verified: true } });
    expect((await errorOf(token, set(jwk, jwk))).code).toBe("key-not-found");
  });

  it("rejects keys that don't fit the algorithm", async () => {
    const { pem, jwk } = await es256();
    const json = JSON.stringify(jwk);
    const keys: [string, string][] = [
      ["RS256", pem],
      ["RS256", json],
      ["ES384", pem],
      ["ES384", json],
      ["EdDSA", pem],
      ["ES256", JSON.stringify({ ...jwk, alg: "ES384" })],
      ["ES256", '{"kty":"oct","k":"AA"}'],
      // A public key used as a secret would make forged tokens look right.
      ["HS256", pem],
      ["HS256", json],
    ];
    for (const [alg, key] of keys) {
      expect((await errorOf(unsigned({ alg }), key)).code).toBe("key-mismatch");
    }
    expect((await errorOf(unsigned({ alg: "ES384" }), pem)).message).toBe(
      "ES384 needs a key for P-384, but this is a key for P-256.",
    );
  });

  it.each([
    ["-----BEGIN PRIVATE KEY-----\nAAAA\n-----END PRIVATE KEY-----", "private-key"],
    ["-----BEGIN EC PRIVATE KEY-----\nAAAA\n-----END EC PRIVATE KEY-----", "private-key"],
    ["-----BEGIN CERTIFICATE-----\nAAAA\n-----END CERTIFICATE-----", "certificate"],
    ["-----BEGIN PUBLIC KEY-----\nAAAA\n-----END PUBLIC KEY-----", "invalid-key"],
    ["-----BEGIN PUBLIC KEY-----\nMFkw\n-----END PUBLIC KEY-----", "invalid-key"],
    ["-----BEGIN PUBLIC KEY-----\n*\n-----END PUBLIC KEY-----", "invalid-key"],
    ["-----BEGIN RSA PUBLIC KEY-----\nAAAA\n-----END RSA PUBLIC KEY-----", "key-mismatch"],
    ['{"kty":"EC","crv":"P-256","x":"AA","y":"AA"}', "invalid-key"],
    ['{"kty":"EC","crv":"P-256"}', "invalid-key"],
    ['{"kty":"EC"}', "key-mismatch"],
    ['{"kty":"EC"', "invalid-key"],
    ["{}", "invalid-key"],
    ["my secret", "invalid-key"],
    [" \n", "empty-key"],
  ])("explains the key %j as %s", async (key, code) => {
    expect((await errorOf(unsigned({ alg: "ES256" }), key)).code).toBe(code);
  });
});

describe("shared secrets", () => {
  async function signed(size: number, secret: Uint8Array<ArrayBuffer>) {
    const params = { name: "HMAC", hash: `SHA-${size}` };
    const key = await crypto.subtle.importKey("raw", secret, params, false, ["sign"]);
    const content = `${encode(`{"alg":"HS${size}"}`)}.${encode("{}")}`;
    const bytes = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(content));
    return `${content}.${toBase64Url(new Uint8Array(bytes))}`;
  }
  const text = "a secret with ümlauts and at least sixty-four bytes of content, see?";

  it.each([256, 384, 512])("verifies HS%i with text, base64 and base64url", async (size) => {
    const secret = new TextEncoder().encode(text);
    const token = await signed(size, secret);
    const base64 = btoa(String.fromCharCode(...secret));
    const verified = { ok: true, value: { verified: true }, warnings: [] };

    expect(await verify(token, text)).toMatchObject(verified);
    expect(await verify(token, `${base64}\n`, "base64")).toMatchObject(verified);
    expect(await verify(token, toBase64Url(secret), "base64")).toMatchObject(verified);
    expect(await verify(token, base64)).toMatchObject({ value: { verified: false } });
  });

  it("warns about short secrets and whitespace around them", async () => {
    const token = await signed(256, new TextEncoder().encode("secret"));
    expect(await verify(token, "secret")).toMatchObject({
      value: { verified: true },
      warnings: [{ code: "weak-secret" }],
    });
    expect(await verify(token, "secret\n")).toMatchObject({
      value: { verified: false },
      warnings: [{ code: "secret-whitespace" }, { code: "weak-secret" }],
    });
  });

  it("takes JSON that isn't a key as text", async () => {
    const token = await signed(256, new TextEncoder().encode('{"a":1}'));
    expect(await verify(token, '{"a":1}')).toMatchObject({ value: { verified: true } });
  });

  it("explains secrets it can't read", async () => {
    const token = unsigned({ alg: "HS256" });
    expect((await errorOf(token, "not base64!", "base64")).code).toBe("invalid-key");
    expect((await errorOf(token, "==", "base64")).code).toBe("invalid-key");
    expect((await errorOf(token, '{"kty":"oct"}')).code).toBe("invalid-key");
    expect((await errorOf(token, "")).code).toBe("empty-key");
  });
});

describe("tokens that can't be verified", () => {
  it.each([
    [{}, "missing-alg"],
    [{ alg: "none" }, "unsigned-token"],
    [{ alg: "nOnE" }, "unsigned-token"],
    [{ alg: "hs256" }, "unsupported-algorithm"],
    [{ alg: "ES256K" }, "unsupported-algorithm"],
    [{ alg: "toString" }, "unsupported-algorithm"],
    [{ alg: "HS256", crit: ["b64"], b64: false }, "critical-extension"],
  ])("explains the header %j as %s", async (header, code) => {
    expect((await errorOf(unsigned(header), "secret")).code).toBe(code);
  });

  it("needs a signature", async () => {
    expect((await errorOf(unsigned({ alg: "HS256" }, ""), "secret")).code).toBe(
      "missing-signature",
    );
  });
});

describe("browsers with limits", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("explains pages without Web Crypto and unknown algorithms", async () => {
    const { token, pem } = await es256();
    vi.stubGlobal("crypto", {});
    expect((await errorOf(token, pem)).code).toBe("no-web-crypto");

    const importKey = () => Promise.reject(new DOMException("", "NotSupportedError"));
    vi.stubGlobal("crypto", { subtle: { importKey } });
    expect((await errorOf(token, pem)).code).toBe("unsupported-by-browser");
  });
});

it("accepts what decodeJwt returns", async () => {
  const decoded = decodeJwt(VECTORS[0]?.jws ?? "");
  if (!decoded.ok) throw new Error(decoded.error.message);
  const result = await verifySignature(decoded.value, {
    text: JSON.stringify(VECTORS[0]?.jwk),
  });
  expect(result).toMatchObject({ value: { verified: true, alg: "HS256" } });
});

it("knows which algorithms use a shared secret", () => {
  expect(["HS256", "HS384", "HS512"].every(usesSecret)).toBe(true);
  expect(["RS256", "ES256", "EdDSA", "none", "constructor", undefined].some(usesSecret)).toBe(
    false,
  );
});
