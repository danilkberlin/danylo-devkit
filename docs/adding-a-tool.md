# Adding a tool

One command creates a tool that already works. It is in the catalog, has its own page, documentation and tests, and only changes text to upper case. You replace that example step by step. [Below](#example-from-the-first-command-to-a-pull-request) is a complete example.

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

It also adds the tool to `src/registry/tools.ts` and `src/registry/loaders.ts`, its texts to `messages/en.json` and a link to the list of the documentation, all in `apps/web`, and updates the table of tools in the README.

## Example: from the first command to a pull request

This makes a small tool that writes text backwards. Do it once to learn the steps; you don't have to keep the result.

### 1. Set up and create the tool

Install Node.js and pnpm as described in the [README](../README.md#development). If you can't push to this repository, fork it and clone your fork. Then:

```sh
pnpm install
git switch -c feat/text-reverser
pnpm new:tool "Text Reverser" --category utilities --description "Write text backwards."
pnpm dev
```

Open http://localhost:3000/tools/text-reverser. The tool works, but still changes text to upper case. Keep `pnpm dev` running: the page updates when you save a file.

### 2. Write the logic

In `packages/tools-utils/src/text-reverser/convert.ts`, replace the comment with the `TODO` and the last line of the function:

```ts
/** Writes text backwards. Characters outside the basic plane, such as emoji, stay whole. */
export function convertTextReverser(text: string): Result<string> {
  // The check of the length stays.
  return ok([...text].toReversed().join(""));
}
```

In `convert.test.ts` next to it, replace the test "converts text":

```ts
it("writes text backwards", () => {
  expect(convertTextReverser("Hello")).toEqual({ ok: true, value: "olleH", warnings: [] });
});

it("keeps emoji whole", () => {
  expect(convertTextReverser("a😀")).toMatchObject({ value: "😀a" });
});
```

```sh
pnpm --filter @devkit/tools-utils exec vitest run src/text-reverser
```

### 3. Adapt the UI and its tests

The UI needs no change for this tool. Its texts are in `apps/web/messages/en.json`, under `textReverser`. The tests in `apps/web/src/tools/text-reverser/` still expect upper case:

| File                     | Replace   | With      |
| ------------------------ | --------- | --------- |
| `text-reverser.test.tsx` | `"ABC"`   | `"cba"`   |
|                          | `"HELLO"` | `"olleH"` |
| `text-reverser.e2e.ts`   | `"ABC"`   | `"cba"`   |
|                          | `"HELLO"` | `"olleH"` |

### 4. Write the documentation

In `apps/web/content/docs/tools/text-reverser.mdx`, change the output example from `HELLO` to `olleH` and replace every `TODO`. `docs.test.ts` fails when the example isn't what the tool returns.

```sh
pnpm --filter @devkit/web exec vitest run src/tools/text-reverser src/lib/docs
git grep --untracked -n TODO -- packages/tools-utils apps/web/src/tools apps/web/content
```

The second command must find nothing.

### 5. Check everything

```sh
pnpm format
pnpm readme
pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm --filter @devkit/web exec playwright test src/tools/text-reverser e2e/privacy --project=chromium
```

The last command needs the Playwright browsers, see [Testing](testing.md#running-tests). CI also runs the other browsers.

### 6. Open a pull request

Commit the files, also the one in `.changeset/`, with a message like `feat(text-reverser): add Text Reverser`. The [workflow](../CONTRIBUTING.md#workflow) has the rules for messages and pull requests. Was this only practice? Then delete the branch instead.

## Checklist for a real tool

1. Write the logic and its tests. Return a `Result` from `@devkit/core`: wrong input is an error with a message and, if possible, a position, never an exception.
2. Add `keywords`, `related` tools and an icon from `src/registry/icons.ts` to the manifest. After changing the name, the description or the category, run `pnpm readme`.
3. Build the UI. `apps/web/src/tools/json-formatter/` is the reference, and the [README of the site](../apps/web/README.md) describes the shared parts: settings, files, shortcuts and workers. Texts belong in `messages/en.json`.
4. Write the documentation. Every section has to stay, in the same order.
5. Search for `TODO` in the new files: none may be left. The description is also in the documentation and in the changeset.
6. Read the [coding standards](coding-standards.md) and the [testing guide](testing.md), then run the checks from [CONTRIBUTING.md](../CONTRIBUTING.md#workflow).

Tools with `runsOn: "client"` must not send the input anywhere. `e2e/privacy.e2e.ts` tests that for every tool, also for yours.

## Changing the generator

It is in `apps/web/scripts/new-tool/`, with a template for each file in `templates/`. CI creates a tool with it and runs all checks, so templates that no longer fit the code fail there.
