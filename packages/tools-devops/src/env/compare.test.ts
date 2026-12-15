import { describe, expect, it } from "vitest";

import { compareEnv, parseEnv } from "../index";

function read(text: string) {
  const result = parseEnv(text);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

const compare = (left: string, right: string) => compareEnv(read(left), read(right));

const statuses = (left: string, right: string) =>
  compare(left, right).variables.map(({ name, status }) => `${name} ${status}`);

describe("compareEnv", () => {
  it("finds missing, extra and different variables", () => {
    const left = "PORT=80\nHOST=a\nDEBUG=1";
    const right = "NEW=1\nHOST=b\nPORT=80\nOTHER=";
    expect(statuses(left, right)).toEqual([
      "PORT same",
      "HOST different",
      "DEBUG missing",
      "NEW extra",
      "OTHER extra",
    ]);
    expect(compare(left, right).counts).toEqual({ missing: 1, extra: 2, different: 1, same: 1 });
  });

  it("returns the entries of both files", () => {
    expect(compare("A=1\nB=2", "\nA=3").variables).toMatchObject([
      { name: "A", left: { value: "1", line: 1 }, right: { value: "3", line: 2 } },
      { name: "B", left: { value: "2", line: 2 }, right: null },
    ]);
  });

  it("compares values, not how they are written", () => {
    expect(statuses("A=1\nB='x y'\nC=\"a\\nb\"", "export A='1' # one\nB=x y\nC='a\nb'")).toEqual([
      "A same",
      "B same",
      "C same",
    ]);
    expect(statuses("A=", "A=' '")).toEqual(["A different"]);
    expect(statuses("A=", "")).toEqual(["A missing"]);
    expect(statuses("a=1", "A=1")).toEqual(["a missing", "A extra"]);
  });

  it("compares references as text", () => {
    expect(statuses("H=x\nA=${H}", "H=x\nA=x")).toEqual(["H same", "A different"]);
  });

  it("uses the last of duplicates", () => {
    const { variables } = compare("A=1\nB=1\nA=2", "A=2\nB=1");
    expect(variables).toMatchObject([
      { name: "A", status: "same", left: { line: 3 } },
      { name: "B", status: "same" },
    ]);
  });

  it("marks what looks like a secret in either file", () => {
    const { variables } = compare(
      "API_KEY=\nDB=sqlite\nPORT=1",
      "API_KEY=x\nDB=mysql://a:b@c\nPORT=2",
    );
    expect(variables.map(({ secret }) => secret)).toEqual([true, true, false]);
  });

  it("works with empty files", () => {
    expect(compare("", "# nothing")).toEqual({
      variables: [],
      counts: { missing: 0, extra: 0, different: 0, same: 0 },
    });
  });
});
