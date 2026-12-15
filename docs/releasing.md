# Releasing

The site has one version, in `apps/web/package.json`. It is shown in the footer. The packages in `packages/*` are internal and have none.

## In your pull request

Run `pnpm changeset` when users will notice the change. Choose `@devkit/web` and the kind of change, and describe it for users, not for developers. Commit the file it creates in `.changeset/`. Refactorings, tests, docs for contributors and CI changes don't need one. `pnpm new:tool` creates the file for a new tool.

| Kind    | When                                                  |
| ------- | ----------------------------------------------------- |
| `minor` | A new tool or feature                                 |
| `patch` | A fix or a small improvement                          |
| `major` | Something people rely on is gone or works differently |

## Publishing a version

For maintainers:

1. After each merge to `main`, [Changesets](https://changesets.dev) collects the new files in a pull request named "chore: release a new version". It has the new version and [`CHANGELOG.md`](../apps/web/CHANGELOG.md).
2. Read the changelog in it. To change a text, edit the file in `.changeset/` on `main`: the pull request is updated.
3. GitHub doesn't start workflows for pull requests that a workflow opened. Close and reopen it to run the checks.
4. Merge it. That is the release: it creates the tag `@devkit/web@<version>` and a GitHub Release with the changelog.

You decide when to merge it. Until then, it collects more changes.

## When a release has a bug

Fix it in a normal pull request with a `patch` changeset, then merge the release pull request. Don't move or delete tags that are published.

## Setup

Once per repository, turn on **Settings → Actions → General → Allow GitHub Actions to create and approve pull requests**.
