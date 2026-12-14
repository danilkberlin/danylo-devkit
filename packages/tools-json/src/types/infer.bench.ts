import { expect, test } from "vitest";

import { inferTypes } from "./infer";

test("100k values", async ({ bench }) => {
  const item =
    '{"id":1234567890,"name":"Item name","tags":["a","b"],"owner":{"id":1,"email":null}}';
  const text = `[${Array.from({ length: 11_111 }, () => item).join(",")}]`;
  expect(inferTypes([text]).ok).toBe(true);

  await bench("infer", () => void inferTypes([text])).run();
});
