import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { longestIncreasing, pairEqual, pairInOrder } from "./arrays";

const letters = fc.array(fc.constantFrom("a", "b", "c", "d"), { maxLength: 12 });

/** Length of the longest common subsequence, by the textbook definition. */
function commonLength(left: string[], right: string[]): number {
  const row = new Array<number>(right.length + 1).fill(0);
  for (const a of left) {
    let diagonal = 0;
    for (const [index, b] of right.entries()) {
      const above = row[index + 1] ?? 0;
      row[index + 1] = a === b ? diagonal + 1 : Math.max(above, row[index] ?? 0);
      diagonal = above;
    }
  }
  return row.at(-1) ?? 0;
}

describe("pairEqual", () => {
  it("pairs equal items in any order, each only once", () => {
    expect(pairEqual(["a", "b", "a"], ["b", "a", "a", "a", "c"])).toEqual([1, 0, 2, -1, -1]);
  });
});

describe("pairInOrder", () => {
  it("keeps the items around an insertion and a removal", () => {
    expect(pairInOrder(["a", "b", "c"], ["x", "a", "b", "c"])).toEqual([-1, 0, 1, 2]);
    expect(pairInOrder(["a", "b", "c"], ["a", "c"])).toEqual([0, 2]);
    expect(pairInOrder([], ["a"])).toEqual([-1]);
  });

  it("finds a longest common subsequence", () => {
    fc.assert(
      fc.property(letters, letters, (left, right) => {
        const partners = pairInOrder(left, right);
        const pairs = [...partners.entries()].filter(([, partner]) => partner !== -1);
        expect(pairs.every(([index, partner]) => left[partner] === right[index])).toBe(true);
        expect(pairs.every(([, partner], i) => partner > (pairs[i - 1]?.[1] ?? -1))).toBe(true);
        expect(pairs).toHaveLength(commonLength(left, right));
      }),
    );
  });

  it("stays fast with very many equal items", () => {
    const left = Array.from({ length: 50_000 }, (_, index) => index % 2);
    const right = [2, ...left.toReversed(), 2];
    const partners = pairInOrder(left, right).filter((partner) => partner !== -1);
    expect(partners.length).toBeGreaterThan(20_000);
    expect(longestIncreasing(partners)).toHaveLength(partners.length);
  });
});

describe("longestIncreasing", () => {
  it("returns the indexes of the subsequence", () => {
    expect(longestIncreasing([])).toEqual([]);
    expect(longestIncreasing([3, 0, 1, 2])).toEqual([1, 2, 3]);
    expect(longestIncreasing([1, 1, 1])).toHaveLength(1);
  });
});
