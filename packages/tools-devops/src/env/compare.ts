import type { EnvEntry, EnvFile } from "./parse";
import { looksSecret } from "./secrets";

/** Seen from the left file: `missing` in the right one, or `extra` there. */
export type EnvStatus = "missing" | "extra" | "different" | "same";

export interface EnvVariable {
  name: string;
  status: EnvStatus;
  /** What counts in each file: the last entry with the name. Null when there is none. */
  left: EnvEntry | null;
  right: EnvEntry | null;
  /** Whether it looks like a secret in either file. */
  secret: boolean;
}

export interface EnvComparison {
  /** Those of the left file in its order, then the extra ones of the right file in its order. */
  variables: EnvVariable[];
  counts: Record<EnvStatus, number>;
}

function statusOf(left: EnvEntry | null, right: EnvEntry | null): EnvStatus {
  if (!right) return "missing";
  if (!left) return "extra";
  return left.value === right.value ? "same" : "different";
}

/**
 * Compares the variables of two files by name and value. How a value is written doesn't matter:
 * `A=1` and `export A="1"` are the same. References such as `${HOST}` are compared as text.
 */
export function compareEnv(left: EnvFile, right: EnvFile): EnvComparison {
  // A later entry replaces the value in a map, but keeps the place of the first one.
  const leftByName = new Map(left.entries.map((entry) => [entry.name, entry]));
  const rightByName = new Map(right.entries.map((entry) => [entry.name, entry]));

  const counts: Record<EnvStatus, number> = { missing: 0, extra: 0, different: 0, same: 0 };
  const names = new Set([...leftByName.keys(), ...rightByName.keys()]);
  const variables = Array.from(names, (name): EnvVariable => {
    const entries = {
      left: leftByName.get(name) ?? null,
      right: rightByName.get(name) ?? null,
    };
    const status = statusOf(entries.left, entries.right);
    counts[status]++;
    const secret = [entries.left, entries.right].some(
      (entry) => entry !== null && looksSecret(name, entry.value),
    );
    return { name, status, ...entries, secret };
  });
  return { variables, counts };
}
