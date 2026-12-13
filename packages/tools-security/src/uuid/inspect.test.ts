import { describe, expect, it } from "vitest";

import { formatUuid, inspectUuid, parseUuid, UUID_STYLES } from "../index";

const V7 = "017f22e2-79b0-7cc3-98c4-dc0c0c07398f";

function inspect(input: string) {
  const result = inspectUuid(input);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe("formatUuid", () => {
  it("writes every style", () => {
    expect(UUID_STYLES.map((style) => formatUuid(V7, { style }))).toEqual([
      V7,
      "017f22e279b07cc398c4dc0c0c07398f",
      `{${V7}}`,
      `urn:uuid:${V7}`,
    ]);
    expect(formatUuid(V7, { style: "urn", uppercase: true })).toBe(
      "urn:uuid:017F22E2-79B0-7CC3-98C4-DC0C0C07398F",
    );
  });

  it("writes only what parseUuid reads", () => {
    for (const style of UUID_STYLES) {
      for (const uppercase of [true, false]) {
        const text = ` ${formatUuid(V7, { style, uppercase })}\n`;
        expect(parseUuid(text)).toMatchObject({ ok: true, value: V7 });
      }
    }
  });
});

describe("inspectUuid", () => {
  // The examples of RFC 9562, appendix A, all made at the same moment.
  const time = Date.UTC(2022, 1, 22, 19, 22, 22);
  const node = { address: "9f:6b:de:ce:d8:46", random: true };

  it("reads the examples of RFC 9562", () => {
    expect(inspect("C232AB00-9414-11EC-B3C8-9F6BDECED846")).toMatchObject({
      version: 1,
      variant: "rfc",
      time,
      clockSequence: 0x33c8,
      node,
    });
    expect(inspect("1EC9414C-232A-6B00-B3C8-9F6BDECED846")).toMatchObject({
      version: 6,
      time,
      clockSequence: 0x33c8,
      node,
    });
    expect(inspect(V7)).toEqual({ uuid: V7, version: 7, variant: "rfc", time });
    expect(inspect("919108f7-52d1-4320-9bac-f847db4148a8")).toEqual({
      uuid: "919108f7-52d1-4320-9bac-f847db4148a8",
      version: 4,
      variant: "rfc",
    });
    expect(inspect("5df41881-3aed-3515-88a7-2f4a814cf09e").version).toBe(3);
    expect(inspect("2489E9AD-2EE2-8E00-8EC9-32D5F69181C0").version).toBe(8);
  });

  it("recognizes real MAC addresses", () => {
    expect(inspect("6ba7b810-9dad-11d1-80b4-00c04fd430c8").node).toEqual({
      address: "00:c0:4f:d4:30:c8",
      random: false,
    });
  });

  it("knows the nil and max UUIDs and the other variants", () => {
    expect(inspect("0".repeat(32)).special).toBe("nil");
    expect(inspect("F".repeat(32)).special).toBe("max");
    const withVariant = (digit: string) => inspect(`017f22e2-79b0-7cc3-${digit}8c4-dc0c0c07398f`);
    expect(["0", "7", "8", "b", "c", "d", "e"].map((digit) => withVariant(digit).variant)).toEqual([
      "ncs",
      "ncs",
      "rfc",
      "rfc",
      "microsoft",
      "microsoft",
      "reserved",
    ]);
    expect(withVariant("c")).not.toHaveProperty("version");
  });

  it.each([
    ["", "empty-input"],
    [" urn:uuid: ", "empty-input"],
    [`{${V7}`, "unbalanced-braces"],
    [`${V7}}`, "unbalanced-braces"],
    ["{", "unbalanced-braces"],
    ["{}", "wrong-length"],
    [V7.slice(1), "wrong-length"],
    [`${V7}0`, "wrong-length"],
    ["---", "wrong-length"],
    [V7.replace("f", "g"), "invalid-character"],
    [V7.replace("-", " "), "invalid-character"],
    [`${V7}\n${V7}`, "invalid-character"],
    ["017f22e279b0-7cc3-98c4-dc0c0c07398f", "misplaced-hyphens"],
    ["017f22e27-9b0-7cc3-98c4-dc0c0c07398f", "misplaced-hyphens"],
  ])("explains %j as %s", (input, code) => {
    expect(inspectUuid(input)).toMatchObject({ ok: false, error: { code } });
  });

  it("gives the position of a wrong character in the whole input", () => {
    expect(inspectUuid(`\n{${V7.replace("e2", "x2")}}`)).toMatchObject({
      error: { line: 2, column: 8, message: "“x” is not allowed in a UUID." },
    });
  });
});
