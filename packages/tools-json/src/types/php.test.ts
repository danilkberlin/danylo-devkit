import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { type InferOptions, inferTypes } from "./infer";
import { emitPhp, PHP_RESERVED_NAMES } from "./php";
import { compilePhp, HAS_PHP, runPhp } from "./run.fixture";
import { anySamples, SAMPLES } from "./samples.fixture";

function emit(samples: readonly unknown[], options?: InferOptions): string {
  const result = inferTypes(
    samples.map((sample) => JSON.stringify(sample)),
    {
      propertyNaming: "camel",
      reservedNames: PHP_RESERVED_NAMES,
      ignoreCase: true,
      ...options,
    },
  );
  if (!result.ok) throw new Error(result.error.message);
  return emitPhp(result.value);
}

/** Every reserved name as a key, with objects that differ, so that each gets a class. */
const RESERVED = Object.fromEntries(PHP_RESERVED_NAMES.map((name, i) => [name, { [`id${i}`]: 1 }]));

describe("emitPhp", () => {
  it("writes readonly classes, with optional properties at the end", () => {
    const sample = {
      items: [
        { note: "a", sku: "a", "gift-wrap": true, size: null },
        { sku: null, size: 1 },
      ],
      price: 1.5,
      id: 1,
      unknown: null,
    };
    expect(emit([sample], { rootName: "order" })).toMatchInlineSnapshot(`
      "<?php

      declare(strict_types=1);

      final readonly class Order
      {
          /**
           * @param list<Item> $items
           */
          public function __construct(
              public array $items,
              public float $price,
              public int $id,
              public null $unknown,
          ) {
          }
      }

      final readonly class Item
      {
          /**
           * @param bool|null $giftWrap JSON key "gift-wrap"
           */
          public function __construct(
              public ?string $sku,
              public ?int $size,
              public ?string $note = null,
              public ?bool $giftWrap = null,
          ) {
          }
      }
      "
    `);
  });

  it("describes the whole sample in a comment when it isn't an object", () => {
    expect(emit([[{ id: 1 }, "a"], null], { rootName: "users" })).toMatchInlineSnapshot(`
      "<?php

      declare(strict_types=1);

      // The JSON is list<string|User>|null.

      final readonly class User
      {
          public function __construct(
              public int $id,
          ) {
          }
      }
      "
    `);
    expect(emit([[]])).toContain("// The JSON is list<mixed>.");
  });

  it("uses arrays for objects that were always empty", () => {
    const code = emit([{ meta: {}, mixed: [[1], {}, null] }]);
    expect(code).toContain("@param array<string, mixed> $meta\n");
    expect(code).toContain("public array $meta,");
    expect(code).toContain("@param list<list<int>|array<string, mixed>|null> $mixed");
    expect(code).not.toContain("class Meta");
    expect(emit([{}])).toContain("final readonly class Root\n{\n}");
  });

  it("gives classes names that differ in more than upper and lower case", () => {
    const code = emit([{ aB: { x: 1 }, ab: { y: 1 }, endIf: { z: 1 }, DATETIME: { t: 1 } }]);
    const names = [...code.matchAll(/class (\S+)/g)].map(([, name]) => name?.toLowerCase());
    expect(new Set(names).size).toBe(5);
    expect(names).not.toContain("endif");
    expect(names).not.toContain("datetime");
  });

  it("keeps a key from ending the comment", () => {
    expect(emit([{ "a*/b": 1, this: 1 }])).toContain('@param int $aB JSON key "a*\\/b"');
    expect(emit([{ this: 1 }])).toContain("public int $this_,");
  });
});

describe("generated PHP", () => {
  it.skipIf(!HAS_PHP)("compiles", () => {
    const random = fc.sample(anySamples, { numRuns: 200, seed: 122 });
    const special = [{ "*/": 1, "?>": 1, this: 1, "1a": 1, größe: 1, 名: { 名: 1 } }, RESERVED];
    const sources = [...SAMPLES, ...random, special].map((samples) => emit(samples));
    expect(compilePhp(sources)).toBe("");
    expect(compilePhp(["<?php class {"])).toContain("syntax error");
  });

  it.skipIf(!HAS_PHP)("doesn't declare classes that PHP has already", () => {
    expect(runPhp(emit([RESERVED]))).toBe("");
    expect(runPhp("<?php class DateTime {}")).toContain("Cannot");
  });

  it.skipIf(!HAS_PHP)("takes the values of the sample", () => {
    const code = emit([{ id: 1, price: 1.5, user: { name: "A" }, tags: ["a"] }]);
    expect(
      runPhp(`${code}
$root = new Root(price: 2, id: 1, user: new User(name: 'A'), tags: ['a']);
echo $root->user->name, $root->price;`),
    ).toBe("A2");
  });
});
