import { expect, it } from "vitest";

import { splitPaths } from "./settings";

it("splits paths at commas outside of quoted keys", () => {
  expect(splitPaths(` updatedAt, $.a['b,c'].d,, $["x\\",y"] ,it's`)).toEqual([
    "updatedAt",
    "$.a['b,c'].d",
    '$["x\\",y"]',
    "it's",
  ]);
  expect(splitPaths(" ")).toEqual([]);
});
