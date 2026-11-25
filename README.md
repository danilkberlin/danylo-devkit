# Danylo DevKit

Privacy-first developer tools that run in your browser.

## Development

Requirements:

- Node.js 26 (see `.nvmrc`)
- pnpm 12: `npm install -g pnpm@12`

```sh
pnpm install
pnpm build
pnpm --filter @devkit/web e2e:install   # once: Playwright browsers for e2e tests
```

| Script              | What it does                                  |
| ------------------- | --------------------------------------------- |
| `pnpm build`        | Build all workspaces                          |
| `pnpm dev`          | Start dev servers                             |
| `pnpm lint`         | Lint all workspaces                           |
| `pnpm lint:fix`     | Lint and auto-fix (import order, unused code) |
| `pnpm typecheck`    | Type-check all workspaces                     |
| `pnpm test`         | Run unit tests (Vitest) with coverage         |
| `pnpm e2e`          | Build, serve `out/` and run Playwright e2e    |
| `pnpm format`       | Format the repo with Prettier                 |
| `pnpm format:check` | Check formatting without writing              |

Workspace scripts run through [Turborepo](https://turborepo.com), which caches results in `.turbo/`. Shared TypeScript, ESLint and Vitest presets live in `packages/config-*`; Prettier is configured once at the root.

## Repository layout

```text
apps/web     Next.js frontend (static export)
apps/api     Laravel API (from release R6)
packages/*   Shared packages and tool logic (@devkit/*)
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the workflow, CI and branch protection.

## License

[MIT](LICENSE)
