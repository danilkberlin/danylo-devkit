# @devkit/tools-json

Logic of the JSON tools. Pure TypeScript, no DOM; every function returns a `Result` from `@devkit/core`.

```ts
formatJson('{"b":1,"a":2}', { indent: 2, sortKeys: true });
minifyJson(text);
```

`buildTree(text)` reads valid JSON, such as the output of `formatJson`, into a compact list of nodes for a tree view. `jsonPath`, `jsPath`, `copyableValue` and `searchTree` work on its nodes.

`diffJson(left, right, { arrays: "key", key: "id", ignore: ["updatedAt"] })` lists what was added, removed, changed, moved or got another type, each with its JSONPath and range in both texts. For a value that only one text has, `gap` is the offset where the other one lacks it.

`inferTypes(samples, { rootName: "order" })` finds the types of one or more JSON samples, as a model from which code for any language can be written. `emitTypeScript(model)`, `emitZod(model)`, `emitPython(model)`, `emitPhp(model)` and `emitJava(model, options)` write it.

`generateJsonSchema(samples, { title: "Order" })` writes a JSON Schema (Draft 2020-12) that accepts all samples.

`validateJson(data, schema)` checks JSON against a JSON Schema (Draft 2020-12). Both are texts.

- Numbers and strings are copied from the input, never converted: `9007199254740993`, `1.0` and `\u00e9` stay exactly as they were.
- Errors have a stable `code`, the line and column, an explanation and a fix hint, e.g. `trailing-comma`, `single-quotes`, `unquoted-key`, `comment`, `not-finite`.
- Duplicate keys are kept and reported as warnings (at most 20).
- `onProgress` reports the part of the input that was read, for use in a worker.
- Inputs are limited to 50 MB (`MAX_LENGTH`). On a developer machine, formatting takes about 0.05 s for 1 MB, 0.6 s for 10 MB and 3 s for 50 MB; `pnpm bench` measures it.
- Nesting is limited to 1000 levels (`MAX_DEPTH`).

## Comparing JSON

- Formatting and the order of keys don't matter. Numbers are compared by value, but never rounded: `1.0` equals `1`, and `9007199254740993` differs from `9007199254740992`. Of duplicate keys, the last one counts.
- `arrays` sets how items are matched:
  - `lcs` (default): the longest common subsequence, so an inserted item doesn't change those after it. With very many equal items, the result can have more changes than necessary.
  - `key`: by the property `key` (default `id`). Finds items that moved. Arrays in which no item has it are compared like `lcs`.
  - `index`: by position.
- `ignoreOrder`: arrays with the same items in another order are equal.
- `ignore`: paths to leave out. `updatedAt`, `*_at` and `meta.id` match at any depth, `$.users[*].id` from the root. `[*]` is any item, `**` or `..` any number of levels, and `['a.b']` a key with special characters.
- Errors and warnings have a `source`: `left`, `right` or `ignore`.
- Each document can have up to 500,000 values (`MAX_TREE_NODES`). Comparing two with 100,000 values takes about 0.4 s on a developer machine.

## Inferring types

Why this isn't a library: [ADR-012](../../docs/adr/012-own-type-inference.md).

- `model.root` is the type of the whole sample, `model.types` has every object type once. A type is a list of `variants` (more than one is a union), and whether it is `nullable`. Without variants, nothing is known: the samples have only `null` or empty arrays there.
- All samples, and all items of an array, are merged. A property that some of the objects lack is `optional`, which is independent of `nullable`. With `nullAsMissing`, a property that is one of them is both, for APIs that don't tell them apart.
- `1` is an `integer`, `1.0` and `1e3` are a `number`. Strings are always a `string`, also when they look like dates or numbers.
- Objects with the same properties share one type, named after the first of them. Empty objects don't.
- Types are named after their key, in the singular for items of arrays. Types that would share a name get their parent's name too: `BillingAddress` and `ShippingAddress`. `reservedNames` are never used. With `ignoreCase`, names that only differ in upper and lower case count as the same.
- Property names are the keys, unless `propertyNaming` is `camel`, `snake` or `pascal`. Emitters have to handle reserved words.
- Objects used as dictionaries, such as `{"id1": {…}, "id2": {…}}`, and types that contain themselves are not recognized.
- All samples together can have up to 500,000 values (`MAX_TREE_NODES`).

## Writing types

```ts
const result = inferTypes(samples, { reservedNames: TYPESCRIPT_RESERVED_NAMES });
if (result.ok) emitTypeScript(result.value, { declaration: "type", exported: false });
```

- `emitTypeScript` writes an `interface` for every object, or a `type` with `declaration: "type"`.
- `emitZod` writes schemas for Zod 4, such as `OrderSchema`, each with its type `Order`.
- Both have a type for the whole sample, also when it is an array or a primitive, and `exported: false` leaves out `export`.
- Properties always have the keys of the JSON, because that is what `JSON.parse` returns. `propertyNaming` has no effect here.
- Optional properties are `a?:` and `.optional()`, nullable ones `| null` and `.nullable()`, and both together `.nullish()`.
- An `integer` is a `number` in both. `z.int()` would reject long IDs, and whole numbers in a sample can be a coincidence.
- Objects that were always empty allow any content. Values of which nothing is known are `unknown`.
- The tests compile the code with the options of `tsc --strict` and parse the samples with the schemas.

### Python, PHP and Java

```ts
const python = { propertyNaming: "snake", reservedNames: PYTHON_RESERVED_NAMES } as const;
const php = {
  propertyNaming: "camel",
  reservedNames: PHP_RESERVED_NAMES,
  ignoreCase: true,
} as const;
const java = {
  propertyNaming: "camel",
  reservedNames: JAVA_RESERVED_NAMES,
  ignoreCase: true,
} as const;
```

- All use the property names of the model, so infer it with one of these options. Names that the language doesn't allow get an underscore.
- `emitPython` writes models for Pydantic 2 and Python 3.10. A field with another name than the key has it as `alias`. A sample that isn't an object becomes a `RootModel`.
- `emitPhp` writes `final readonly` classes for PHP 8.3 with constructor promotion. Comments have the types of arrays, and the key where the property has another name. Objects that were always empty are arrays. Class names ignore upper and lower case in PHP, therefore `ignoreCase`.
- `emitJava` writes one file for Java 17 that has the name of the model, with the other types inside the first. `style` is `record` or `class`. With `jackson`, properties with another name than the key get `@JsonProperty`, otherwise a comment. Primitive types are only for values that are always there.
- In Python and PHP, optional properties have the default value `None` or `null`. In PHP they come last, because the order of parameters matters.
- The tests run `python3 -m py_compile`, `php -l` and `javac` on the code, and read the samples with Pydantic and Jackson. `JACKSON_CLASSPATH` says where the jars of Jackson are: annotations, core and databind. They skip what isn't installed. CI sets `REQUIRE_COMPILERS=1`, so that a missing program is an error there.

## Generating a JSON Schema

- The result is an object, so `JSON.stringify(schema, null, 2)` gives the text. Samples are merged as for types, but nested objects stay where they are instead of getting a name.
- `required` has the properties that every object has. Other properties are allowed, unless `additionalProperties` is `false`. Objects that were always empty allow them in any case.
- A place with several types gets a list, e.g. `"type": ["string", "null"]`. No `anyOf` is needed, because `properties`, `items` and `format` only apply to their own type.
- `enums`: strings become an `enum` if there are at least `minSamples` (default 5) of them and at most `maxDistinct` (default 5) different ones, with two or more values that each appear twice on average. Not next to other types, except `null`.
- `formats`: `date-time`, `email`, `uuid` and `uri`, if every string in a place has it. The checks are stricter than the standards: a `date-time` needs a time zone, and a `uri` needs a host. A format is preferred to an enum.
- `tuples`: two or more arrays with the same length of 2 to 10 and different types at different positions become `prefixItems`, and can't be longer or shorter. Other arrays have `items`.
- The tests check the samples against their schema with Ajv. Ajv ignores the key `__proto__` in `properties`, so with `additionalProperties: false` it rejects objects that have it.
- 100,000 values take about 0.1 s on a developer machine.

## Validating with a JSON Schema

- JSON that breaks the rules is a result: `valid` is `false`, and `violations` has the message, JSONPath, line, column and range of each problem, in the order of the text. At most 1000 are listed (`MAX_VIOLATIONS`), `count` has all.
- It is an error if one of the texts is not JSON, or the schema itself is wrong. `source` is `data` or `schema`. For a wrong schema, `path`, `start` and `end` say where: `invalid-schema`, `unsupported-draft`, `unknown-ref`, `invalid-pattern`, `endless-schema`, `not-a-schema` or `unusable-schema`.
- `start` and `end` are the part to highlight. For objects and arrays it is only the key or the opening bracket, and for properties that are not allowed the key.
- If no schema of an `anyOf` or `oneOf` matches, the reasons of all of them are listed too.
- Only Draft 2020-12, also when `$schema` is missing. Schemas in other files or at other addresses are never loaded.
- Formats are checked. Formats that Ajv doesn't know, such as `idn-email`, give the warning `unknown-format`.
- Numbers are read as JavaScript does it, so very long ones are rounded before they are checked.
- Ajv doesn't check the rules for a property `__proto__`. There is a warning if a schema has them.
- A `pattern` can take very long for some texts. Run it in a worker with a time limit.
- Ajv creates code with `new Function`. A Content Security Policy has to allow `'unsafe-eval'` for the worker's file, which has its own policy. The pages don't need it.
- Import it only in the worker of its tool, because Ajv is a big library.
- 100,000 values take about 0.1 s on a developer machine, with 11,000 violations 0.4 s.
