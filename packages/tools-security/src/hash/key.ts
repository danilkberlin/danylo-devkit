import { err, ok, type Result } from "@devkit/core";

import { fromAnyBase64 } from "../encoding/base64url";
import { fromHex } from "../encoding/hex";

/** How the text of an HMAC key becomes bytes. */
export const KEY_ENCODINGS = ["text", "hex", "base64"] as const;
export type KeyEncoding = (typeof KEY_ENCODINGS)[number];

export interface HmacKey {
  text: string;
  encoding: KeyEncoding;
}

const invalidKey = (message: string, hint: string) => err({ code: "invalid-key", message, hint });

/** Reads the key for an HMAC. Text is used as it is, including spaces. */
export function readHmacKey({ text, encoding }: HmacKey): Result<Uint8Array> {
  if (text === "") return invalidKey("The key is empty.", "Enter the key, or turn off HMAC.");
  if (encoding === "text") return ok(new TextEncoder().encode(text));

  const bytes = encoding === "hex" ? fromHex(text.replaceAll(/\s/g, "")) : fromAnyBase64(text);
  if (!bytes) {
    return invalidKey(
      encoding === "hex" ? "The key is not valid hex." : "The key is not valid base64.",
      encoding === "hex"
        ? "Hex has two characters per byte, from 0 to 9 and a to f. If it is normal text, choose Text."
        : "If it is normal text, choose Text.",
    );
  }
  if (bytes.length === 0)
    return invalidKey("The key is empty.", "Enter the key, or turn off HMAC.");
  return ok(bytes);
}
