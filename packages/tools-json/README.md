# @devkit/tools-json

Logic of the JSON tools. Pure TypeScript, no DOM; every function returns a `Result` from `@devkit/core`.

```ts
formatJson('{"b":1,"a":2}', { indent: 2, sortKeys: true });
minifyJson(text);
```

`buildTree(text)` reads valid JSON, such as the output of `formatJson`, into a compact list of nodes for a tree view. `jsonPath`, `jsPath`, `copyableValue` and `searchTree` work on its nodes.

`diffJson(left, right, { arrays: "key", key: "id", ignore: ["updatedAt"] })` lists what was added, removed, changed, moved or got another type, each with its JSONPath and range in both texts. For a value that only one text has, `gap` is the offset where the other one lacks it.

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
