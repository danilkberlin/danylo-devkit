# @devkit/tools-json

Logic of the JSON tools. Pure TypeScript, no DOM; every function returns a `Result` from `@devkit/core`.

```ts
formatJson('{"b":1,"a":2}', { indent: 2, sortKeys: true });
minifyJson(text);
```

- Numbers and strings are copied from the input, never converted: `9007199254740993`, `1.0` and `\u00e9` stay exactly as they were.
- Errors have a stable `code`, the line and column, an explanation and a fix hint, e.g. `trailing-comma`, `single-quotes`, `unquoted-key`, `comment`, `not-finite`.
- Duplicate keys are kept and reported as warnings (at most 20).
- Nesting is limited to 1000 levels (`MAX_DEPTH`).
