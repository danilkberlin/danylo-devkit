# @devkit/tools-security

Logic of the security tools. Pure TypeScript that uses only web standards (`TextDecoder`, `Intl`, Web Crypto), so it runs in browsers, workers and Node. Functions that read user input return a `Result` from `@devkit/core`.

## JWT

```ts
const result = decodeJwt("Bearer eyJ…");
if (result.ok) {
  listClaims(result.value.payload, "payload");
  checkValidity(result.value.payload.value, { now: Date.now(), clockSkew: 60 });
}
```

- **Decoding is not verifying.** `decodeJwt` never checks the signature, and `checkValidity` only looks at `exp` and `nbf`.
- Malformed tokens get an error with a stable `code`, an explanation and a fix hint, e.g. `missing-part`, `invalid-character`, `incomplete-part`, `invalid-json`. Encrypted tokens (JWE) are recognized as `encrypted-token`.
- Unsigned tokens (`alg: none`), removed signatures, duplicate keys and wrong times are warnings.
- `json` keeps numbers and strings exactly as they are in the token. `value` is the parsed object.
- `formatTime` shows the time of a claim in any time zone.

### Signatures

```ts
const checked = await verifySignature(result.value, { text: publicKeyOrSecret });
checked.ok && checked.value.verified; // true only when the signature matches
```

- Algorithms: HS, RS, PS and ES with 256, 384 or 512, and EdDSA with Ed25519 (if the browser supports it).
- Public keys can be PEM (`PUBLIC KEY` or `RSA PUBLIC KEY`), a JWK, or a JWK set, where the key is found by the token's `kid`. Shared secrets can be text, base64 or an `oct` JWK.
- A signature that doesn't match is a result, `verified: false`. An `Err` means that it could not be checked, e.g. `key-mismatch`, `invalid-key`, `unsigned-token`.
- A public key is never accepted as an HMAC secret, so a token forged that way can't look right.
- Short secrets, short RSA keys and private JWKs give warnings.

The tests use the examples of RFC 7515, RFC 7520 and RFC 8037, copied to `test/vectors.ts`.

## UUID

```ts
generateUuids(7, 10); // versions 1, 4 and 7
await nameUuids(NAMESPACES.dns, "www.example.com"); // version 5, one name per line
inspectUuid("{017F22E2-79B0-7CC3-98C4-DC0C0C07398F}"); // version, variant, time, node
```

- Random numbers come only from `crypto.getRandomValues`. At most 1000 UUIDs per call (`MAX_UUIDS`).
- UUIDs of version 7 sort in the order they were made, also within one millisecond and when the clock goes back.
- Version 1 uses a random node instead of the MAC address.
- `formatUuid` writes upper case, no hyphens, braces or a URN. `parseUuid` reads all of them.

## Hashes

```ts
hashText("abc", { algorithms: ["SHA-256", "SHA3-256"] });
await hashBlob(file, { algorithms: ["SHA-512"] }, onProgress);
hashText(body, { algorithms: ["SHA-256"], key: { text: secret, encoding: "text" } }); // HMAC
compareHash("ba7816bf…  download.zip", hashes); // which algorithm matches, if any
```

- Algorithms: MD5, SHA-1, SHA-256, SHA-384, SHA-512, SHA3-256, SHA3-384 and SHA3-512. `isWeakHash` marks the ones that are broken.
- `hashBlob` reads files in pieces, so their size doesn't matter for the memory. It is busy for seconds with large files: call it in a worker.
- The hash functions come from [`@noble/hashes`](https://github.com/paulmillr/noble-hashes) (MIT, audited, no dependencies). Web Crypto can't hash in pieces and has neither MD5 nor, in most browsers, SHA-3.

The tests use the examples of NIST, RFC 1321, RFC 2202 and RFC 4231, copied to `test/hash-vectors.ts`.
