# Adding a tool

One command creates a tool that already works. It is in the catalog, has its own page, documentation and tests, and only changes text to upper case. You replace that example step by step.

```sh
pnpm new:tool "JSON Schema Validator" --category json --description "Check JSON against a schema."
pnpm dev   # http://localhost:3000/tools/json-schema-validator
```

| Option          | What it is                                                                                       |
| --------------- | ------------------------------------------------------------------------------------------------ |
| `--category`    | `json`, `security`, `http`, `database`, `devops`, `webhooks` or `utilities`. Required            |
| `--description` | One sentence, at most 160 characters. Search engines and the tool card show it                   |
| `--id`          | Kebab-case id and address. Made from the name by default. Never change the id after a release    |
| `--package`     | Package for the logic, e.g. `json` for `@devkit/tools-json`. By default, the one of the category |

If the package doesn't exist yet, the command creates it, adds it to the site and runs `pnpm install`. When a name or an option is wrong, nothing is changed.

## What you get

| Files                                          | What they are                                         |
| ---------------------------------------------- | ----------------------------------------------------- |
| `packages/tools-<package>/src/<id>/convert.ts` | The logic, with its unit test. No DOM and no React    |
| `apps/web/src/tools/<id>/manifest.ts`          | Name, category, tags and search terms                 |
| `apps/web/src/tools/<id>/<id>.tsx`             | The UI, with a unit test and an e2e test              |
| `apps/web/content/docs/tools/<id>.mdx`         | The documentation. `docs.test.ts` checks its examples |
| `.changeset/<id>.md`                           | The entry for the changelog                           |

It also adds the tool to `src/registry/tools.ts` and `src/registry/loaders.ts`, its texts to `messages/en.json` and a link to the list of the documentation, all in `apps/web`.

## What to do next

1. Write the logic and its tests. Return a `Result` from `@devkit/core`: wrong input is an error with a message and, if possible, a position, never an exception.
2. Add `keywords`, `related` tools and an icon from `src/registry/icons.ts` to the manifest.
3. Build the UI. `apps/web/src/tools/json-formatter/` is the reference, and the [README of the site](../apps/web/README.md) describes the shared parts: settings, files, shortcuts and workers. Texts belong in `messages/en.json`.
4. Write the documentation. Every section has to stay, in the same order.
5. Search for `TODO` in the new files: none may be left. The description is also in the documentation and in the changeset.
6. Run the checks from [CONTRIBUTING.md](../CONTRIBUTING.md#workflow).

Tools with `runsOn: "client"` must not send the input anywhere. `e2e/privacy.e2e.ts` tests that for every tool, also for yours.

## Changing the generator

It is in `apps/web/scripts/new-tool/`, with a template for each file in `templates/`. CI creates a tool with it and runs all checks, so templates that no longer fit the code fail there.
