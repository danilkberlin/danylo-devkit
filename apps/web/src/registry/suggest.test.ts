import { describe, expect, it } from "vitest";

import { createToolSearch } from "./search";
import { suggestTools } from "./suggest";
import { tools } from "./tools";

const search = createToolSearch(tools);
const suggest = (path: string) => suggestTools(search, path).map(({ id }) => id);

describe("suggestTools", () => {
  it.each([
    ["/tools/json-format", "json-formatter"],
    ["/tools/json-formatter-online", "json-formatter"],
    ["/jwt", "jwt-debugger"],
    ["/docs/tools/uuid", "uuid-generator"],
    ["/tools/Base64%20decode", "base64"],
    ["/tools/timestmap-converter", "timestamp-converter"],
  ])("finds the tool meant by %s", (path, id) => {
    expect(suggest(path)[0]).toBe(id);
  });

  it.each(["/", "/tools", "/tools/a-b", "/%E0%A4%A", "/zzzzzz"])(
    "suggests nothing for %s",
    (path) => {
      expect(suggest(path)).toEqual([]);
    },
  );

  it("limits the number of tools", () => {
    expect(suggestTools(search, "/json-uuid-hash-url-jwt", 2)).toHaveLength(2);
  });
});
