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
| `pnpm icons`       | Draws the favicon and app icons from the logo              |

Imports:

- `@/…` resolves to `src/…`
- `@devkit/…` resolves to workspace packages in `packages/`: add one with `pnpm add @devkit/<name>@workspace:*`. Packages can export TypeScript source directly; Next compiles it.

Tests:

- Unit tests sit next to the code as `*.test.ts(x)`. `jest-dom` matchers are available; Vitest globals are off, so import `describe`/`it`/`expect` from `vitest`.
- E2E tests are `*.e2e.ts`: site-wide checks in `e2e/`, per-tool tests in `src/tools/<id>/`. They run in Chromium, Firefox, WebKit and a 360px mobile viewport against the static export, served by `serve` on port 4173.
- `e2e/privacy.e2e.ts` is the privacy guard. For every tool with `runsOn: "client"` in the registry it types a marker into all fields, presses the buttons and fails when a request contains the marker, goes to another site or has a body. New tools are included without any work. It finds fields, tabs, switches, lists and buttons by their roles, and waits for a button named "Reset".

Add shadcn/ui components with `pnpm dlx shadcn@latest add <component>` from this directory. They land in `src/components/ui/`. Adapt them to the tokens (no raw colors, no `next-themes`), and show every state on the internal UI kit page, http://localhost:3000/dev/ui. Show toasts with `toast()` from `sonner`; `Toaster` and `TooltipProvider` are mounted in the root layout.

Texts:

- UI texts live in `messages/en.json` (next-intl, ICU syntax): `const t = useTranslations("actions")`, then `t("copy")`. Hard-coded text in components is a lint error; `/dev` pages and tests are exempt. An unknown key fails the type check.
- Tests of components with texts use `render` from `@/test/render`.
- Tool and category names are in their manifests, in English. Other languages can translate them under `manifests` in their catalog.
- To add a language, add it to `src/i18n/config.ts` and create `messages/<locale>.json`. `pnpm build` then also writes `out/<locale>/` and fails when keys are missing. For development: `NEXT_PUBLIC_LOCALE=<locale> pnpm dev`. Why it works this way: [ADR-011](../../docs/adr/011-one-build-per-locale.md).

Brand:

- The logo is `LogoMark` (`src/components/shell/logo-mark.tsx`); `public/brand/` has it with the name, as SVG for light and dark backgrounds. The shape is defined in `src/lib/brand.ts`.
- `pnpm icons` draws the favicon, the Apple touch icon and the icons of the web manifest from it. It also draws `docs/social-preview.png`, the picture for links to the repository. Run it after changing the logo, and update the SVG files.
- `createOgImage` (`src/lib/og-image.tsx`) draws preview images for social networks, 1200 × 630, while building. `/og/default.png` is the one for pages without their own. Every tool gets `/og/tools/<slug>.png`.

Search engines:

- Set `NEXT_PUBLIC_SITE_URL` to the public address, e.g. `https://example.com`, when building for production. Canonical URLs, link previews, `sitemap.xml` and the structured data contain it. Builds without it tell crawlers in `robots.txt` to stay away, so previews are never indexed.
- Return `pageMetadata()` (`src/lib/page-metadata.ts`) from `generateMetadata` of every public page: title, description, canonical URL and link preview.
- Tools, categories and docs get into `src/app/sitemap.ts` on their own; add other new pages there. Internal pages need `robots: { index: false }` instead.
- Tool pages have schema.org data for the application and its breadcrumb (`src/lib/structured-data.ts`). It has no rating, because there are no reviews: never make one up. Check changes with the [Rich Results Test](https://search.google.com/test/rich-results).

Errors:

- `src/app/not-found.tsx` is the 404 page. It suggests tools by the words in the address (`src/registry/suggest.ts`).
- `src/app/error.tsx` replaces a page that crashed, inside the header and footer. `src/app/global-error.tsx` replaces the whole site when the root layout crashed; its text can't come from the messages.
- Never show the message of an unexpected error or put it into a link: it can contain user input.
- Links to the bug form come from `bugReportUrl` (`src/lib/issue-url.ts`), which fills in the tool, the version of the site and the browser. Parameters are the ids of the fields in `.github/ISSUE_TEMPLATE/`.

Accessibility:

- The root layout renders `<main id="main-content">` and the skip link, so pages start with a plain element, not with their own `<main>`.
- Every focusable element shows a ring: `outline-none focus-visible:ring-3 focus-visible:ring-ring/50`. `tokens.test.ts` checks its contrast.
- `prefers-reduced-motion` turns off all CSS animations and transitions, in `globals.css`. Animations in JavaScript must check it themselves.
- `e2e/a11y.e2e.ts` runs axe in both themes and fails on serious and critical violations. Add new kinds of pages to its list.

Tools:

- `src/tools/json-formatter/` is the reference for new tools: manifest, UI, saved settings, unit and e2e tests. The logic is in `packages/tools-json`.
- `pnpm new:tool` creates a tool with all its files, see [Adding a tool](../../docs/adding-a-tool.md).
- Tools are registered in `src/registry/tools.ts` (manifest) and `src/registry/loaders.ts` (UI), and need documentation, see below.
- On small screens the panes are tabs. Pass `activePane` to `ToolLayout` to open the result after a run and the input on an error.
- Heavy operations run in a worker: `worker.ts` next to the tool exposes them, `useTaskRunner` runs them with progress, cancel and timeout. See [`@devkit/worker`](../../packages/worker/README.md) and the example at `/dev/worker`.
- Save settings with `createToolSettings` and `useToolSettings`. Keep the input in `useToolInput`: it is saved only when the user turns on "Remember input", which `ToolLayout` shows. Storage keys start with `dk:`, so that "Clear local data" finds them.
- `JsonTreeView` (`src/components/json-tree/`) shows any valid JSON as a tree with search, keyboard navigation and copying.
- Add the tool's main actions to the command palette with `useCommand`.
- The catalog at `/tools` lists every registered tool. Its search (`src/registry/search.ts`) covers names, tags, descriptions and `keywords`, so put words people might search for there.

Categories:

- `src/registry/categories.ts` has the name, icon and texts of each category. Every one gets a page at `/categories/<slug>`.
- A category without tools is marked as empty in `/categories`, stays out of the sitemap and asks not to be indexed. This ends with its first tool.

Documentation (`/docs`):

- Pages are MDX files in `content/docs/`, in English. The folders are the sidebar: `index.mdx` is the folder's own page, and every folder needs one.
- Frontmatter: `title`, `description` (one sentence, at most 160 characters) and optionally `order`, the position among the siblings. Invalid frontmatter, unknown code languages and broken MDX fail the build; `pnpm test` also finds broken links between our pages.
- Start sections with `##`; the page title comes from the frontmatter. `<Callout type="note | tip | warning">` needs no import.
- Every tool needs `content/docs/tools/<slug>.mdx` with the 11 sections listed in `src/lib/docs/tool-docs.ts`, in that order. Missing, empty or extra sections fail the build and the tests. "How to use" is also shown on the tool's page, so it has to make sense on its own.
- The search needs no extra work: the build writes every section to `/docs/search-index.json` (`src/lib/docs/entries.ts`). Why it is one file: [ADR-013](../../docs/adr/013-docs-search-in-one-file.md).
- MDX is compiled while building (`src/lib/docs/`), so the browser gets plain HTML. Styles are in `src/styles/prose.css`.

Static export rules: no API routes, server actions, middleware or `next/image` optimization. Dynamic routes need `generateStaticParams`.
