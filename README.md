# Danylo DevKit

Privacy-first developer tools that run in your browser.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/home-dark.svg" />
  <img src="docs/screenshots/home-light.svg" alt="Home page of Danylo DevKit with the tool search and the featured tools" width="100%" />
</picture>

## Tools

<!-- tools:start, written by `pnpm readme` -->

| Tool                                                                         | Category  | What it does                                                                               |
| ---------------------------------------------------------------------------- | --------- | ------------------------------------------------------------------------------------------ |
| [JSON Diff](apps/web/content/docs/tools/json-diff.mdx)                       | JSON      | Compare two JSON documents by structure and go through the changes.                        |
| [JSON Formatter](apps/web/content/docs/tools/json-formatter.mdx)             | JSON      | Format, minify and sort JSON, with clear explanations of syntax errors.                    |
| [JSON to Types](apps/web/content/docs/tools/json-to-types.mdx)               | JSON      | Turn sample JSON into TypeScript types or Zod schemas.                                     |
| [Hash Generator](apps/web/content/docs/tools/hash-generator.mdx)             | Security  | Calculate MD5, SHA-1, SHA-2, SHA-3 and HMAC of text or files, and compare with a checksum. |
| [JWT Debugger](apps/web/content/docs/tools/jwt-debugger.mdx)                 | Security  | Decode JSON Web Tokens, understand their claims and verify their signature.                |
| [UUID Generator & Inspector](apps/web/content/docs/tools/uuid-generator.mdx) | Security  | Generate UUIDs of version 4, 7, 1 and 5, and see what a UUID says about itself.            |
| [SQL Formatter](apps/web/content/docs/tools/sql-formatter.mdx)               | Database  | Format or minify SQL for PostgreSQL, MySQL, SQLite and 17 other dialects.                  |
| [Cron Expression Parser](apps/web/content/docs/tools/cron-parser.mdx)        | DevOps    | Read, build and check cron expressions for Unix and Quartz, and see the next runs.         |
| [Environment Diff](apps/web/content/docs/tools/env-diff.mdx)                 | DevOps    | Compare two .env files and find missing variables, without showing their values.           |
| [Base64 Encoder & Decoder](apps/web/content/docs/tools/base64.mdx)           | Utilities | Convert text and files to Base64, Base64URL or data URLs and back, with a preview.         |
| [Timestamp Converter](apps/web/content/docs/tools/timestamp-converter.mdx)   | Utilities | Convert Unix time, ISO 8601 and RFC 2822 dates into each other, in any time zone.          |
| [URL Encoder, Decoder & Parser](apps/web/content/docs/tools/url-encoder.mdx) | Utilities | Encode and decode URLs, split them into parts and edit their query parameters.             |

<!-- tools:end -->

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
| `pnpm readme`       | Update the table of tools above                           |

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
