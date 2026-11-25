# @devkit/config-eslint

Shared ESLint flat configs. Re-export one from a workspace's `eslint.config.js`:

```js
export { default } from "@devkit/config-eslint/base"; // or /next for apps/web
```

| Preset | Includes                                                                                                                                                                                                                                                    |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `base` | `@eslint/js` recommended, `typescript-eslint` recommended **type-checked** (via the project service), `no-explicit-any`, `consistent-type-imports`, import sorting (`simple-import-sort`), unused imports/vars (`unused-imports`), `eslint-config-prettier` |
| `next` | `eslint-config-next` (core web vitals + TypeScript) on top of `base`                                                                                                                                                                                        |

Import groups, in order: side effects (CSS), `node:` built-ins, packages, `@devkit/*`, `@/`, relative. Prefix intentionally unused variables or arguments with `_`.

Type-checked rules need a `tsconfig.json` in the workspace that includes the linted TS files. Plain JS files (configs) are linted without type information.

Formatting is Prettier's job (root `prettier.config.js`), not ESLint's.
