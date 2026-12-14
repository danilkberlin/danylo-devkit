# @devkit/tools-json

Logic of the JSON tools. Pure TypeScript, no DOM; every function returns a `Result` from `@devkit/core`.

```ts
formatJson('{"b":1,"a":2}', { indent: 2, sortKeys: true });
minifyJson(text);
```

`buildTree(text)` reads valid JSON, such as the output of `formatJson`, into a compact list of nodes for a tree view. `jsonPath`, `jsPath`, `copyableValue` and `searchTree` work on its nodes.

`diffJson(left, right, { arrays: "key", key: "id", ignore: ["updatedAt"] })` lists what was added, removed, changed, moved or got another type, each with its JSONPath and range in both texts. For a value that only one text has, `gap` is the offset where the other one lacks it.

`inferTypes(samples, { rootName: "order" })` finds the types of one or more JSON samples, as a model from which code for any language can be written. `emitTypeScript(model)` and `emitZod(model)` write it.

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
- Types are named after their key, in the singular for items of arrays. Types that would share a name get their parent's name too: `BillingAddress` and `ShippingAddress`. `reservedNames` are never used.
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
