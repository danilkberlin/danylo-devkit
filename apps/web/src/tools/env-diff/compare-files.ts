import { ok, problemsOf, type Result, type ToolError } from "@devkit/core";
import { compareEnv, type EnvDuplicate, type EnvVariable, parseEnv } from "@devkit/tools-devops";

export type Side = "left" | "right";

export const SIDES: readonly Side[] = ["left", "right"];

/** A problem and the file that it is in. */
export interface FileProblem extends ToolError {
  side: Side;
}

/** What the comparison says about a variable. `inBoth` is for when values don't count. */
export type Status = "missing" | "extra" | "different" | "same" | "inBoth";

export interface Row extends Omit<EnvVariable, "status"> {
  status: Status;
}

export interface Comparison {
  rows: Row[];
  counts: Record<Status, number>;
  duplicates: Record<Side, EnvDuplicate[]>;
}

export const isDifference = (status: Status) => status !== "same" && status !== "inBoth";

/** Compares two `.env` files. The problems of both are the warnings, those of the left one first. */
export function compareFiles(
  texts: Record<Side, string>,
  { namesOnly }: { namesOnly: boolean },
): Result<Comparison> {
  const left = parseEnv(texts.left);
  const right = parseEnv(texts.right);
  const withSide =
    (side: Side) =>
    (problem: ToolError): FileProblem => ({ ...problem, side });
  if (!left.ok) return { ok: false, error: withSide("left")(left.error) };
  if (!right.ok) return { ok: false, error: withSide("right")(right.error) };

  const counts: Comparison["counts"] = { missing: 0, extra: 0, different: 0, same: 0, inBoth: 0 };
  const rows = compareEnv(left.value, right.value).variables.map((variable): Row => {
    const status = namesOnly && variable.left && variable.right ? "inBoth" : variable.status;
    counts[status]++;
    return { ...variable, status };
  });
  return ok(
    {
      rows,
      counts,
      duplicates: { left: left.value.duplicates, right: right.value.duplicates },
    },
    [...problemsOf(left).map(withSide("left")), ...problemsOf(right).map(withSide("right"))],
  );
}
