# @devkit/tools-json

Logic of the JSON tools. Pure TypeScript, no DOM; every function returns a `Result` from `@devkit/core`.

```ts
formatJson('{"b":1,"a":2}', { indent: 2, sortKeys: true });
minifyJson(text);
```

`buildTree(text)` reads valid JSON, such as the output of `formatJson`, into a compact list of nodes for a tree view. `jsonPath`, `jsPath`, `copyableValue` and `searchTree` work on its nodes.

- Numbers and strings are copied from the input, never converted: `9007199254740993`, `1.0` and `\u00e9` stay exactly as they were.
- Errors have a stable `code`, the line and column, an explanation and a fix hint, e.g. `trailing-comma`, `single-quotes`, `unquoted-key`, `comment`, `not-finite`.
- Duplicate keys are kept and reported as warnings (at most 20).
- `onProgress` reports the part of the input that was read, for use in a worker.
- Inputs are limited to 50 MB (`MAX_LENGTH`). On a developer machine, formatting takes about 0.05 s for 1 MB, 0.6 s for 10 MB and 3 s for 50 MB; `pnpm bench` measures it.
- Nesting is limited to 1000 levels (`MAX_DEPTH`).
