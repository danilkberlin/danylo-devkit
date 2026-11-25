# Danylo DevKit

Privacy-first developer tools that run in your browser.

## Development

Requirements:

- Node.js 26 (see `.nvmrc`)
- pnpm 12: `npm install -g pnpm@12`

```sh
pnpm install
pnpm build
```

| Script | What it does |
|---|---|
| `pnpm build` | Build all workspaces |
| `pnpm dev` | Start dev servers |
| `pnpm lint` | Lint all workspaces |
| `pnpm typecheck` | Type-check all workspaces |
| `pnpm test` | Run unit tests |

All scripts run through [Turborepo](https://turborepo.com), which caches results in `.turbo/`.

## Repository layout

```text
apps/web     Next.js frontend (static export)
apps/api     Laravel API (from release R6)
packages/*   Shared packages and tool logic (@devkit/*)
```

## License

[MIT](LICENSE)
