import { afterEach, describe, expect, it, vi } from "vitest";

import { generateUuids, inspectUuid, MAX_UUIDS, NAMESPACES, nameUuids } from "../index";

function generate(version: 1 | 4 | 7, count: number): string[] {
  const result = generateUuids(version, count);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

const infoOf = (uuid = "") => {
  const result = inspectUuid(uuid);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
};

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("generateUuids", () => {
  it.each([1, 4, 7] as const)("makes 1000 different valid UUIDs of version %i", (version) => {
    const uuids = generate(version, MAX_UUIDS);
    expect(new Set(uuids).size).toBe(MAX_UUIDS);
    for (const uuid of uuids) {
      expect(uuid).toMatch(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
      expect(infoOf(uuid)).toMatchObject({ version, variant: "rfc" });
    }
  });

  it.each([0, -1, 1.5, NaN, MAX_UUIDS + 1])("rejects the count %d", (count) => {
    expect(generateUuids(4, count)).toMatchObject({ error: { code: "invalid-count" } });
  });

  it("takes random numbers only from the secure generator", () => {
    const insecure = vi.spyOn(Math, "random");
    const secure = vi.spyOn(crypto, "getRandomValues");
    generate(4, 1);
    generate(7, 1);
    expect(secure).toHaveBeenCalled();
    expect(insecure).not.toHaveBeenCalled();
  });

  it("uses all random bits of version 4", () => {
    const uuids = generate(4, MAX_UUIDS).map((uuid) => BigInt(`0x${uuid.replaceAll("-", "")}`));
    const all = (1n << 128n) - 1n;
    const ones = uuids.reduce((a, b) => a | b);
    const zeros = uuids.reduce((a, b) => a | (b ^ all), 0n);
    // Version 4 and the variant fix 6 bits; every other bit is sometimes 0 and sometimes 1.
    expect((ones & zeros).toString(2).replaceAll("0", "")).toHaveLength(122);
  });

  it.each([1, 7] as const)("puts the current time into version %i", (version) => {
    const before = Date.now();
    const { time = 0 } = infoOf(generate(version, 1)[0]);
    expect(time).toBeGreaterThanOrEqual(before);
    // Earlier tests may have pushed the time a little ahead.
    expect(time).toBeLessThan(Date.now() + 1000);
  });

  it("marks the node of version 1 as random", () => {
    expect(infoOf(generate(1, 1)[0]).node?.random).toBe(true);
  });
});

describe("order of version 7", () => {
  const isSorted = (uuids: string[]) =>
    uuids.every((uuid, index) => index === 0 || (uuids[index - 1] ?? "") < uuid);

  it("sorts by creation, within one call and across calls", () => {
    expect(isSorted(Array.from({ length: 20 }, () => generate(7, MAX_UUIDS)).flat())).toBe(true);
  });

  it("stays sorted while the clock stands still or goes back", () => {
    const start = Date.now() + 1_000_000;
    vi.useFakeTimers({ now: start });
    // More than the counter can hold in one millisecond.
    const uuids = Array.from({ length: 10 }, () => generate(7, MAX_UUIDS)).flat();
    vi.setSystemTime(start - 5000);
    uuids.push(...generate(7, 10));
    vi.setSystemTime(start + 5000);
    uuids.push(...generate(7, 10));

    expect(isSorted(uuids)).toBe(true);
    expect(infoOf(uuids[0]).time).toBe(start);
    expect(infoOf(uuids.at(-1)).time).toBe(start + 5000);
  });
});

describe("nameUuids", () => {
  it("matches the example of RFC 9562", async () => {
    expect(await nameUuids(NAMESPACES.dns, "www.example.com")).toMatchObject({
      value: ["2ed6657d-e927-568b-95e1-2665a8aea6a2"],
    });
  });

  it("makes one UUID per line, in order, and keeps spaces", async () => {
    const one = async (name: string) => {
      const result = await nameUuids(`{${NAMESPACES.url.toUpperCase()}}`, name);
      if (!result.ok) throw new Error(result.error.message);
      return result.value;
    };
    const [a, b, c] = [await one("a"), await one(" b"), await one("ü")];
    expect(await one("a\r\n b\n\nü\n")).toEqual([a, b, c].flat());
    expect(infoOf(a[0])).toMatchObject({ version: 5, variant: "rfc" });
  });

  it.each([
    ["not a uuid", "a", "invalid-namespace"],
    [NAMESPACES.dns, "\n\n", "empty-name"],
    [NAMESPACES.dns, "a\n".repeat(MAX_UUIDS + 1), "too-many-names"],
  ])("explains wrong input: %s", async (namespace, names, code) => {
    expect(await nameUuids(namespace, names)).toMatchObject({ ok: false, error: { code } });
  });

  it("explains pages without Web Crypto", async () => {
    vi.stubGlobal("crypto", {});
    expect(await nameUuids(NAMESPACES.dns, "a")).toMatchObject({
      error: { code: "no-web-crypto" },
    });
  });
});
