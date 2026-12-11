# @devkit/web

Next.js frontend: App Router, TypeScript (strict), Tailwind CSS v4 and shadcn/ui (Radix). It is built as a static export: `next build` writes plain HTML/JS/CSS to `out/`, with no server at runtime.

| Script             | What it does                                               |
| ------------------ | ---------------------------------------------------------- |
| `pnpm dev`         | Dev server on http://localhost:3000                        |
| `pnpm build`       | Static export to `out/`                                    |
| `pnpm lint`        | ESLint with the shared `@devkit/config-eslint/next` preset |
| `pnpm typecheck`   | Generates route types, then runs `tsc --noEmit`            |
| `pnpm test`        | Vitest (jsdom + Testing Library) with coverage             |
| `pnpm test:watch`  | Vitest in watch mode                                       |
| `pnpm e2e`         | Playwright against `out/` (build first)                    |
| `pnpm e2e:install` | Download Playwright browsers (once)                        |

Imports:

- `@/…` resolves to `src/…`
- `@devkit/…` resolves to workspace packages in `packages/`: add one with `pnpm add @devkit/<name>@workspace:*`. Packages can export TypeScript source directly; Next compiles it.

Tests:

- Unit tests sit next to the code as `*.test.ts(x)`. `jest-dom` matchers are available; Vitest globals are off, so import `describe`/`it`/`expect` from `vitest`.
- E2E tests are `*.e2e.ts`: site-wide checks in `e2e/`, per-tool tests in `src/tools/<id>/`. They run in Chromium, Firefox, WebKit and a 360px mobile viewport against the static export, served by `serve` on port 4173.

Add shadcn/ui components with `pnpm dlx shadcn@latest add <component>` from this directory. They land in `src/components/ui/`. Adapt them to the tokens (no raw colors, no `next-themes`), and show every state on the internal UI kit page, http://localhost:3000/dev/ui. Show toasts with `toast()` from `sonner`; `Toaster` and `TooltipProvider` are mounted in the root layout.

Texts:

- UI texts live in `messages/en.json` (next-intl, ICU syntax): `const t = useTranslations("actions")`, then `t("copy")`. Hard-coded text in components is a lint error; `/dev` pages and tests are exempt. An unknown key fails the type check.
- Tests of components with texts use `render` from `@/test/render`.
- Tool and category names are in their manifests, in English. Other languages can translate them under `manifests` in their catalog.
- To add a language, add it to `src/i18n/config.ts` and create `messages/<locale>.json`. `pnpm build` then also writes `out/<locale>/` and fails when keys are missing. For development: `NEXT_PUBLIC_LOCALE=<locale> pnpm dev`. Why it works this way: [ADR-011](../../docs/adr/011-one-build-per-locale.md).

Static export rules: no API routes, server actions, middleware or `next/image` optimization. Dynamic routes need `generateStaticParams`.
