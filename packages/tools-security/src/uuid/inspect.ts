import { err, ok, positionAt, type Result } from "@devkit/core";

import { uuidToBytes } from "./format";

/** Who defines the layout of the other bits. Almost all UUIDs are `rfc`. */
export type UuidVariant = "rfc" | "ncs" | "microsoft" | "reserved";

export interface UuidInfo {
  /** Standard form: lower case, with hyphens. */
  uuid: string;
  variant: UuidVariant;
  /** Only for the `rfc` variant. It can be a number that no standard defines. */
  version?: number;
  /** All bits are 0 or 1. Such a UUID stands for “none” and has no version. */
  special?: "nil" | "max";
  /** When it was made, in milliseconds since 1970, for versions 1, 6 and 7. */
  time?: number;
  /** For versions 1 and 6. */
  clockSequence?: number;
  /** For versions 1 and 6: the MAC address of the computer, or random bytes. */
  node?: { address: string; random: boolean };
}

/** 100 ns steps from the start of the Gregorian calendar (1582-10-15) to 1970. */
export const GREGORIAN_OFFSET = 0x01b21dd213814000n;

const NIL = "00000000-0000-0000-0000-000000000000";
const MAX = "ffffffff-ffff-ffff-ffff-ffffffffffff";

/**
 * Reads a UUID in any common form: with or without hyphens, in braces, as a URN, in upper or
 * lower case.
 */
export function parseUuid(input: string): Result<string> {
  const start = /^\s*(?:urn:uuid:)?/i.exec(input)?.[0].length ?? 0;
  const text = input.slice(start).trimEnd();
  if (text === "") {
    return err({
      code: "empty-input",
      message: "There is no UUID to read.",
      hint: "Paste a UUID such as 017f22e2-79b0-7cc3-98c4-dc0c0c07398f.",
    });
  }

  const opened = text.startsWith("{");
  if (opened !== text.endsWith("}")) {
    return err({
      code: "unbalanced-braces",
      message: opened ? "The closing brace is missing." : "The opening brace is missing.",
      hint: "Write both braces, or none.",
      ...positionAt(input, opened ? start + text.length : start),
    });
  }
  const body = opened ? text.slice(1, -1) : text;
  const bodyStart = start + (opened ? 1 : 0);

  const invalid = body.search(/[^0-9a-f-]/i);
  if (invalid !== -1) {
    const char = String.fromCodePoint(body.codePointAt(invalid) ?? 0xfffd);
    return err({
      code: "invalid-character",
      message: /\s/.test(char)
        ? "There is a space or line break in the UUID."
        : `“${char}” is not allowed in a UUID.`,
      hint: "A UUID consists of the digits 0–9, the letters a–f, and hyphens.",
      ...positionAt(input, bodyStart + invalid),
    });
  }

  const hex = body.replaceAll("-", "").toLowerCase();
  if (hex.length !== 32) {
    return err({
      code: "wrong-length",
      message: `The UUID has ${hex.length} digits instead of 32.`,
      hint: "Check that you copied exactly one whole UUID.",
    });
  }
  const uuid = hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
  if (body.includes("-") && body.toLowerCase() !== uuid) {
    return err({
      code: "misplaced-hyphens",
      message: "The hyphens are in the wrong places.",
      hint: "The groups have 8, 4, 4, 4 and 12 digits. Leaving out all hyphens is fine too.",
    });
  }
  return ok(uuid);
}

/** Says what a UUID reveals about itself. */
export function inspectUuid(input: string): Result<UuidInfo> {
  const parsed = parseUuid(input);
  if (!parsed.ok) return parsed;
  const uuid = parsed.value;
  if (uuid === NIL) return ok({ uuid, variant: "ncs", special: "nil" });
  if (uuid === MAX) return ok({ uuid, variant: "reserved", special: "max" });

  const bytes = uuidToBytes(uuid);
  const variant = variantOf(bytes[8] ?? 0);
  if (variant !== "rfc") return ok({ uuid, variant });

  const version = (bytes[6] ?? 0) >> 4;
  const info: UuidInfo = { uuid, variant, version };
  const [low = "", mid = "", high = "", , node = ""] = uuid.split("-");
  if (version === 7) {
    info.time = Number.parseInt(low + mid, 16);
  } else if (version === 1 || version === 6) {
    // Version 6 has the same time as version 1, with the highest bits first.
    const digits = version === 1 ? high.slice(1) + mid + low : low + mid + high.slice(1);
    info.time = Number((BigInt(`0x${digits}`) - GREGORIAN_OFFSET) / 10_000n);
    info.clockSequence = (((bytes[8] ?? 0) & 0x3f) << 8) | (bytes[9] ?? 0);
    info.node = {
      address: node.replaceAll(/..(?=.)/g, "$&:"),
      // Real network cards never have the multicast bit, so it marks random values.
      random: ((bytes[10] ?? 0) & 1) === 1,
    };
  }
  return ok(info);
}

function variantOf(byte: number): UuidVariant {
  if (byte < 0x80) return "ncs";
  if (byte < 0xc0) return "rfc";
  return byte < 0xe0 ? "microsoft" : "reserved";
}
