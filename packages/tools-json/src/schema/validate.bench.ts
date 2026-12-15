import { expect, test } from "vitest";

import { generateJsonSchema } from "./generate";
import { validateJson } from "./validate";

test("100k values", async ({ bench }) => {
  const item =
    '{"id":1234567890,"mail":"a@example.com","tags":["a","b"],"owner":{"id":1,"email":null}}';
  const text = `[${Array.from({ length: 11_111 }, () => item).join(",")}]`;
  const generated = generateJsonSchema([text]);
  const schema = JSON.stringify(generated.ok && generated.value);
  const wrong = JSON.stringify({ items: { properties: { id: { type: "string" } } } });
  expect(validateJson(text, schema)).toMatchObject({ ok: true, value: { valid: true } });
  expect(validateJson(text, wrong)).toMatchObject({ ok: true, value: { count: 11_111 } });

  await bench("valid", () => void validateJson(text, schema)).run();
  await bench("11k violations", () => void validateJson(text, wrong)).run();
});
