# @devkit/tools-security

Logic of the security tools. Pure TypeScript that uses only web standards (`TextDecoder`, `Intl`), so it runs in browsers, workers and Node. Functions that read user input return a `Result` from `@devkit/core`.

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
