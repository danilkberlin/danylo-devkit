import { expect, test } from "vitest";

import { generateJsonSchema } from "./generate";

test("100k values", async ({ bench }) => {
  const item =
    '{"id":1234567890,"mail":"a@example.com","tags":["a","b"],"owner":{"id":1,"email":null}}';
  const text = `[${Array.from({ length: 11_111 }, () => item).join(",")}]`;
  expect(generateJsonSchema([text]).ok).toBe(true);

  await bench("generate schema", () => void generateJsonSchema([text])).run();
});
