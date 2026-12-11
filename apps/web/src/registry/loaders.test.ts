import { expect, it } from "vitest";

import { loaders } from "@/registry/loaders";
import { tools } from "@/registry/tools";

it("has a loader for every tool and no others", () => {
  expect(Object.keys(loaders).toSorted()).toEqual(tools.map((tool) => tool.id).toSorted());
});
