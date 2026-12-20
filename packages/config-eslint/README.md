# @devkit/config-eslint

Shared ESLint flat configs. Re-export one from a workspace's `eslint.config.js`:

```js
export { default } from "@devkit/config-eslint/base"; // or /next for apps/web
```

| Preset | Includes                                                                                                                                                                                                                                                                                                                                                |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `base` | `@eslint/js` recommended, `typescript-eslint` recommended **type-checked** (via the project service), `no-explicit-any`, `consistent-type-imports`, import sorting (`simple-import-sort`), unused imports/vars (`unused-imports`), SonarJS recommended (code smells, cognitive complexity 15), `complexity` 20, `max-depth` 4, `eslint-config-prettier` |
| `next` | `eslint-config-next` (core web vitals + TypeScript) on top of `base`                                                                                                                                                                                                                                                                                    |

Import groups, in order: side effects (CSS), `node:` built-ins, packages, `@devkit/*`, `@/`, relative. Prefix intentionally unused variables or arguments with `_`.

Type-checked rules need a `tsconfig.json` in the workspace that includes the linted TS files. Plain JS files (configs) are linted without type information.

## Complexity limits

`sonarjs/cognitive-complexity` (15), `complexity` (20) and `max-depth` (4) apply to new code; tests are exempt. Files written before the limits are listed in their workspace's config with `complexityBaseline`, like a PHPStan baseline:

```js
import { defineConfig } from "eslint/config";

import base, { complexityBaseline } from "@devkit/config-eslint/base";

export default defineConfig([...base, complexityBaseline(["src/curl/parse.ts"])]);
```

When you change a function in one of those files, split it until it meets the limits, and take the file off the list. A SonarJS rule that is wrong for one line is turned off on that line with `// eslint-disable-next-line <rule> -- <reason>`; the rules turned off everywhere have their reason in `base.js`.

Formatting is Prettier's job (root `prettier.config.js`), not ESLint's.
