# Contributing

Setup and scripts are in the [README](README.md). By participating you agree to the [Code of Conduct](CODE_OF_CONDUCT.md). Report security issues privately as described in [SECURITY.md](SECURITY.md).

New here? Read the [architecture overview](docs/architecture.md), then [add a tool](docs/adding-a-tool.md). The [coding standards](docs/coding-standards.md) and the [testing guide](docs/testing.md) say what a review looks at. All pages: [docs](docs/README.md).

## Workflow

- Branch from `main`: `feat/DK-123-short-name`, `fix/DK-123-short-name`, `chore/…`.
- To add a tool, start with `pnpm new:tool`, see [Adding a tool](docs/adding-a-tool.md).
- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org): `type(scope): subject`, e.g. `feat(json-formatter): add key sorting (DK-100)`. Types: `feat`, `fix`, `docs`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `style`, `revert`. A `commit-msg` hook (husky + commitlint, installed by `pnpm install`) rejects other messages.
- A `pre-commit` hook ([lint-staged](https://github.com/lint-staged/lint-staged), config in [`lint-staged.config.js`](lint-staged.config.js)) runs Prettier on the staged files and `eslint --fix` on staged code, with the ESLint config of each file's workspace. Fixes are added to the commit; an error that ESLint can't fix stops it. It takes a few seconds; CI runs the full checks anyway, so `git commit --no-verify` skips the hook when you need to.
- One ticket per pull request. PRs are squash-merged, so the **PR title becomes the commit on `main`** and must follow the same format.
- Issues use the forms under **New issue** (bug, feature, new tool). Security problems go through [private reporting](SECURITY.md), never public issues.
- A change that users notice needs a changeset, see [Releasing](docs/releasing.md).
- Before pushing, run what CI runs:

  ```sh
  pnpm format:check && pnpm readme --check && pnpm lint && pnpm dup && pnpm typecheck && pnpm test && pnpm e2e
  ```

  `pnpm format` and `pnpm lint:fix` fix most formatting, import-order and unused-import problems. `pnpm dup` runs [jscpd](https://github.com/kucherenko/jscpd) with [`.jscpd.json`](.jscpd.json) and fails when more than 2% of the source (tests and fixtures left out) is copy-pasted; it prints each clone, so move the shared code into a function or component.

## Continuous integration

| Workflow                                             | Runs on                                          | Job (status check)                                     | What it does                                                                                                                              |
| ---------------------------------------------------- | ------------------------------------------------ | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| [`ci.yml`](.github/workflows/ci.yml)                 | PRs, push to `main`                              | `Lint, typecheck, test, build`                         | `pnpm install --frozen-lockfile`, `format:check`, `readme --check`, `lint`, `dup`, `typecheck`, `test`, `build`                           |
|                                                      |                                                  | `E2E`                                                  | Playwright browsers, then `pnpm e2e` (build + Chromium, Firefox, WebKit, mobile)                                                          |
|                                                      |                                                  | `Benchmarks`                                           | `pnpm bench`: Vitest benchmarks of the tool logic                                                                                         |
|                                                      |                                                  | `Generated code`                                       | Compiles the code that JSON to Types writes with Python, PHP and Java, and reads JSON with Pydantic and Jackson                           |
|                                                      |                                                  | `New tool`                                             | Creates a tool with `pnpm new:tool`, once in an existing and once in a new package, then runs the checks and the build                    |
| [`commitlint.yml`](.github/workflows/commitlint.yml) | PRs (also when the title is edited)              | `Conventional commits`                                 | commitlint on every commit in the PR and on the PR title                                                                                  |
| [`codeql.yml`](.github/workflows/codeql.yml)         | PRs, push to `main`, weekly                      | `Analyze (javascript-typescript)`, `Analyze (actions)` | CodeQL `security-extended` queries for the code and the workflows. Skipped while the repository is private                                |
| [`release.yml`](.github/workflows/release.yml)       | Push to `main`                                   | `Release PR or GitHub Release`                         | Keeps the release PR up to date; after it is merged, tags the version and publishes the release notes, see [Releasing](docs/releasing.md) |
| [`labels.yml`](.github/workflows/labels.yml)         | Push to `main` when `labels.yml` changes, manual | `Sync labels`                                          | Syncs [`.github/labels.yml`](.github/labels.yml) to the repository; dry run on PRs                                                        |

- `Benchmarks` uploads its results as the `benchmarks` artifact (kept 90 days). It has no limits to fail on: shared runners are too noisy. Write benchmarks as `*.bench.ts` next to the code and give the package a `bench` script like the one in `packages/tools-json`.
- The pnpm store is cached by `actions/setup-node`, keyed on `pnpm-lock.yaml`.
- The Turborepo cache (`.turbo/cache`) is saved per job and commit and restored from the most recent run, so unchanged packages are not rebuilt or retested.
- When E2E fails, the Playwright HTML report and traces are uploaded as the `playwright-report` artifact (kept 14 days). Download it from the run's summary page and open `playwright-report/index.html`, or run `pnpm exec playwright show-report <dir>`.
- Newer runs on the same PR cancel older ones.
- Actions are pinned to commit SHAs (version in a comment).

## Releases

A change that users notice needs a file from `pnpm changeset`. Versions are published by merging a pull request that CI keeps up to date, see [Releasing](docs/releasing.md).

## Labels

[`.github/labels.yml`](.github/labels.yml) is the source of truth: add, change or rename labels there (`from_name` renames without losing issues). Labels that aren't in the file are **deleted** on the next sync, including ones created in the GitHub UI.

## Dependency updates

[Renovate](https://docs.renovatebot.com) ([`.github/renovate.json`](.github/renovate.json)) opens update PRs on Monday mornings (Europe/Berlin), labelled `dependencies`. Releases must be 3 days old, GitHub Action SHA pins are kept up to date, monorepos (Next.js, Vitest, typescript-eslint, …) are grouped, and the [Dependency Dashboard](https://docs.renovatebot.com/key-concepts/dashboard/) issue lists everything pending. Held back on purpose, with the reason in the config:

- ESLint 10: `eslint-config-next`'s plugins don't support it yet.
- TypeScript 6.1+ and 7: typescript-eslint supports TypeScript < 6.1.
- Node.js majors: upgraded by hand, LTS lines only.

Remove a hold once its reason is gone.

## Branch protection for `main`

Maintainers configure this once under **Settings → Rules → Rulesets → New ruleset → New branch ruleset**:

| Setting                               | Value                                                                                                                                   |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Ruleset name                          | `main`                                                                                                                                  |
| Enforcement status                    | Active                                                                                                                                  |
| Target branches                       | Include default branch                                                                                                                  |
| Restrict deletions                    | On                                                                                                                                      |
| Block force pushes                    | On                                                                                                                                      |
| Require linear history                | On                                                                                                                                      |
| Require a pull request before merging | On: **1** required approval, dismiss stale approvals on new commits, require conversation resolution, allowed merge method: Squash      |
| Require status checks to pass         | On: require branches to be up to date; checks `Lint, typecheck, test, build`, `E2E` and `Conventional commits` (source: GitHub Actions) |

The status checks only show up in the picker after the workflow has run once, so open a first PR before adding them.

Also under **Settings → General → Pull Requests**: allow only **squash merging**, with the default commit message set to **Pull request title** (otherwise a single-commit PR uses the commit message instead of the checked title).

GitHub doesn't let authors approve their own pull requests. While the project has a single maintainer, add **Repository admin** to the ruleset's bypass list with mode **For pull requests only**: the maintainer can merge their own green PRs, but direct pushes to `main` stay blocked.
