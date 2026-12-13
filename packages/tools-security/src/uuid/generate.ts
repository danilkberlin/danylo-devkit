import { err, ok, type Result } from "@devkit/core";

import { bytesToUuid, uuidToBytes } from "./format";
import { GREGORIAN_OFFSET, parseUuid } from "./inspect";

export const UUID_VERSIONS = [4, 7, 1, 5] as const;
export type UuidVersion = (typeof UUID_VERSIONS)[number];

/** The most UUIDs that one call makes. */
export const MAX_UUIDS = 1000;

/** Namespaces of RFC 9562 for version 5. */
export const NAMESPACES = {
  dns: "6ba7b810-9dad-11d1-80b4-00c04fd430c8",
  url: "6ba7b811-9dad-11d1-80b4-00c04fd430c8",
  oid: "6ba7b812-9dad-11d1-80b4-00c04fd430c8",
  x500: "6ba7b814-9dad-11d1-80b4-00c04fd430c8",
} as const;

function randomBytes(length: number): Uint8Array<ArrayBuffer> {
  return crypto.getRandomValues(new Uint8Array(length));
}

/** Writes the version and the variant into their places. */
function finish(bytes: Uint8Array, version: UuidVersion): string {
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | (version << 4);
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  return bytesToUuid(bytes);
}

let lastV7 = { time: 0, counter: 0 };

/**
 * Version 7: the time in milliseconds, then a counter of 12 bits, then random bits. The
 * counter starts at a random value below 2048 in each millisecond, so later UUIDs always
 * sort after earlier ones. When it is used up, or the clock goes back, the time runs ahead.
 */
function v7(): string {
  const now = Date.now();
  let { time, counter } = lastV7;
  if (now > time || counter === 0xfff) {
    time = Math.max(now, time + 1);
    const [high = 0, low = 0] = randomBytes(2);
    counter = ((high & 0x07) << 8) | low;
  } else {
    counter++;
  }
  lastV7 = { time, counter };

  const bytes = randomBytes(16);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, Math.floor(time / 0x10000));
  view.setUint16(4, time % 0x10000);
  view.setUint16(6, counter);
  return finish(bytes, 7);
}

let lastV1 = 0n;
/** Instead of the MAC address, which would identify the computer. Stays the same per page. */
let nodeAndSequence: Uint8Array | undefined;

/** Version 1: the time in 100 ns steps since 1582, a clock sequence and a random node. */
function v1(): string {
  if (!nodeAndSequence) {
    nodeAndSequence = randomBytes(8);
    // The multicast bit says that this is not a real MAC address.
    nodeAndSequence[2] = (nodeAndSequence[2] ?? 0) | 1;
  }
  // The clock only has milliseconds: several UUIDs in one take the steps in between.
  const now = BigInt(Date.now()) * 10_000n + GREGORIAN_OFFSET;
  lastV1 = now > lastV1 ? now : lastV1 + 1n;

  const bytes = new Uint8Array(16);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, Number(lastV1 & 0xffffffffn));
  view.setUint16(4, Number((lastV1 >> 32n) & 0xffffn));
  view.setUint16(6, Number(lastV1 >> 48n));
  bytes.set(nodeAndSequence, 8);
  return finish(bytes, 1);
}

const GENERATORS = { 1: v1, 4: () => finish(randomBytes(16), 4), 7: v7 };

/** New UUIDs from the time or from random numbers of the browser's secure generator. */
export function generateUuids(version: 1 | 4 | 7, count: number): Result<string[]> {
  if (!Number.isInteger(count) || count < 1 || count > MAX_UUIDS) {
    return err({
      code: "invalid-count",
      message: `The number of UUIDs must be from 1 to ${MAX_UUIDS}.`,
      hint: "For more, generate them several times, or in your program.",
    });
  }
  return ok(Array.from({ length: count }, GENERATORS[version]));
}

/**
 * Version 5: the same namespace and name always give the same UUID. `names` has one name per
 * line; empty lines are skipped.
 */
export async function nameUuids(namespace: string, names: string): Promise<Result<string[]>> {
  const parsed = parseUuid(namespace);
  if (!parsed.ok) {
    return err({
      code: "invalid-namespace",
      message: "The namespace is not a UUID.",
      hint: "Choose DNS, URL, OID or X.500, or enter the UUID of your own namespace.",
    });
  }
  const lines = names.split(/\r\n?|\n/).filter((line) => line !== "");
  if (lines.length === 0) {
    return err({
      code: "empty-name",
      message: "There is no name to make a UUID from.",
      hint: "Enter at least one name, such as www.example.com.",
    });
  }
  if (lines.length > MAX_UUIDS) {
    return err({
      code: "too-many-names",
      message: `There are ${lines.length} names, but at most ${MAX_UUIDS} are possible.`,
      hint: "Split the list into smaller parts.",
    });
  }
  const { subtle } = crypto as Partial<Crypto>;
  if (!subtle) {
    return err({
      code: "no-web-crypto",
      message: "The browser only makes version 5 UUIDs on secure pages.",
      hint: "Open this page over https or on localhost.",
    });
  }

  const prefix = uuidToBytes(parsed.value);
  return ok(
    await Promise.all(
      lines.map(async (name) => {
        const content = Uint8Array.from([...prefix, ...new TextEncoder().encode(name)]);
        const hash = await subtle.digest("SHA-1", content);
        return finish(new Uint8Array(hash, 0, 16), 5);
      }),
    ),
  );
}
