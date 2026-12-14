import fc from "fast-check";

/** Lists of samples that belong together, with everything that emitters have to handle. */
export const SAMPLES: readonly unknown[][] = [
  [
    {
      id: 2 ** 60,
      price: 1.5,
      paid: true,
      note: null,
      customer: { name: "A", address: { city: "Berlin" } },
      items: [{ sku: "a", tags: [] }, { sku: "b", tags: ["x"], discount: null }, { sku: null }],
    },
  ],
  [{ from: { x: 1 }, via: { at: { x: 2 } }, to: { x: 3 } }],
  [{ "first-name": "A", "1a": 1, 2: 2, class: "B", $ref: "#", größe: 1, 'a"\\\n ': 1, "": 1 }],
  [JSON.parse('{"__proto__":{"a":1},"constructor":1,"toString":null}')],
  [{ date: { day: 1 }, record: { a: 1 }, z: { a: "x" }, order: {}, orderSchema: { b: 1 } }],
  [[{ id: 1 }, { id: "a", more: [[1], [null], ["a", true]] }]],
  [[{ a: 1 }], { b: 1 }, null, "text", 1],
  [{ a: 1, b: null }, { a: null }, { b: [] }, {}],
  [{ meta: {}, list: [{}] }],
  [[]],
  [null],
  ["text"],
];

// Few keys, so that objects have some in common.
const key = fc.constantFrom("a", "b", "items", "item", "a-b", "1", "@", "root", "__proto__");
const { json } = fc.letrec((tie) => ({
  json: fc.oneof(
    { maxDepth: 4 },
    fc.constantFrom(null, true, 1, 1.5, "x"),
    fc.array(tie("json"), { maxLength: 4 }),
    fc.dictionary(key, tie("json"), { maxKeys: 4, noNullPrototype: true }),
  ),
}));

/** Any JSON samples. */
export const anySamples = fc.array(json, { minLength: 1, maxLength: 3 });
