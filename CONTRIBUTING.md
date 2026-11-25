# Contributing

Setup and scripts are in the [README](README.md). By participating you agree to the [Code of Conduct](CODE_OF_CONDUCT.md). Report security issues privately as described in [SECURITY.md](SECURITY.md).

## Workflow

- Branch from `main`: `feat/DK-123-short-name`, `fix/DK-123-short-name`, `chore/…`.
- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org): `feat(json-formatter): add key sorting (DK-100)`.
- One ticket per pull request. PRs are squash-merged.
- Before pushing, run what CI runs:

  ```sh
  pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm e2e
  ```

  `pnpm format` and `pnpm lint:fix` fix most formatting, import-order and unused-import problems.

## Continuous integration

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on every pull request and on every push to `main`. It has two parallel jobs:

| Job (status check)             | Steps                                                                                  |
| ------------------------------ | -------------------------------------------------------------------------------------- |
| `Lint, typecheck, test, build` | `pnpm install --frozen-lockfile`, `format:check`, `lint`, `typecheck`, `test`, `build` |
| `E2E`                          | Playwright browsers, then `pnpm e2e` (build + Chromium, Firefox, WebKit, mobile)       |

- The pnpm store is cached by `actions/setup-node`, keyed on `pnpm-lock.yaml`.
- The Turborepo cache (`.turbo/cache`) is saved per job and commit and restored from the most recent run, so unchanged packages are not rebuilt or retested.
- When E2E fails, the Playwright HTML report and traces are uploaded as the `playwright-report` artifact (kept 14 days). Download it from the run's summary page and open `playwright-report/index.html`, or run `pnpm exec playwright show-report <dir>`.
- Newer runs on the same PR cancel older ones.
- Actions are pinned to commit SHAs (version in a comment).

## Branch protection for `main`

Maintainers configure this once under **Settings → Rules → Rulesets → New ruleset → New branch ruleset**:

| Setting                               | Value                                                                                                                              |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Ruleset name                          | `main`                                                                                                                             |
| Enforcement status                    | Active                                                                                                                             |
| Target branches                       | Include default branch                                                                                                             |
| Restrict deletions                    | On                                                                                                                                 |
| Block force pushes                    | On                                                                                                                                 |
| Require linear history                | On                                                                                                                                 |
| Require a pull request before merging | On: **1** required approval, dismiss stale approvals on new commits, require conversation resolution, allowed merge method: Squash |
| Require status checks to pass         | On: require branches to be up to date; checks `Lint, typecheck, test, build` and `E2E` (source: GitHub Actions)                    |

The status checks only show up in the picker after the workflow has run once, so open a first PR before adding them.

GitHub doesn't let authors approve their own pull requests. While the project has a single maintainer, add **Repository admin** to the ruleset's bypass list with mode **For pull requests only**: the maintainer can merge their own green PRs, but direct pushes to `main` stay blocked.
