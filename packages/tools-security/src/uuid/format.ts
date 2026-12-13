/** How a UUID is written. `compact` has no hyphens. */
export const UUID_STYLES = ["standard", "compact", "braces", "urn"] as const;
export type UuidStyle = (typeof UUID_STYLES)[number];

export interface UuidFormat {
  style?: UuidStyle;
  uppercase?: boolean;
}

/** Writes a UUID, given in its standard form, in another style. */
export function formatUuid(
  uuid: string,
  { style = "standard", uppercase = false }: UuidFormat = {},
): string {
  const text = uppercase ? uuid.toUpperCase() : uuid.toLowerCase();
  switch (style) {
    case "standard":
      return text;
    case "compact":
      return text.replaceAll("-", "");
    case "braces":
      return `{${text}}`;
    case "urn":
      return `urn:uuid:${text}`;
  }
}

/** The standard form of 16 bytes: lower case, with hyphens. */
export function bytesToUuid(bytes: Uint8Array): string {
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}

/** The bytes of a UUID in its standard form. */
export function uuidToBytes(uuid: string): Uint8Array<ArrayBuffer> {
  const hex = uuid.replaceAll("-", "");
  return Uint8Array.from({ length: 16 }, (_, i) =>
    Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16),
  );
}
