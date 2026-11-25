# @devkit/config-vitest

Shared Vitest presets. Re-export or extend one from a workspace's `vitest.config.ts`:

```ts
export { tools as default } from "@devkit/config-vitest";
```

| Preset    | For                                                                                     |
| --------- | --------------------------------------------------------------------------------------- |
| `base`    | Everything: `src/**/*.test.ts(x)`, V8 coverage over all `src/` files (text, html, lcov) |
| `library` | Pure TypeScript packages: `base` + Node environment                                     |
| `tools`   | `packages/tools-*`: `library` + 80% threshold on lines, functions, branches, statements |

Coverage runs with `vitest run --coverage` (the `test` script); thresholds fail the run when not met. `apps/web` extends `base` with jsdom, React and Testing Library in its own config.

A package that runs tests needs `vitest`, `vite` and `@vitest/coverage-v8` in its `devDependencies`.
