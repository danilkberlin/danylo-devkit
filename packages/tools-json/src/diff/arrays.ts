/**
 * Which item of the left array belongs to each item of the right one, by position in the
 * lists; -1 when there is none.
 */
export type Partners = number[];

/** More pairs of equal items than this are not searched for the longest common subsequence. */
const MAX_PAIRS = 1_000_000;

/** Pairs equal ids: the first with the first, the second with the second, and so on. */
export function pairEqual<T>(left: readonly T[], right: readonly T[]): Partners {
  const positions = positionsOf(left);
  const used = new Map<T, number>();
  return right.map((id) => {
    const count = used.get(id) ?? 0;
    used.set(id, count + 1);
    return positions.get(id)?.[count] ?? -1;
  });
}

/**
 * Pairs the longest common subsequence. With very many equal items, the result is still
 * a common subsequence, but maybe not the longest.
 */
export function pairInOrder<T>(left: readonly T[], right: readonly T[]): Partners {
  const partners = right.map(() => -1);
  const shortest = Math.min(left.length, right.length);
  let start = 0;
  while (start < shortest && left[start] === right[start]) {
    partners[start] = start;
    start++;
  }
  let end = 0;
  while (end < shortest - start && left.at(-1 - end) === right.at(-1 - end)) {
    end++;
    partners[right.length - end] = left.length - end;
  }

  const leftRest = left.slice(start, left.length - end);
  const rightRest = right.slice(start, right.length - end);
  for (const [leftIndex, rightIndex] of commonSubsequence(leftRest, rightRest))
    partners[start + rightIndex] = start + leftIndex;
  return partners;
}

type Pair = [left: number, right: number];

function commonSubsequence<T>(left: readonly T[], right: readonly T[]): Pair[] {
  const positions = positionsOf(left);
  let count = 0;
  for (const id of right) count += positions.get(id)?.length ?? 0;

  const pairs: Pair[] = [];
  if (count > MAX_PAIRS) {
    for (const [index, partner] of pairEqual(left, right).entries())
      if (partner !== -1) pairs.push([partner, index]);
  } else {
    // Descending, so that an increasing subsequence has each right item only once.
    for (const [index, id] of right.entries())
      for (const position of positions.get(id)?.toReversed() ?? []) pairs.push([position, index]);
  }
  const longest = new Set(longestIncreasing(pairs.map(([position]) => position)));
  return pairs.filter((_, index) => longest.has(index));
}

/** Indexes of the longest strictly increasing subsequence. */
export function longestIncreasing(values: readonly number[]): number[] {
  // For each length, the index of the smallest value that ends a subsequence of that length.
  const ends: number[] = [];
  const previous: number[] = [];
  for (const [index, value] of values.entries()) {
    let low = 0;
    let high = ends.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if ((values[ends[middle] ?? 0] ?? 0) < value) low = middle + 1;
      else high = middle;
    }
    previous.push(ends[low - 1] ?? -1);
    ends[low] = index;
  }
  const longest: number[] = [];
  for (let index = ends.at(-1) ?? -1; index !== -1; index = previous[index] ?? -1)
    longest.push(index);
  return longest.reverse();
}

function positionsOf<T>(ids: readonly T[]): Map<T, number[]> {
  const positions = new Map<T, number[]>();
  for (const [index, id] of ids.entries()) {
    const known = positions.get(id);
    if (known) known.push(index);
    else positions.set(id, [index]);
  }
  return positions;
}
