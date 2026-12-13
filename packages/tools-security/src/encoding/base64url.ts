/** Bytes of base64url text without padding, or `null` when it isn't valid. */
export function fromBase64Url(text: string): Uint8Array<ArrayBuffer> | null {
  if (!/^[\w-]*$/.test(text) || text.length % 4 === 1) return null;
  const binary = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

/** Bytes of base64 or base64url, with or without padding and line breaks. */
export function fromAnyBase64(text: string): Uint8Array<ArrayBuffer> | null {
  const compact = text.replaceAll(/\s/g, "").replace(/={1,2}$/, "");
  return fromBase64Url(compact.replaceAll("+", "-").replaceAll("/", "_"));
}

/** Standard base64 text with padding. */
export function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

/** Base64url text without padding, as tokens and keys use it. */
export function toBase64Url(bytes: Uint8Array): string {
  return toBase64(bytes).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}
