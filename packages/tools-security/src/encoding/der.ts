/** The few pieces of DER (ASN.1) that public keys need. */

const SEQUENCE = 0x30;
const OBJECT_ID = 0x06;

interface Element {
  tag: number;
  content: Uint8Array;
}

/** The element at the start of the bytes, or `null` when they are damaged. */
function readElement(bytes: Uint8Array): Element | null {
  const [tag, first] = bytes;
  if (tag === undefined || first === undefined) return null;
  let start = 2;
  let length = first;
  if (first >= 0x80) {
    // The long form: the number of length bytes, then the length.
    start += first - 0x80;
    length = bytes.subarray(2, start).reduce((sum, byte) => sum * 256 + byte, 0);
  }
  if (bytes.length < start + length) return null;
  return { tag, content: bytes.subarray(start, start + length) };
}

/**
 * The object ids that say what a public key (SubjectPublicKeyInfo) is, in hex: the kind of
 * key, then the curve if there is one. `null` when the bytes are something else.
 */
export function keyObjectIds(spki: Uint8Array): string[] | null {
  const outer = readElement(spki);
  if (outer?.tag !== SEQUENCE) return null;
  const algorithm = readElement(outer.content);
  if (algorithm?.tag !== SEQUENCE) return null;

  const ids: string[] = [];
  let rest = algorithm.content;
  for (;;) {
    const element = readElement(rest);
    if (element?.tag !== OBJECT_ID) break;
    ids.push(Array.from(element.content, (byte) => byte.toString(16).padStart(2, "0")).join(""));
    rest = rest.subarray(2 + element.content.length);
  }
  return ids.length > 0 ? ids : null;
}

function element(tag: number, content: readonly number[]): number[] {
  const { length } = content;
  if (length < 0x80) return [tag, length, ...content];
  const bytes: number[] = [];
  for (let left = length; left > 0; left = Math.floor(left / 256)) bytes.unshift(left % 256);
  return [tag, 0x80 + bytes.length, ...bytes, ...content];
}

/** Wraps an RSA key of PKCS #1 (`BEGIN RSA PUBLIC KEY`) the way Web Crypto needs it. */
export function wrapRsaKey(pkcs1: Uint8Array): Uint8Array<ArrayBuffer> {
  const rsaEncryption = [0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01];
  const algorithm = element(SEQUENCE, [...element(OBJECT_ID, rsaEncryption), 0x05, 0x00]);
  const bits = element(0x03, [0, ...pkcs1]);
  return Uint8Array.from(element(SEQUENCE, [...algorithm, ...bits]));
}
