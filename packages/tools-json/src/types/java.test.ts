import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { type InferOptions, inferTypes } from "./infer";
import { emitJava, JAVA_RESERVED_NAMES, type JavaOptions } from "./java";
import { HAS_JACKSON, HAS_JAVA, runJava } from "./run.fixture";
import { anySamples, SAMPLES } from "./samples.fixture";

function emit(samples: readonly unknown[], options?: JavaOptions, infer?: InferOptions): string {
  const result = inferTypes(
    samples.map((sample) => JSON.stringify(sample)),
    {
      propertyNaming: "camel",
      reservedNames: JAVA_RESERVED_NAMES,
      ignoreCase: true,
      ...infer,
    },
  );
  if (!result.ok) throw new Error(result.error.message);
  return emitJava(result.value, options);
}

/** Keys that are no names in Java, or for which getters are difficult. */
const KEYS = [
  ..."class int record getClass hashCode toString isPaid paid aB ab xAxis eMail URL url".split(" "),
  ..."class_ 1a _id __proto__ ßa ǆa größe 名 $ref".split(" "),
  ...["first-name", "@", 'a"\\\n', "\u0001", "\\u000a", "\\u0022", "*/", "a\u2028b"],
];

const random = fc.sample(anySamples, { numRuns: 200, seed: 123 });
const all = [
  ...SAMPLES,
  ...random,
  [{ "": 1 }],
  [Object.fromEntries(KEYS.map((key) => [key, 1]))],
  [Object.fromEntries(KEYS.map((key) => [key, true]))],
  [Object.fromEntries(KEYS.map((key, i) => [key, { [`id${i}`]: "a" }]))],
  [Object.fromEntries(JAVA_RESERVED_NAMES.map((name, i) => [name, [{ [`id${i}`]: 1.5 }]]))],
];
const isObject = (sample: unknown) =>
  typeof sample === "object" && sample !== null && !Array.isArray(sample);
/** Jackson has no way to name a property "". */
const hasEmptyKey = (sample: unknown) => JSON.stringify(sample).includes('"":');

describe("emitJava", () => {
  const order = {
    id: 1,
    price: 1.5,
    items: [
      { sku: "a", "gift-wrap": true, size: 1 },
      { sku: null, size: "L" },
    ],
    meta: {},
    note: null,
  };

  it("writes records, with all others inside the first", () => {
    expect(emit([order], {}, { rootName: "order" })).toMatchInlineSnapshot(`
      "import com.fasterxml.jackson.annotation.JsonProperty;
      import java.util.List;
      import java.util.Map;

      public record Order(
          long id,
          double price,
          List<Item> items,
          Map<String, Object> meta,
          Object note
      ) {
          public record Item(
              String sku,
              @JsonProperty("gift-wrap") Boolean giftWrap,
              Object size // String or Long
          ) {
          }
      }
      "
    `);
  });

  it("writes classes with getters and setters", () => {
    const sample = { paid: true, user: { aB: 1 } };
    expect(emit([sample], { style: "class" })).toMatchInlineSnapshot(`
      "public class Root {
          private boolean paid;
          private User user;

          public boolean isPaid() {
              return paid;
          }

          public void setPaid(boolean paid) {
              this.paid = paid;
          }

          public User getUser() {
              return user;
          }

          public void setUser(User user) {
              this.user = user;
          }

          public static class User {
              private long aB;

              public long getaB() {
                  return aB;
              }

              public void setaB(long aB) {
                  this.aB = aB;
              }
          }
      }
      "
    `);
  });

  it("has the keys in comments without Jackson", () => {
    const code = emit([order], { jackson: false });
    expect(code).toContain('Boolean giftWrap, // JSON key "gift-wrap"\n');
    expect(code).not.toContain("jackson");
  });

  it("has an empty key in a comment, because Jackson can't have it as a name", () => {
    expect(emit([{ "": 1 }])).toContain('long field // JSON key ""\n');
  });

  it("has a class around the types when the sample isn't an object", () => {
    expect(emit([[{ id: 1 }, "a"], null], {}, { rootName: "users" })).toMatchInlineSnapshot(`
      "import java.util.List;

      // The JSON is List<String or User> or null.
      public final class Users {
          private Users() {
          }

          public record User(
              long id
          ) {
          }
      }
      "
    `);
    expect(emit([[1]])).toContain("// The JSON is List<Long>.");
  });

  it("uses primitive types only for values that are always there", () => {
    const code = emit([
      [
        { a: 1, b: 1, c: 1 },
        { a: 1, b: null },
      ],
    ]);
    expect(code).toContain("long a,");
    expect(code).toContain("Long b,");
    expect(code).toContain("Long c\n");
  });
});

describe.each<Required<JavaOptions>>([
  { style: "record", jackson: true },
  { style: "class", jackson: true },
  { style: "record", jackson: false },
  { style: "class", jackson: false },
])("generated Java ($style, Jackson: $jackson)", (options) => {
  it.skipIf(!(options.jackson ? HAS_JACKSON : HAS_JAVA))(
    options.jackson ? "compiles, and Jackson reads and writes the samples" : "compiles",
    () => {
      const cases = all.map((samples) => {
        // Only an object has a type of its own.
        const reads = options.jackson && samples.every(isObject) && !samples.some(hasEmptyKey);
        const texts = reads ? samples.map((sample) => JSON.stringify(sample)) : [];
        return [emit(samples, options), texts] as const;
      });
      expect(runJava(cases)).toBe("");
    },
    120_000,
  );
});

describe("the check itself", () => {
  it.skipIf(!HAS_JACKSON)("finds code that is wrong", () => {
    expect(runJava([["public class {}", []]])).toContain("error");
    expect(runJava([[emit([{ a: 1 }]), ['{"a":"x"}']]])).toContain("FAILED");
  });
});
