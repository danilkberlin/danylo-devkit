# Testing

## Which test for what

| You changed                    | Write                                                    | Where                                   |
| ------------------------------ | -------------------------------------------------------- | --------------------------------------- |
| Logic of a tool                | Unit tests: normal input, edge cases and wrong input     | `*.test.ts` next to the code            |
| Encoding, parsing, formatting  | Also a property-based test with fast-check               | the same file                           |
| An operation that can be slow  | Also a benchmark                                         | `*.bench.ts` next to the code           |
| UI of a tool                   | A component test with Testing Library                    | `apps/web/src/tools/<id>/<id>.test.tsx` |
| Examples in the docs of a tool | A test that compares them with the real output           | `apps/web/src/tools/<id>/docs.test.ts`  |
| What a user does with a tool   | An e2e test: the main task, an error and a narrow screen | `apps/web/src/tools/<id>/<id>.e2e.ts`   |
| Something on all pages         | An e2e test                                              | `apps/web/e2e/`                         |
| A bug                          | A test that fails without the fix                        | the lowest level that can show the bug  |

Test details in unit tests and leave the e2e tests few: they take minutes, because they run in four browser setups.

## Running tests

```sh
pnpm test                                      # all unit tests, with coverage
pnpm --filter @devkit/tools-json exec vitest   # one package, again after every change
pnpm --filter @devkit/web exec vitest run src/tools/base64   # one folder of the site
```

Turborepo skips packages that didn't change. `pnpm test --force` runs everything.

E2E tests need the browsers once, with `pnpm --filter @devkit/web e2e:install`. It also installs system packages and may ask for your password. `pnpm e2e` builds the site and runs everything. For one tool in one browser:

```sh
pnpm build
pnpm --filter @devkit/web exec playwright test src/tools/base64 --project=chromium
```

The projects are `chromium`, `firefox`, `webkit` and `mobile`. The tests use the finished site in `out/`, so **build again after every change**, or you test the old version. Add `--ui` to see each step, or open the last report with `pnpm --filter @devkit/web exec playwright show-report`.

## Writing unit tests

- Import `describe`, `it` and `expect` from `vitest`.
- Logic is pure: no mocks needed. Pass the time, the time zone or random values as arguments.
- Check the `code` of an error, and its `line` and `column` when it has them.
- Packages in `packages/tools-*` need 80% coverage of lines, functions, branches and statements. `pnpm test` fails below that.
- A property-based test says what is true for any input, for example that decoding gives back what was encoded:

  ```ts
  fc.assert(fc.property(fc.string({ unit: "binary" }), (text) => decode(encode(text)) === text));
  ```

- In component tests, use `render` from `@/test/render`, which adds the texts. Find elements by role and name, as a user would.
- jsdom has no layout and no workers. Test sizes, scrolling and workers in e2e tests.

## Writing e2e tests

- Find elements with `getByRole` and their visible name, not with CSS classes.
- Never wait for a fixed time. `await expect(…)` waits until it is true.
- On a narrow screen, the input and the result are behind tabs. The test that `pnpm new:tool` creates shows how to handle that.

## Tests that include your tool automatically

- **Privacy** (`e2e/privacy.e2e.ts`): uses every client tool and checks all requests. It needs a button named "Reset".
- **Manifests**: ids, names and related tools are valid.
- **Documentation**: all 11 sections exist, and links between pages work.

**Accessibility** (`e2e/a11y.e2e.ts`) runs axe on a list of pages. Add a page when yours has a new kind of UI.

## Benchmarks

`pnpm bench` runs them and writes the results to `packages/*/bench/`. They have no limits that could fail, because results depend on the computer: compare runs from before and after your change on the same one. A new package needs the `bench` script from `packages/tools-json/package.json`.
