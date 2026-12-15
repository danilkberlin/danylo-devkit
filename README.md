# Danylo DevKit

Privacy-first developer tools that run in your browser.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/home-dark.svg" />
  <img src="docs/screenshots/home-light.svg" alt="Home page of Danylo DevKit with the tool search and the featured tools" width="100%" />
</picture>

## Screenshots

### JSON Formatter

Format, minify and sort JSON, with clear explanations of syntax errors.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/json-formatter-dark.svg" />
  <img src="docs/screenshots/json-formatter-light.svg" alt="JSON Formatter with minified JSON on the left and the formatted result on the right" width="100%" />
</picture>

### JSON Diff

Compare two JSON documents by structure and go through the changes.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/json-diff-dark.svg" />
  <img src="docs/screenshots/json-diff-light.svg" alt="JSON Diff with two versions of an order and their differences highlighted" width="100%" />
</picture>

### JWT Debugger

Decode JSON Web Tokens, understand their claims and verify their signature.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/jwt-debugger-dark.svg" />
  <img src="docs/screenshots/jwt-debugger-light.svg" alt="JWT Debugger with a token on the left and its decoded header on the right" width="100%" />
</picture>

## Development

Requirements:

- Node.js 26 (see `.nvmrc`)
- pnpm 12: `npm install -g pnpm@12`

```sh
pnpm install
pnpm build
pnpm --filter @devkit/web e2e:install   # once: Playwright browsers for e2e tests
```

| Script              | What it does                                              |
| ------------------- | --------------------------------------------------------- |
| `pnpm build`        | Build all workspaces                                      |
| `pnpm dev`          | Start dev servers                                         |
| `pnpm lint`         | Lint all workspaces                                       |
| `pnpm lint:fix`     | Lint and auto-fix (import order, unused code)             |
| `pnpm typecheck`    | Type-check all workspaces                                 |
| `pnpm test`         | Run unit tests (Vitest) with coverage                     |
| `pnpm bench`        | Run benchmarks, results in `packages/*/bench/`            |
| `pnpm e2e`          | Build, serve `out/` and run Playwright e2e                |
| `pnpm new:tool`     | Create a tool, see [Adding a tool](docs/adding-a-tool.md) |
| `pnpm format`       | Format the repo with Prettier                             |
| `pnpm format:check` | Check formatting without writing                          |

`make` lists short names for these scripts and for the Docker commands below.

Workspace scripts run through [Turborepo](https://turborepo.com), which caches results in `.turbo/`. Shared TypeScript, ESLint and Vitest presets live in `packages/config-*`; Prettier is configured once at the root.

### Docker

An alternative that needs neither Node.js nor pnpm on your machine, only Docker with Compose:

| Command               | What it does                                           |
| --------------------- | ------------------------------------------------------ |
| `make docker-dev`     | Dev server with hot reload on http://localhost:3000    |
| `make docker-preview` | Production build behind nginx on http://localhost:8080 |
| `make docker-down`    | Stop and remove the containers                         |

`WEB_PORT` and `PREVIEW_PORT` change the ports, e.g. `WEB_PORT=3001 make docker-dev`. The site itself is deployed to Cloudflare Pages, not from these images.

## Repository layout

```text
apps/web     Next.js frontend (static export)
apps/api     Laravel API (from release R6)
packages/*   Shared packages and tool logic (@devkit/*)
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the workflow and CI, and the [documentation for contributors](docs/README.md) for the architecture, testing and releases.

## License

[MIT](LICENSE)
