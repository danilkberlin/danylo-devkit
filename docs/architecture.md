# Architecture

Danylo DevKit is a static website. `pnpm build` writes plain HTML, CSS and JavaScript to `apps/web/out/`, and the tools run in the browser. There is no server that could receive what people type.

## Parts

```mermaid
flowchart TD
  web["apps/web<br/>pages, UI of the tools"] --> tools["packages/tools-*<br/>logic of the tools"]
  web --> editor["packages/editor<br/>code editor"]
  web --> worker["packages/worker<br/>background tasks"]
  tools --> core["packages/core<br/>Result, ToolError"]
  editor --> core
  worker --> core
```

| Part                                    | What it does                                                                            |
| --------------------------------------- | --------------------------------------------------------------------------------------- |
| [`apps/web`](../apps/web/README.md)     | Next.js site: pages, catalog, documentation and the UI of every tool                    |
| `packages/tools-*`                      | The logic of the tools, by topic. Pure TypeScript                                       |
| [`packages/core`](../packages/core)     | `Result` and `ToolError`, which every tool function returns, and text positions         |
| [`packages/editor`](../packages/editor) | React component around CodeMirror 6                                                     |
| [`packages/worker`](../packages/worker) | Runs functions in a Web Worker, with progress, cancel and timeout                       |
| `packages/config-*`                     | Shared presets for TypeScript, ESLint and Vitest                                        |
| [`apps/api`](../apps/api)               | Placeholder. A Laravel API comes later, only for tools that can't work without a server |

Arrows only go down: a package never imports from `apps/web`. A tools package can use another one, e.g. `tools-security` uses the JSON parser of `tools-json`.

Packages are not built. They export their TypeScript source, and Next.js compiles it together with the site.

## Parts of a tool

| Layer         | Where                                  | Rule                                                     |
| ------------- | -------------------------------------- | -------------------------------------------------------- |
| Logic         | `packages/tools-<package>/src/`        | Functions without DOM or React that return a `Result`    |
| Manifest      | `apps/web/src/tools/<id>/manifest.ts`  | Plain data: name, category, tags. Never imports the UI   |
| UI            | `apps/web/src/tools/<id>/<id>.tsx`     | Built from the shared `ToolLayout`, `Editor` and buttons |
| Worker        | `apps/web/src/tools/<id>/worker.ts`    | Only for tools with slow operations                      |
| Documentation | `apps/web/content/docs/tools/<id>.mdx` | The same 11 sections for every tool                      |

The logic is separate from the UI so that it can be tested without a browser, run in a worker and be used by several tools.

## How a tool gets on the site

1. `src/registry/tools.ts` lists the manifests. The catalog, search, categories, sitemap and preview images are made from this list, so there is nothing else to update.
2. The root layout validates all manifests. A mistake, such as a duplicate id or an unknown related tool, fails the build.
3. `src/app/tools/[slug]/page.tsx` writes one HTML page per manifest, with the "How to use" section of its documentation.
4. In the browser, `ToolLoader` finds the UI in `src/registry/loaders.ts` and imports it. Each tool is a separate chunk that only its own page loads.

## What happens with the input

1. The user types into an `Editor`, and the UI calls the logic. A few tools hand long texts to a worker, so that the page stays responsive.
2. The logic returns `{ ok: true, value, warnings }` or `{ ok: false, error }`.
3. `ToolLayout` shows the result, and `StatusPanel` the error with a link to its position.

The input stays in memory. It is saved in `localStorage` only when the user turns on "Remember input". Settings, favorites and recent tools are saved there too. All keys start with `dk:`, and "Clear local data" deletes them.

`e2e/privacy.e2e.ts` enforces this: it uses every tool with `runsOn: "client"` and fails when the input appears in a request.

## Decisions

| Decision                                  | Why                                                                         |
| ----------------------------------------- | --------------------------------------------------------------------------- |
| One repository (pnpm, Turborepo)          | A change to the logic, the UI and the docs of a tool is one pull request    |
| Static export instead of a Next.js server | Cheap to host, and no server that could see user input                      |
| Logic in packages without DOM             | Easy to test, and it runs in a worker                                       |
| CodeMirror 6, not Monaco                  | Smaller, works on phones and loads languages one by one                     |
| Documentation as MDX in the site          | It is next to the tool, and tests compare its examples with the real output |
| One build per language                    | [ADR-011](adr/011-one-build-per-locale.md)                                  |
| Own type inference for JSON to Types      | [ADR-012](adr/012-own-type-inference.md)                                    |
| Search index of the docs in one file      | [ADR-013](adr/013-docs-search-in-one-file.md)                               |

Write down a decision that is hard to reverse or that others will question: copy the structure of an existing file in [`docs/adr/`](adr) and use the next number.
