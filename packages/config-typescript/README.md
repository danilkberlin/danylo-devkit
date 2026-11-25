# @devkit/config-typescript

Shared `tsconfig` presets. Extend one from a workspace's `tsconfig.json`:

```json
{ "extends": "@devkit/config-typescript/library.json" }
```

| Preset         | For                                                                                                                                 |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `base.json`    | Strict defaults shared by every preset (`strict`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`, bundler resolution, `noEmit`) |
| `library.json` | Pure TypeScript packages (`packages/tools-*`, `core`). No DOM types: tool logic must not touch the DOM                              |
| `nextjs.json`  | `apps/web` (DOM, JSX, Next.js plugin)                                                                                               |

`include`, `exclude` and `paths` are resolved relative to the file that declares them, so set them in the workspace's own `tsconfig.json`, not here.
