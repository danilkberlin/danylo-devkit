export interface FileType {
  mimeType: string;
  /** Without the dot. */
  extension: string;
}

const ascii = (text: string) => Array.from(text, (char) => char.charCodeAt(0));

/** The bytes that files of each type start with. `offset` skips a part that varies. */
const SIGNATURES: readonly (FileType & { bytes: readonly number[]; offset?: number })[] = [
  { mimeType: "image/png", extension: "png", bytes: [0x89, ...ascii("PNG"), 13, 10, 26, 10] },
  { mimeType: "image/jpeg", extension: "jpg", bytes: [0xff, 0xd8, 0xff] },
  { mimeType: "image/gif", extension: "gif", bytes: ascii("GIF8") },
  { mimeType: "image/webp", extension: "webp", bytes: ascii("WEBP"), offset: 8 },
  { mimeType: "image/avif", extension: "avif", bytes: ascii("ftypavif"), offset: 4 },
  { mimeType: "image/x-icon", extension: "ico", bytes: [0, 0, 1, 0] },
  { mimeType: "application/pdf", extension: "pdf", bytes: ascii("%PDF-") },
  { mimeType: "application/zip", extension: "zip", bytes: [...ascii("PK"), 3, 4] },
  { mimeType: "application/gzip", extension: "gz", bytes: [0x1f, 0x8b] },
];

const SVG = /^\s*(?:<\?xml[^>]*>\s*)?(?:<!--[^]*?-->\s*)*(?:<!DOCTYPE svg[^>]*>\s*)?<svg[\s>]/i;

/** Recognizes common images and files by their content; `null` for everything else. */
export function detectFileType(bytes: Uint8Array): FileType | null {
  const found = SIGNATURES.find(({ bytes: signature, offset = 0 }) =>
    signature.every((byte, index) => bytes[offset + index] === byte),
  );
  if (found) return { mimeType: found.mimeType, extension: found.extension };

  const start = new TextDecoder().decode(bytes.subarray(0, 2000));
  return SVG.test(start) ? { mimeType: "image/svg+xml", extension: "svg" } : null;
}
