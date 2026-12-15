# Coding standards

Prettier, ESLint and TypeScript check most rules. `pnpm format` and `pnpm lint:fix` repair what they can, for example the order of imports. This page has the rules that a person has to check.

## TypeScript

- `any` is an error. Use `unknown` and check the value.
- Array access can be `undefined` (`noUncheckedIndexedAccess`). Handle that case instead of adding `!`.
- Import types with `import { type Name }`.
- Prefix a variable that is unused on purpose with `_`.

## Logic of tools

- It belongs in `packages/tools-*`. No DOM, no React, no storage, no network.
- Wrong input is an expected case: exported functions return `err({ code, message, hint, line, column })` and never throw. A parser may throw its own error inside, if the exported function turns it into a result.
- `code` is kebab-case and never changes. `message` says what is wrong, `hint` how to fix it.
- Set a limit for the size of the input. A clear error is better than a frozen tab.
- Say in the error where the problem is, but don't repeat long or secret input.

## UI

- Start with `ToolLayout` and the parts in `apps/web/src/components/tool/`. They bring tabs on small screens, shortcuts, the status and "Remember input".
- Texts belong in `apps/web/messages/en.json`. Hard-coded text is a lint error.
- Colors come from the tokens in `src/styles/tokens.css`, so that both themes work. No raw colors.
- Everything works with the keyboard, has a visible focus and an accessible name, and fits a screen 360px wide.
- Operations that can take long run in a worker, see [`@devkit/worker`](../packages/worker/README.md).

## Privacy

- Client tools make no requests with user input. No exceptions, also not for error reports.
- Save input only with `useToolInput`, and settings with `createToolSettings`. Never put input into settings, URLs or logs.
- Never show the message of an unexpected error: it can contain input.

## Dependencies

Every dependency is code that people download. Before adding one, check its size, license and maintenance, and whether a few lines of our own would do. Say why you need it in the pull request. Load a big library only on the page of its tool.

## Names and comments

- Files and folders are kebab-case, components PascalCase, constants that are limits or keys `UPPER_CASE`.
- Name things after what they do for the reader: `WORKER_THRESHOLD`, not `LIMIT2`.
- A comment says why, not what. Delete code instead of commenting it out.
- Exported functions with rules that the types don't show have a short `/** … */`.

## Texts for users

- Short sentences and simple words. Many readers are not native speakers.
- Say what to do: "Use a smaller part of it", not "Invalid input size".
