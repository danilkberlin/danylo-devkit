import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { type InferOptions, inferTypes } from "./infer";
import { emitPython, PYTHON_RESERVED_NAMES } from "./python";
import { compilePython, HAS_PYDANTIC, HAS_PYTHON, readWithPydantic } from "./run.fixture";
import { anySamples, SAMPLES } from "./samples.fixture";

function emit(samples: readonly unknown[], options?: InferOptions): string {
  const result = inferTypes(
    samples.map((sample) => JSON.stringify(sample)),
    { propertyNaming: "snake", reservedNames: PYTHON_RESERVED_NAMES, ...options },
  );
  if (!result.ok) throw new Error(result.error.message);
  return emitPython(result.value);
}

/** Keys that are no names in Python, or mean something else there. */
const KEYS = [
  ..."class int str list json copy model_config model_name 1a _id __proto__ self type".split(" "),
  ...["first-name", "firstName", "", "@", 'a"\\\n', "größe", "名", "field_1a", "class_", "None"],
];

const random = fc.sample(anySamples, { numRuns: 200, seed: 122 });
const all = [
  ...SAMPLES,
  ...random,
  [Object.fromEntries(KEYS.map((key) => [key, 1]))],
  // Optional, so that every field has a default value, which can hide a type.
  [{}, Object.fromEntries(KEYS.map((key) => [key, { [key]: 1 }])), { z: 1, zz: "a" }],
  PYTHON_RESERVED_NAMES.map((name) => ({ [name]: { [name]: 1 } })),
];

describe("emitPython", () => {
  it("writes models, each after those it uses, with an alias for other names", () => {
    const sample = {
      orderId: 1,
      price: 1.5,
      items: [{ sku: "a", paid: true }, { sku: null }],
      note: null,
      tags: [],
    };
    expect(emit([sample], { rootName: "order" })).toMatchInlineSnapshot(`
      "from typing import Any

      from pydantic import BaseModel, Field


      class Item(BaseModel):
          sku: str | None
          paid: bool | None = None


      class Order(BaseModel):
          order_id: int = Field(alias="orderId")
          price: float
          items: list[Item]
          note: None
          tags: list[Any]
      "
    `);
  });

  it("has a model for the whole sample when it isn't an object", () => {
    expect(emit([[{ id: 1 }, "a"], null], { rootName: "users" })).toMatchInlineSnapshot(`
      "from pydantic import BaseModel, RootModel


      class User(BaseModel):
          id: int


      class Users(RootModel[list[str | User] | None]):
          pass
      "
    `);
  });

  it("keeps the keys of objects that were always empty", () => {
    expect(emit([{ meta: {} }])).toContain(
      'class Meta(BaseModel):\n    model_config = ConfigDict(extra="allow")',
    );
  });

  it("changes names that Python or Pydantic don't allow", () => {
    expect(emit([{ class: 1, json: 1, "1a": 1, class_: 1, int: 1 }])).toMatchInlineSnapshot(`
      "from pydantic import BaseModel, Field


      class Root(BaseModel):
          class_: int = Field(alias="class")
          json_: int = Field(alias="json")
          field_1a: int = Field(alias="1a")
          class2: int = Field(alias="class_")
          int_: int = Field(alias="int")
      "
    `);
  });
});

describe("generated Python", () => {
  it.skipIf(!HAS_PYTHON)("compiles", () => {
    expect(compilePython(all.map((samples) => emit(samples)))).toBe("");
    expect(compilePython(["class :"])).toContain("SyntaxError");
  });

  it.skipIf(!HAS_PYDANTIC)(
    "reads the samples with Pydantic and writes them unchanged",
    () => {
      const cases = all.map(
        (samples) => [emit(samples), samples.map((sample) => JSON.stringify(sample))] as const,
      );
      expect(readWithPydantic(cases)).toBe("");
      expect(readWithPydantic([[emit([{ id: 1 }]), ['{"id":"x"}']]])).toContain("ValidationError");
    },
    60_000,
  );
});
