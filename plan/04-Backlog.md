# Danylo DevKit — Product Backlog

> Tickets are written in English so they can be copied 1:1 into GitHub Issues. Estimates use Fibonacci story points (3 / 5 / 8 / 13). Sprint numbers are the indicative plan from `03-Roadmap.md` (2-week sprints, ~28 SP capacity).

**Total:** 139 tickets · 782 SP · 28 epics · 8 releases

## Summary by release

| Release | Name | Scope | Tickets | SP |
|---|---|---|---:|---:|
| R1 | v0.5 Public Beta | Foundation + JSON Formatter, JWT, UUID, Hash, Base64, URL, Timestamp | 48 | 247 |
| R2 | v1.0 MVP Launch | JSON Diff, JSON→TS/Zod, SQL Formatter, Cron, Env Diff, polish & launch | 21 | 109 |
| R3 | v1.1 More Tools | JSON Schema, more type emitters, Regex, cURL Converter, HTTP Headers (paste) | 17 | 96 |
| R4 | v1.2 Database Deep-Dive | SQL Explain Visualizer, Schema Visualizer (PostgreSQL) | 9 | 56 |
| R5 | v1.3 API Playground | Browser-based API client | 6 | 34 |
| R6 | v2.0 Backend & Webhooks | Laravel API, infrastructure, Webhook Inspector | 18 | 111 |
| R7 | v2.1 Webhooks Pro | Signatures, replay, presets, Event Payload Viewer, Headers URL mode | 9 | 60 |
| R8 | v2.2 Expansion | German locale, Dockerfile Helper, Playground advanced, MySQL DDL | 11 | 69 |

## Summary by epic

| Epic | Name | Tickets | SP |
|---|---|---:|---:|
| E00 | Repository & Tooling | 6 | 24 |
| E01 | Design System & App Shell | 6 | 26 |
| E02 | Tool Framework | 8 | 47 |
| E03 | Discovery: Home, Catalog, Palette, SEO | 9 | 41 |
| E04 | Documentation & i18n Infrastructure | 6 | 31 |
| E05 | Frontend Delivery & Quality | 4 | 16 |
| E06 | Launch & Compliance | 4 | 19 |
| E10 | JSON Formatter | 5 | 32 |
| E11 | JSON Diff | 3 | 19 |
| E12 | JSON to Types | 7 | 34 |
| E13 | JSON Schema | 4 | 21 |
| E20 | JWT Debugger | 4 | 21 |
| E21 | UUID & Hash Generators | 2 | 13 |
| E30 | Encoding & Time Utilities | 3 | 15 |
| E31 | Regex Tester | 2 | 16 |
| E40 | SQL Formatter | 2 | 10 |
| E41 | SQL Explain Visualizer | 5 | 32 |
| E42 | Database Schema Visualizer | 5 | 32 |
| E50 | Cron Expression Parser | 2 | 16 |
| E51 | Environment Diff | 2 | 10 |
| E52 | Dockerfile Helper | 2 | 13 |
| E60 | cURL Converter | 4 | 23 |
| E61 | HTTP Headers Analyzer | 4 | 26 |
| E70 | API Playground | 10 | 61 |
| E80 | Backend Platform (Laravel) | 7 | 44 |
| E81 | Webhook Inspector | 11 | 67 |
| E82 | Webhooks Advanced & Event Payloads | 8 | 52 |
| E90 | German Localization | 4 | 21 |

## Ticket index

| ID | Title | Epic | Release | Sprint | SP |
|---|---|---|---|---:|---:|
| [DK-001](#dk-001) | Initialize monorepo with pnpm workspaces and Turborepo | E00 | R1 | S1 | 3 |
| [DK-002](#dk-002) | Scaffold Next.js app (App Router, TS strict, static export) | E00 | R1 | S1 | 5 |
| [DK-003](#dk-003) | Shared config packages (tsconfig, eslint, prettier) | E00 | R1 | S1 | 3 |
| [DK-004](#dk-004) | Testing infrastructure: Vitest + Playwright | E00 | R1 | S1 | 5 |
| [DK-005](#dk-005) | CI pipeline on GitHub Actions | E00 | R1 | S1 | 5 |
| [DK-006](#dk-006) | Repo conventions: templates, labels, dependency updates, CodeQL | E00 | R1 | S1 | 3 |
| [DK-010](#dk-010) | Design tokens and light/dark theming | E01 | R1 | S1 | 5 |
| [DK-011](#dk-011) | Base UI kit on top of shadcn/ui | E01 | R1 | S2 | 5 |
| [DK-012](#dk-012) | App shell: header, footer, mobile navigation | E01 | R1 | S2 | 5 |
| [DK-013](#dk-013) | Responsive workspace primitives (split pane / stacked) | E01 | R1 | S2 | 5 |
| [DK-020](#dk-020) | Tool registry and manifest schema | E02 | R1 | S2 | 5 |
| [DK-021](#dk-021) | Tool page template and dynamic route /tools/[slug] | E02 | R1 | S2 | 8 |
| [DK-022](#dk-022) | Code editor package based on CodeMirror 6 | E02 | R1 | S3 | 8 |
| [DK-023](#dk-023) | Common tool actions: copy, download, upload, drag & drop, samples, shortcuts | E02 | R1 | S3 | 5 |
| [DK-026](#dk-026) | Unified result/error model and status panel | E02 | R1 | S3 | 3 |
| [DK-045](#dk-045) | i18n infrastructure (EN only for now) | E04 | R1 | S3 | 5 |
| [DK-100](#dk-100) | JSON Formatter core: format, minify, sort keys, error diagnostics | E10 | R1 | S3 | 8 |
| [DK-014](#dk-014) | Accessibility baseline and automated a11y checks | E01 | R1 | S4 | 3 |
| [DK-040](#dk-040) | MDX documentation platform | E04 | R1 | S4 | 8 |
| [DK-041](#dk-041) | Per-tool documentation template and embedding | E04 | R1 | S4 | 5 |
| [DK-050](#dk-050) | Cloudflare Pages deployment with preview environments | E05 | R1 | S4 | 5 |
| [DK-101](#dk-101) | JSON Formatter UI | E10 | R1 | S4 | 5 |
| [DK-030](#dk-030) | Home page | E03 | R1 | S5 | 8 |
| [DK-031](#dk-031) | Tools catalog /tools with search, filters and sorting | E03 | R1 | S5 | 8 |
| [DK-032](#dk-032) | Favorites and recently used tools (local) | E03 | R1 | S5 | 3 |
| [DK-034](#dk-034) | Command palette (Ctrl/Cmd+K) | E03 | R1 | S5 | 5 |
| [DK-104](#dk-104) | JSON Formatter docs and e2e | E10 | R1 | S5 | 3 |
| [DK-024](#dk-024) | Web Worker infrastructure with typed RPC | E02 | R1 | S6 | 8 |
| [DK-025](#dk-025) | Tool settings persistence with privacy-first defaults | E02 | R1 | S6 | 5 |
| [DK-102](#dk-102) | JSON Tree View | E10 | R1 | S6 | 8 |
| [DK-103](#dk-103) | Large JSON support via Web Worker | E10 | R1 | S6 | 8 |
| [DK-060](#dk-060) | Legal pages: Impressum and Privacy Policy | E06 | R1 | S7 | 3 |
| [DK-200](#dk-200) | JWT decoder core | E20 | R1 | S7 | 5 |
| [DK-201](#dk-201) | JWT signature verification with Web Crypto | E20 | R1 | S7 | 8 |
| [DK-202](#dk-202) | JWT Debugger UI | E20 | R1 | S7 | 5 |
| [DK-203](#dk-203) | JWT Debugger docs and e2e | E20 | R1 | S7 | 3 |
| [DK-210](#dk-210) | UUID Generator & Inspector | E21 | R1 | S7 | 5 |
| [DK-015](#dk-015) | Brand assets: logo, favicon set, OG image template | E01 | R1 | S8 | 3 |
| [DK-220](#dk-220) | Hash Generator | E21 | R1 | S8 | 8 |
| [DK-300](#dk-300) | Base64 Encoder/Decoder | E30 | R1 | S8 | 5 |
| [DK-301](#dk-301) | URL Encoder/Decoder & Parser | E30 | R1 | S8 | 5 |
| [DK-302](#dk-302) | Timestamp Converter | E30 | R1 | S8 | 5 |
| [DK-035](#dk-035) | SEO: metadata, OG images, sitemap, structured data | E03 | R1 | S9 | 5 |
| [DK-037](#dk-037) | About page, 404 and error boundary | E03 | R1 | S9 | 3 |
| [DK-038](#dk-038) | Feedback links with prefilled GitHub issues | E03 | R1 | S9 | 3 |
| [DK-051](#dk-051) | Performance budgets with Lighthouse CI and bundle analysis | E05 | R1 | S9 | 5 |
| [DK-053](#dk-053) | Release process and changelog | E05 | R1 | S9 | 3 |
| [DK-061](#dk-061) | Privacy guard e2e suite | E06 | R1 | S9 | 5 |
| [DK-110](#dk-110) | JSON Diff core algorithm | E11 | R2 | S10 | 8 |
| [DK-111](#dk-111) | JSON Diff UI | E11 | R2 | S10 | 8 |
| [DK-112](#dk-112) | JSON Diff docs and e2e | E11 | R2 | S10 | 3 |
| [DK-400](#dk-400) | SQL Formatter core | E40 | R2 | S10 | 5 |
| [DK-401](#dk-401) | SQL Formatter UI, docs and e2e | E40 | R2 | S10 | 5 |
| [DK-033](#dk-033) | Category pages /categories/[slug] | E03 | R2 | S11 | 3 |
| [DK-119](#dk-119) | Spike: quicktype-core vs own inference engine | E12 | R2 | S11 | 3 |
| [DK-120](#dk-120) | Type inference model from JSON samples | E12 | R2 | S11 | 8 |
| [DK-121](#dk-121) | Emitters: TypeScript interfaces/types and Zod schemas | E12 | R2 | S11 | 5 |
| [DK-124](#dk-124) | JSON to Types UI | E12 | R2 | S11 | 5 |
| [DK-125](#dk-125) | JSON to Types docs and e2e | E12 | R2 | S11 | 3 |
| [DK-500](#dk-500) | Cron core: parsing, validation, description, next runs | E50 | R2 | S12 | 8 |
| [DK-501](#dk-501) | Cron UI with visual builder | E50 | R2 | S12 | 8 |
| [DK-502](#dk-502) | Env Diff core: parser and comparison | E51 | R2 | S12 | 5 |
| [DK-503](#dk-503) | Env Diff UI with masking | E51 | R2 | S12 | 5 |
| [DK-027](#dk-027) | `pnpm new:tool` generator | E02 | R2 | S13 | 5 |
| [DK-036](#dk-036) | Privacy-friendly analytics and popularity data | E03 | R2 | S13 | 3 |
| [DK-043](#dk-043) | Contributor documentation | E04 | R2 | S13 | 5 |
| [DK-044](#dk-044) | Product-focused README | E04 | R2 | S13 | 3 |
| [DK-062](#dk-062) | Launch preparation | E06 | R2 | S13 | 3 |
| [DK-063](#dk-063) | Pre-launch QA pass and bug bash | E06 | R2 | S13 | 8 |
| [DK-042](#dk-042) | Documentation search | E04 | R3 | S14 | 5 |
| [DK-130](#dk-130) | JSON Schema generator (Draft 2020-12) | E13 | R3 | S14 | 8 |
| [DK-131](#dk-131) | JSON Schema validator | E13 | R3 | S14 | 5 |
| [DK-132](#dk-132) | JSON Schema UI (Generate / Validate modes) | E13 | R3 | S14 | 5 |
| [DK-133](#dk-133) | JSON Schema docs and e2e | E13 | R3 | S14 | 3 |
| [DK-122](#dk-122) | Emitters: Python Pydantic v2 and PHP DTO | E12 | R3 | S15 | 5 |
| [DK-123](#dk-123) | Emitter: Java classes / records | E12 | R3 | S15 | 5 |
| [DK-303](#dk-303) | Regex Tester core (worker-isolated) | E31 | R3 | S15 | 8 |
| [DK-304](#dk-304) | Regex Tester UI and pattern explanation | E31 | R3 | S15 | 8 |
| [DK-052](#dk-052) | Frontend error monitoring with strict scrubbing | E05 | R3 | S16 | 3 |
| [DK-600](#dk-600) | cURL command parser | E60 | R3 | S16 | 8 |
| [DK-601](#dk-601) | Generators: fetch, Python requests, PHP Guzzle | E60 | R3 | S16 | 5 |
| [DK-602](#dk-602) | Generators: Go net/http, Java HttpClient | E60 | R3 | S16 | 5 |
| [DK-603](#dk-603) | cURL Converter UI, docs and e2e | E60 | R3 | S16 | 5 |
| [DK-610](#dk-610) | HTTP headers parser and knowledge base | E61 | R3 | S17 | 5 |
| [DK-611](#dk-611) | Header analyzers: caching, CORS, security | E61 | R3 | S17 | 8 |
| [DK-612](#dk-612) | HTTP Headers Analyzer UI, docs and e2e | E61 | R3 | S17 | 5 |
| [DK-410](#dk-410) | PostgreSQL EXPLAIN JSON parser and plan model | E41 | R4 | S18 | 8 |
| [DK-411](#dk-411) | Plan metrics and heuristics | E41 | R4 | S18 | 8 |
| [DK-412](#dk-412) | Plan tree visualization | E41 | R4 | S18 | 8 |
| [DK-413](#dk-413) | Node details panel and plain-language explanations | E41 | R4 | S19 | 5 |
| [DK-414](#dk-414) | SQL Explain Visualizer docs and e2e | E41 | R4 | S19 | 3 |
| [DK-420](#dk-420) | PostgreSQL DDL parser | E42 | R4 | S19 | 8 |
| [DK-421](#dk-421) | ER diagram rendering with auto-layout | E42 | R4 | S19 | 8 |
| [DK-422](#dk-422) | Schema Visualizer: export, search, indexes panel | E42 | R4 | S20 | 5 |
| [DK-424](#dk-424) | Schema Visualizer docs and e2e | E42 | R4 | S20 | 3 |
| [DK-700](#dk-700) | Request builder | E70 | R5 | S20 | 8 |
| [DK-701](#dk-701) | Auth helpers and environment variables | E70 | R5 | S20 | 5 |
| [DK-702](#dk-702) | Request execution and CORS transparency | E70 | R5 | S20 | 8 |
| [DK-703](#dk-703) | Response viewer | E70 | R5 | S21 | 5 |
| [DK-704](#dk-704) | Request history and Copy as cURL | E70 | R5 | S21 | 5 |
| [DK-705](#dk-705) | API Playground docs and e2e | E70 | R5 | S21 | 3 |
| [DK-800](#dk-800) | Laravel API scaffold in monorepo | E80 | R6 | S21 | 8 |
| [DK-806](#dk-806) | API conventions: versioning, errors, CORS, rate limiting, OpenAPI | E80 | R6 | S21 | 5 |
| [DK-801](#dk-801) | Production Docker images and compose stack | E80 | R6 | S22 | 8 |
| [DK-802](#dk-802) | VPS provisioning and Cloudflare setup | E80 | R6 | S22 | 5 |
| [DK-803](#dk-803) | Continuous deployment for API | E80 | R6 | S22 | 8 |
| [DK-810](#dk-810) | Webhook data model and migrations | E81 | R6 | S22 | 5 |
| [DK-804](#dk-804) | PostgreSQL backups and restore drill | E80 | R6 | S23 | 5 |
| [DK-805](#dk-805) | Observability: logs, uptime, error tracking | E80 | R6 | S23 | 5 |
| [DK-811](#dk-811) | Create endpoint API | E81 | R6 | S23 | 5 |
| [DK-812](#dk-812) | Webhook ingestion route | E81 | R6 | S23 | 8 |
| [DK-813](#dk-813) | Read API: list, filter, get, download | E81 | R6 | S24 | 8 |
| [DK-814](#dk-814) | Retention and cleanup jobs | E81 | R6 | S24 | 5 |
| [DK-815](#dk-815) | Live updates for new requests | E81 | R6 | S24 | 5 |
| [DK-816](#dk-816) | Frontend: create and manage endpoints | E81 | R6 | S24 | 5 |
| [DK-817](#dk-817) | Frontend: request list and detail viewer | E81 | R6 | S25 | 8 |
| [DK-818](#dk-818) | Frontend: search, filtering and live indicator | E81 | R6 | S25 | 5 |
| [DK-819](#dk-819) | Webhook Inspector security review and abuse protection | E81 | R6 | S25 | 8 |
| [DK-613](#dk-613) | URL fetch mode via backend with SSRF protection | E61 | R7 | S26 | 8 |
| [DK-820](#dk-820) | Webhook Inspector docs and e2e | E81 | R6 | S26 | 5 |
| [DK-831](#dk-831) | Provider presets and event detection | E82 | R7 | S26 | 5 |
| [DK-834](#dk-834) | Compare two webhook events | E82 | R7 | S26 | 3 |
| [DK-830](#dk-830) | Client-side signature verification (Stripe, GitHub, generic HMAC) | E82 | R7 | S27 | 8 |
| [DK-832](#dk-832) | Server-side replay with SSRF protection | E82 | R7 | S27 | 13 |
| [DK-833](#dk-833) | Browser replay to localhost | E82 | R7 | S27 | 5 |
| [DK-835](#dk-835) | Retry simulation | E82 | R7 | S28 | 5 |
| [DK-840](#dk-840) | Event Payload Viewer | E82 | R7 | S28 | 8 |
| [DK-841](#dk-841) | Payload library content | E82 | R7 | S28 | 5 |
| [DK-504](#dk-504) | Dockerfile linter with explanations | E52 | R8 | S29 | 8 |
| [DK-505](#dk-505) | Dockerfile templates generator | E52 | R8 | S29 | 5 |
| [DK-900](#dk-900) | Prepare German locale | E90 | R8 | S29 | 5 |
| [DK-901](#dk-901) | Translate UI to German | E90 | R8 | S29 | 5 |
| [DK-903](#dk-903) | German Impressum/Privacy and SEO check | E90 | R8 | S29 | 3 |
| [DK-423](#dk-423) | MySQL DDL support | E42 | R8 | S30 | 8 |
| [DK-706](#dk-706) | Import cURL into Playground | E70 | R8 | S30 | 3 |
| [DK-707](#dk-707) | OpenAPI import | E70 | R8 | S30 | 8 |
| [DK-902](#dk-902) | Translate documentation for top tools | E90 | R8 | S30 | 8 |
| [DK-708](#dk-708) | Collections | E70 | R8 | S31 | 8 |
| [DK-709](#dk-709) | Request chaining | E70 | R8 | S31 | 8 |

---

## R1 — v0.5 Public Beta

_Foundation + JSON Formatter, JWT, UUID, Hash, Base64, URL, Timestamp_ · 247 SP

### E00 · Repository & Tooling

<a id="dk-001"></a>
#### DK-001 · Initialize monorepo with pnpm workspaces and Turborepo

**SP:** 3 · **Sprint:** S1 · **Labels:** `infra`, `dx`

Create the repository skeleton: `apps/web`, `apps/api` (placeholder), `packages/*`, root scripts, `.editorconfig`, `.nvmrc`, MIT `LICENSE`, `CODE_OF_CONDUCT.md`, `SECURITY.md`.

**Acceptance criteria**

- [ ] `pnpm install && pnpm build` works from root
- [ ] Turborepo pipelines `build`, `lint`, `typecheck`, `test` defined with caching
- [ ] Node version pinned (`.nvmrc` + `engines`)
- [ ] LICENSE, CODE_OF_CONDUCT, SECURITY present

<a id="dk-002"></a>
#### DK-002 · Scaffold Next.js app (App Router, TS strict, static export)

**SP:** 5 · **Sprint:** S1 · **Labels:** `frontend`, `infra` · **Depends on:** DK-001

Create `apps/web` with Next.js App Router, `output: 'export'`, TypeScript strict, Tailwind CSS and shadcn/ui initialised. All tool pages must be statically exportable.

**Acceptance criteria**

- [ ] `next build` produces a static `out/` directory
- [ ] TS `strict: true`, no `any` allowed by lint rule
- [ ] Tailwind + shadcn/ui configured, one example component renders
- [ ] Path aliases `@/` and `@devkit/*` work

<a id="dk-003"></a>
#### DK-003 · Shared config packages (tsconfig, eslint, prettier)

**SP:** 3 · **Sprint:** S1 · **Labels:** `dx` · **Depends on:** DK-001

Create `packages/config-typescript`, `packages/config-eslint` and a root Prettier config used by all JS/TS packages.

**Acceptance criteria**

- [ ] All workspaces extend shared configs
- [ ] `pnpm lint` and `pnpm typecheck` pass on clean repo
- [ ] Import ordering and unused-import rules enabled

<a id="dk-004"></a>
#### DK-004 · Testing infrastructure: Vitest + Playwright

**SP:** 5 · **Sprint:** S1 · **Labels:** `testing`, `dx` · **Depends on:** DK-002, DK-003

Set up Vitest (workspace mode, coverage via v8) for packages and web, and Playwright for e2e against the static build.

**Acceptance criteria**

- [ ] `pnpm test` runs Vitest in all workspaces with coverage report
- [ ] Coverage threshold 80% enforced for `packages/tools-*`
- [ ] `pnpm e2e` builds, serves `out/` and runs a smoke test (home page loads)
- [ ] Playwright runs Chromium, Firefox, WebKit + one mobile viewport

<a id="dk-005"></a>
#### DK-005 · CI pipeline on GitHub Actions

**SP:** 5 · **Sprint:** S1 · **Labels:** `ci`, `infra` · **Depends on:** DK-004

PR workflow: install (cached), lint, typecheck, unit tests, build, e2e. Main branch protected with required checks.

**Acceptance criteria**

- [ ] Workflow runs on every PR and push to `main`
- [ ] pnpm store and Turborepo cache reused between runs
- [ ] Playwright report uploaded as artifact on failure
- [ ] Branch protection requires green CI + 1 approval setting documented

<a id="dk-006"></a>
#### DK-006 · Repo conventions: templates, labels, dependency updates, CodeQL

**SP:** 3 · **Sprint:** S1 · **Labels:** `dx`, `security` · **Depends on:** DK-005

Conventional Commits (commitlint + husky), PR & issue templates (bug, feature, new tool), label set, Renovate, CodeQL scanning.

**Acceptance criteria**

- [ ] Commit messages validated locally and in CI
- [ ] Issue forms for bug / feature / new tool exist
- [ ] Labels created via `.github/labels.yml` sync
- [ ] Renovate and CodeQL enabled

### E01 · Design System & App Shell

<a id="dk-010"></a>
#### DK-010 · Design tokens and light/dark theming

**SP:** 5 · **Sprint:** S1 · **Labels:** `frontend`, `design` · **Depends on:** DK-002

Define colors, typography (UI sans + mono), spacing, radius, shadows as CSS variables mapped into Tailwind. Theme toggle (light/dark/system) without flash of wrong theme.

**Acceptance criteria**

- [ ] Tokens documented in `apps/web/src/styles/tokens.css`
- [ ] Theme persists in localStorage, defaults to system
- [ ] No theme flash on hard reload (inline script before paint)
- [ ] All text tokens meet WCAG AA contrast in both themes

<a id="dk-011"></a>
#### DK-011 · Base UI kit on top of shadcn/ui

**SP:** 5 · **Sprint:** S2 · **Labels:** `frontend`, `design` · **Depends on:** DK-010

Adapt Button, Input, Textarea, Select, Tabs, Tooltip, Toast, Badge, Switch, Dialog, DropdownMenu, Kbd to the tokens. Add an internal `/dev/ui` showcase page (excluded from sitemap).

**Acceptance criteria**

- [ ] All listed components styled for both themes
- [ ] `/dev/ui` shows every component state
- [ ] Components keyboard accessible (Radix defaults kept)

<a id="dk-012"></a>
#### DK-012 · App shell: header, footer, mobile navigation

**SP:** 5 · **Sprint:** S2 · **Labels:** `frontend` · **Depends on:** DK-011

Header (logo, Tools, Categories, Docs, About, GitHub, theme toggle, locale slot), footer (GitHub, Docs, Report bug, Request feature, About, License), mobile drawer.

**Acceptance criteria**

- [ ] Header sticky and responsive at 360px / 768px / 1280px
- [ ] Mobile drawer traps focus and closes on route change
- [ ] Footer links configurable from one `site.config.ts`

<a id="dk-013"></a>
#### DK-013 · Responsive workspace primitives (split pane / stacked)

**SP:** 5 · **Sprint:** S2 · **Labels:** `frontend` · **Depends on:** DK-011

Resizable split pane for desktop (horizontal/vertical), stacked layout with tabs on mobile. Used by every tool workspace.

**Acceptance criteria**

- [ ] Split ratio draggable and persisted per tool
- [ ] Below 768px panes stack vertically, no horizontal scroll
- [ ] Keyboard-resizable splitter with ARIA attributes

<a id="dk-014"></a>
#### DK-014 · Accessibility baseline and automated a11y checks

**SP:** 3 · **Sprint:** S4 · **Labels:** `a11y`, `testing` · **Depends on:** DK-012

Skip link, visible focus rings, landmarks, reduced-motion support; axe-core checks in Playwright for key pages.

**Acceptance criteria**

- [ ] axe reports 0 serious/critical violations on home, catalog and a tool page
- [ ] Skip-to-content link works
- [ ] `prefers-reduced-motion` disables non-essential animation

<a id="dk-015"></a>
#### DK-015 · Brand assets: logo, favicon set, OG image template

**SP:** 3 · **Sprint:** S8 · **Labels:** `design`

Wordmark + icon for Danylo DevKit, favicon/manifest icons, base template for generated Open Graph images.

**Acceptance criteria**

- [ ] SVG logo in light/dark variants
- [ ] favicon.ico, apple-touch-icon, web manifest
- [ ] OG template 1200×630 used by DK-035

### E02 · Tool Framework

<a id="dk-020"></a>
#### DK-020 · Tool registry and manifest schema

**SP:** 5 · **Sprint:** S2 · **Labels:** `frontend`, `architecture` · **Depends on:** DK-002

Typed `ToolManifest` (id, slug, name, description, category, tags, keywords, icon, status beta/stable, addedAt, featured, popularity, related, runsOn: client|server). Validated with Zod at build time. Category registry.

**Acceptance criteria**

- [ ] Build fails on invalid/duplicate manifests
- [ ] Helpers: `getTools()`, `getTool(slug)`, `getByCategory()`, `getRelated()`
- [ ] Unit tests for registry helpers

<a id="dk-021"></a>
#### DK-021 · Tool page template and dynamic route /tools/[slug]

**SP:** 8 · **Sprint:** S2 · **Labels:** `frontend`, `architecture` · **Depends on:** DK-013, DK-020

Shared layout: Header, Toolbar, Workspace, Result, Status, Documentation, Related Tools, Feedback. Route uses `generateStaticParams`; each tool component is code-split and lazy-loaded.

**Acceptance criteria**

- [ ] Every registered tool gets a static page
- [ ] Tool JS loaded only on its own page (verified in bundle analysis)
- [ ] Loading skeleton shown while tool chunk loads
- [ ] Related tools and feedback block rendered from manifest

<a id="dk-022"></a>
#### DK-022 · Code editor package based on CodeMirror 6

**SP:** 8 · **Sprint:** S3 · **Labels:** `frontend`, `editor` · **Depends on:** DK-010

`packages/editor`: React wrapper with language modes (JSON, SQL, JS/TS, PHP, Python, Go, Java, YAML, dotenv, plain), theme sync, read-only mode, diagnostics API (line/col markers), lazy-loaded languages.

**Acceptance criteria**

- [ ] Editor themes follow app theme
- [ ] `setDiagnostics([{from,to,severity,message}])` highlights errors
- [ ] Language packs loaded on demand
- [ ] Handles a 5 MB document without freezing typing (> 30 fps)

<a id="dk-023"></a>
#### DK-023 · Common tool actions: copy, download, upload, drag & drop, samples, shortcuts

**SP:** 5 · **Sprint:** S3 · **Labels:** `frontend` · **Depends on:** DK-011

Reusable toolbar actions and hooks: Copy, Download (with filename + mime), Upload file, Drag & Drop zone, Load sample, Reset, `Ctrl/Cmd+Enter` to run.

**Acceptance criteria**

- [ ] Actions available as components + hooks
- [ ] Drag & drop accepts configured mime types with clear rejection message
- [ ] Toast confirms copy/download
- [ ] Shortcuts listed in a `?` help dialog

<a id="dk-024"></a>
#### DK-024 · Web Worker infrastructure with typed RPC

**SP:** 8 · **Sprint:** S6 · **Labels:** `frontend`, `performance` · **Depends on:** DK-021

Generic worker runner (Comlink) with cancellation, timeouts and progress events; pattern for per-tool workers; benchmark harness for perf tests.

**Acceptance criteria**

- [ ] Heavy operations can be moved to a worker with < 20 lines of code
- [ ] Running task can be cancelled; timeout yields a typed error
- [ ] Benchmark script (Vitest bench) runs in CI and stores results as artifact

<a id="dk-025"></a>
#### DK-025 · Tool settings persistence with privacy-first defaults

**SP:** 5 · **Sprint:** S6 · **Labels:** `frontend`, `privacy` · **Depends on:** DK-021

Persist tool *settings* in localStorage. User input is never persisted unless the user enables per-tool “Remember input”. Clear-all-data action in footer.

**Acceptance criteria**

- [ ] Settings restored after reload
- [ ] Inputs not stored by default (verified by test)
- [ ] “Clear local data” removes all DevKit keys

<a id="dk-026"></a>
#### DK-026 · Unified result/error model and status panel

**SP:** 3 · **Sprint:** S3 · **Labels:** `frontend`, `architecture` · **Depends on:** DK-020

`Result<T, ToolError>` type with code, message, hint, line/column, severity; StatusPanel shows errors, warnings, info and processing time.

**Acceptance criteria**

- [ ] All tools use the shared types
- [ ] Status panel links error to editor position
- [ ] Unit tests for helpers

### E03 · Discovery: Home, Catalog, Palette, SEO

<a id="dk-030"></a>
#### DK-030 · Home page

**SP:** 8 · **Sprint:** S5 · **Labels:** `frontend`, `design` · **Depends on:** DK-012, DK-020

Hero (title, subtitle, search), quick category chips, Featured tools (6), All tools grid, “Why DevKit?” block.

**Acceptance criteria**

- [ ] Search on hero filters tools instantly and Enter opens first match
- [ ] Featured tools from manifest flag
- [ ] Lighthouse performance ≥ 95 on mobile
- [ ] Responsive at 360/768/1280

<a id="dk-031"></a>
#### DK-031 · Tools catalog /tools with search, filters and sorting

**SP:** 8 · **Sprint:** S5 · **Labels:** `frontend` · **Depends on:** DK-020

ToolCard (name, icon, description, category, tags, status, Open Tool). Fuzzy search (Fuse.js), category filter, sort by popularity / recently added; filters reflected in URL query.

**Acceptance criteria**

- [ ] Search covers name, description, tags, keywords
- [ ] Filters shareable via URL
- [ ] Empty state with “Request a tool” link

<a id="dk-032"></a>
#### DK-032 · Favorites and recently used tools (local)

**SP:** 3 · **Sprint:** S5 · **Labels:** `frontend`, `privacy` · **Depends on:** DK-031

Star tools; favorites and last 5 used tools shown on home and in command palette. Stored only in localStorage.

**Acceptance criteria**

- [ ] Star toggle on cards and tool header
- [ ] Favorites section hidden when empty
- [ ] Unit tests for storage helper

<a id="dk-034"></a>
#### DK-034 · Command palette (Ctrl/Cmd+K)

**SP:** 5 · **Sprint:** S5 · **Labels:** `frontend`, `ux` · **Depends on:** DK-020, DK-011

cmdk-based palette: open tools, docs pages, actions (toggle theme, open GitHub, clear local data), recent and favorites first.

**Acceptance criteria**

- [ ] Opens with Ctrl+K and Cmd+K, closes with Esc
- [ ] Fully keyboard navigable
- [ ] Actions registry extensible by tools

<a id="dk-035"></a>
#### DK-035 · SEO: metadata, OG images, sitemap, structured data

**SP:** 5 · **Sprint:** S9 · **Labels:** `seo` · **Depends on:** DK-021, DK-015

Per-page title/description/canonical, OG images generated at build, `sitemap.xml`, `robots.txt`, JSON-LD `SoftwareApplication` for tools.

**Acceptance criteria**

- [ ] Every tool page has unique title/description
- [ ] Sitemap includes tools, categories, docs
- [ ] Rich results test passes for a tool page

<a id="dk-037"></a>
#### DK-037 · About page, 404 and error boundary

**SP:** 3 · **Sprint:** S9 · **Labels:** `frontend` · **Depends on:** DK-012

About Danylo/project page, custom 404 with tool search, global error boundary with “Report bug” link.

**Acceptance criteria**

- [ ] 404 suggests tools by URL keyword
- [ ] Runtime error in a tool does not break the shell

<a id="dk-038"></a>
#### DK-038 · Feedback links with prefilled GitHub issues

**SP:** 3 · **Sprint:** S9 · **Labels:** `frontend`, `open-source` · **Depends on:** DK-006, DK-021

“Report bug” / “Request feature” on each tool opens a GitHub issue form prefilled with tool id, version and browser (never user input).

**Acceptance criteria**

- [ ] Links use issue forms from DK-006
- [ ] No user input included in the URL (test)

### E04 · Documentation & i18n Infrastructure

<a id="dk-040"></a>
#### DK-040 · MDX documentation platform

**SP:** 8 · **Sprint:** S4 · **Labels:** `docs`, `frontend` · **Depends on:** DK-002

`/docs` section with MDX, frontmatter schema (Zod), sidebar, table of contents, Shiki code highlighting, callouts, prev/next.

**Acceptance criteria**

- [ ] Docs built statically
- [ ] Invalid frontmatter fails build
- [ ] Code blocks with copy button
- [ ] Sidebar generated from file structure

<a id="dk-041"></a>
#### DK-041 · Per-tool documentation template and embedding

**SP:** 5 · **Sprint:** S4 · **Labels:** `docs` · **Depends on:** DK-040, DK-021

Template with 11 sections (Overview … Related tools). Short docs rendered under the tool workspace (collapsed), full docs at `/docs/tools/[slug]`.

**Acceptance criteria**

- [ ] Template lint: missing required sections fail CI
- [ ] Tool page shows “How to use” collapsed by default

<a id="dk-045"></a>
#### DK-045 · i18n infrastructure (EN only for now)

**SP:** 5 · **Sprint:** S3 · **Labels:** `i18n`, `frontend` · **Depends on:** DK-002

next-intl compatible with static export, locale-prefixed routing ready, message catalogs, lint rule against hard-coded UI strings.

**Acceptance criteria**

- [ ] All shell strings come from `messages/en.json`
- [ ] Adding `de` requires only a catalog + config change
- [ ] Missing keys fail the build

### E05 · Frontend Delivery & Quality

<a id="dk-050"></a>
#### DK-050 · Cloudflare Pages deployment with preview environments

**SP:** 5 · **Sprint:** S4 · **Labels:** `infra`, `security` · **Depends on:** DK-005

Deploy `out/` to Cloudflare Pages: preview per PR, production on `main`, custom domain, `_headers` with CSP, HSTS, X-Content-Type-Options, Referrer-Policy, Permissions-Policy.

**Acceptance criteria**

- [ ] PR comment contains preview URL
- [ ] securityheaders.com grade A for production
- [ ] CSP `connect-src 'self'` everywhere except API Playground route (documented)

<a id="dk-051"></a>
#### DK-051 · Performance budgets with Lighthouse CI and bundle analysis

**SP:** 5 · **Sprint:** S9 · **Labels:** `performance`, `ci` · **Depends on:** DK-050

Lighthouse CI on home, catalog and 3 tool pages; JS budget per route; bundle analyzer report as CI artifact.

**Acceptance criteria**

- [ ] CI fails if performance < 90 or route JS > budget
- [ ] Budgets documented in CONTRIBUTING

<a id="dk-053"></a>
#### DK-053 · Release process and changelog

**SP:** 3 · **Sprint:** S9 · **Labels:** `dx`, `open-source` · **Depends on:** DK-005

Changesets for versioning, CHANGELOG generation, GitHub Releases, version shown in footer.

**Acceptance criteria**

- [ ] Merging release PR tags version and publishes release notes

### E06 · Launch & Compliance

<a id="dk-060"></a>
#### DK-060 · Legal pages: Impressum and Privacy Policy

**SP:** 3 · **Sprint:** S7 · **Labels:** `legal`, `privacy`

Impressum (required for German operators) and Datenschutzerklärung/Privacy Policy describing local processing, analytics, hosting (Cloudflare).

**Acceptance criteria**

- [ ] Pages linked in footer on every page
- [ ] Privacy page lists exactly which tools send data to a server (none in R1)

<a id="dk-061"></a>
#### DK-061 · Privacy guard e2e suite

**SP:** 5 · **Sprint:** S9 · **Labels:** `testing`, `privacy`, `security` · **Depends on:** DK-021, DK-004

Playwright suite that, for every client-side tool, enters a unique marker string and asserts no network request contains it (URL, headers, body).

**Acceptance criteria**

- [ ] Runs in CI for all tools with `runsOn: client`
- [ ] New tools automatically included via registry

### E10 · JSON Formatter

<a id="dk-100"></a>
#### DK-100 · JSON Formatter core: format, minify, sort keys, error diagnostics

**SP:** 8 · **Sprint:** S3 · **Labels:** `tool`, `json` · **Depends on:** DK-026

`packages/tools-json`: pretty print (2/4 spaces, tab), minify, recursive key sort, precise error position (line/column) and human explanation for common mistakes (trailing comma, single quotes, unquoted keys, comments, NaN).

**Acceptance criteria**

- [ ] Big numbers preserved (no precision loss > 2^53)
- [ ] Error object contains line, column, explanation, fix hint
- [ ] ≥ 40 unit tests incl. edge cases (unicode, escaped chars, empty input, deep nesting)

<a id="dk-101"></a>
#### DK-101 · JSON Formatter UI

**SP:** 5 · **Sprint:** S4 · **Labels:** `tool`, `json`, `frontend` · **Depends on:** DK-100, DK-022, DK-023

Input/output editors, settings (indent, sort), Format/Minify buttons, error highlight in editor, copy/download/upload/drag & drop.

**Acceptance criteria**

- [ ] Invalid JSON highlights exact position and shows explanation
- [ ] Works on mobile in stacked layout
- [ ] Settings persisted

<a id="dk-102"></a>
#### DK-102 · JSON Tree View

**SP:** 8 · **Sprint:** S6 · **Labels:** `tool`, `json`, `frontend` · **Depends on:** DK-101

Collapsible virtualized tree with type badges, expand/collapse all, search, copy value and copy path (JSONPath / JS accessor). Toggle Raw ↔ Tree.

**Acceptance criteria**

- [ ] Smooth scrolling for 100k nodes
- [ ] Copy path produces valid JSONPath
- [ ] Keyboard navigation (arrows, enter)

<a id="dk-103"></a>
#### DK-103 · Large JSON support via Web Worker

**SP:** 8 · **Sprint:** S6 · **Labels:** `tool`, `json`, `performance` · **Depends on:** DK-024, DK-101

Move parse/format to worker for inputs > 1 MB, show progress, degrade highlighting above threshold, hard limit 50 MB with clear message. Performance tests.

**Acceptance criteria**

- [ ] UI stays responsive while formatting 20 MB file
- [ ] Benchmarks recorded for 1/10/50 MB
- [ ] Cancel button stops processing

<a id="dk-104"></a>
#### DK-104 · JSON Formatter docs and e2e

**SP:** 3 · **Sprint:** S5 · **Labels:** `tool`, `docs`, `testing` · **Depends on:** DK-101, DK-041

Full 11-section documentation and e2e for main scenarios: format, invalid JSON, upload file, copy.

**Acceptance criteria**

- [ ] Docs pass template lint
- [ ] E2E green on all browsers

### E20 · JWT Debugger

<a id="dk-200"></a>
#### DK-200 · JWT decoder core

**SP:** 5 · **Sprint:** S7 · **Labels:** `tool`, `security` · **Depends on:** DK-026

Split and base64url-decode header/payload, claim explanations (iss, sub, aud, exp, iat, nbf, jti…), human-readable times in selected timezone, state valid/expired/not-yet-valid, JWE and malformed token detection.

**Acceptance criteria**

- [ ] Clear errors for each malformed case
- [ ] Clock skew option
- [ ] ≥ 25 unit tests

<a id="dk-201"></a>
#### DK-201 · JWT signature verification with Web Crypto

**SP:** 8 · **Sprint:** S7 · **Labels:** `tool`, `security` · **Depends on:** DK-200

Verify HS256/384/512 (secret as text or base64), RS*/PS* (PEM or JWK), ES256/384/512, EdDSA where browser supports it. Warn on `alg: none` and alg/key mismatch.

**Acceptance criteria**

- [ ] Verified against RFC 7515/7520 test vectors
- [ ] Decode and Verify results never mixed in UI state
- [ ] Keys never leave the browser (privacy guard)

<a id="dk-202"></a>
#### DK-202 · JWT Debugger UI

**SP:** 5 · **Sprint:** S7 · **Labels:** `tool`, `security`, `frontend` · **Depends on:** DK-201, DK-022

Color-coded token parts, separate Decode and Verify tabs, claims table with explanations, expiry badge, “processed locally” notice.

**Acceptance criteria**

- [ ] Expired token highlighted
- [ ] Explicit message: decoding ≠ verifying

<a id="dk-203"></a>
#### DK-203 · JWT Debugger docs and e2e

**SP:** 3 · **Sprint:** S7 · **Labels:** `tool`, `docs`, `testing` · **Depends on:** DK-202

Documentation (incl. security section) and e2e.

**Acceptance criteria**

- [ ] Docs pass template lint
- [ ] E2E green

### E21 · UUID & Hash Generators

<a id="dk-210"></a>
#### DK-210 · UUID Generator & Inspector

**SP:** 5 · **Sprint:** S7 · **Labels:** `tool`, `security` · **Depends on:** DK-021

Generate v4, v7, v1, v5 (namespace + name); bulk up to 1000; formats (upper, no hyphens, braces, URN). Inspect: version, variant, embedded timestamp (v1/v7). Includes docs and e2e.

**Acceptance criteria**

- [ ] Uses `crypto.getRandomValues`/`randomUUID`
- [ ] v7 ordering verified in tests
- [ ] Docs + e2e done

<a id="dk-220"></a>
#### DK-220 · Hash Generator

**SP:** 8 · **Sprint:** S8 · **Labels:** `tool`, `security` · **Depends on:** DK-024

MD5, SHA-1, SHA-256/384/512, SHA-3, HMAC variants; text or file input (streamed in worker for big files); hex/base64 output; compare with expected hash. Weak algorithms labelled. Includes docs and e2e.

**Acceptance criteria**

- [ ] Matches NIST/RFC test vectors
- [ ] 1 GB file hashed without crashing tab
- [ ] MD5/SHA-1 marked “not for security”

### E30 · Encoding & Time Utilities

<a id="dk-300"></a>
#### DK-300 · Base64 Encoder/Decoder

**SP:** 5 · **Sprint:** S8 · **Labels:** `tool`, `utility` · **Depends on:** DK-021

UTF-8 safe encode/decode, base64url, file → Base64/Data URL, decode to file download, image preview. Includes docs and e2e.

**Acceptance criteria**

- [ ] Emoji/Cyrillic round-trip correctly
- [ ] Invalid input error with position
- [ ] Docs + e2e done

<a id="dk-301"></a>
#### DK-301 · URL Encoder/Decoder & Parser

**SP:** 5 · **Sprint:** S8 · **Labels:** `tool`, `utility` · **Depends on:** DK-021

encodeURIComponent vs encodeURI modes, decode, form-urlencoded, URL parser with editable query parameter table synced back to URL. Includes docs and e2e.

**Acceptance criteria**

- [ ] Editing table updates URL and vice versa
- [ ] Malformed percent-encoding reported
- [ ] Docs + e2e done

<a id="dk-302"></a>
#### DK-302 · Timestamp Converter

**SP:** 5 · **Sprint:** S8 · **Labels:** `tool`, `utility` · **Depends on:** DK-021

Auto-detect unix s/ms/µs/ns, ISO 8601, RFC 2822; timezone selection; relative time; live current timestamp; date picker → timestamp. Includes docs and e2e.

**Acceptance criteria**

- [ ] Unit autodetection tested with boundary values
- [ ] DST transitions handled (tests)
- [ ] Docs + e2e done

---

## R2 — v1.0 MVP Launch

_JSON Diff, JSON→TS/Zod, SQL Formatter, Cron, Env Diff, polish & launch_ · 109 SP

### E02 · Tool Framework

<a id="dk-027"></a>
#### DK-027 · `pnpm new:tool` generator

**SP:** 5 · **Sprint:** S13 · **Labels:** `dx`, `open-source` · **Depends on:** DK-021, DK-041

Generator creating manifest, tool package skeleton, UI component, unit test, e2e test and MDX doc stub from a template.

**Acceptance criteria**

- [ ] Generated tool builds, tests and appears in catalog without manual edits
- [ ] Documented in “How to add a new tool”

### E03 · Discovery: Home, Catalog, Palette, SEO

<a id="dk-033"></a>
#### DK-033 · Category pages /categories/[slug]

**SP:** 3 · **Sprint:** S11 · **Labels:** `frontend`, `seo` · **Depends on:** DK-031

Static page per category with intro text and tool list.

**Acceptance criteria**

- [ ] 7 category pages generated statically
- [ ] Linked from header and catalog

<a id="dk-036"></a>
#### DK-036 · Privacy-friendly analytics and popularity data

**SP:** 3 · **Sprint:** S13 · **Labels:** `analytics`, `privacy` · **Depends on:** DK-060

Cookie-less page analytics (Cloudflare Web Analytics or self-hosted Plausible). No input data, no custom events containing content. Popularity weights updated from analytics manually per release.

**Acceptance criteria**

- [ ] No cookies set, documented in privacy page
- [ ] Analytics script excluded when DNT is set
- [ ] Popularity weights documented in CONTRIBUTING

### E04 · Documentation & i18n Infrastructure

<a id="dk-043"></a>
#### DK-043 · Contributor documentation

**SP:** 5 · **Sprint:** S13 · **Labels:** `docs`, `open-source` · **Depends on:** DK-027

Architecture overview, How to add a new tool, testing guide, coding standards, release process.

**Acceptance criteria**

- [ ] A new contributor can add a dummy tool by following the guide (verified by dry run)

<a id="dk-044"></a>
#### DK-044 · Product-focused README

**SP:** 3 · **Sprint:** S13 · **Labels:** `docs`, `open-source` · **Depends on:** DK-020

README with value proposition, tool list (auto-generated from registry), screenshots/GIF, privacy statement, quick start, badges.

**Acceptance criteria**

- [ ] Tool table generated by script and checked in CI

### E06 · Launch & Compliance

<a id="dk-062"></a>
#### DK-062 · Launch preparation

**SP:** 3 · **Sprint:** S13 · **Labels:** `marketing`

Landing copy review, screenshots, Show HN / Reddit / LinkedIn posts, Product Hunt draft, GitHub topics and social preview.

**Acceptance criteria**

- [ ] Launch checklist completed and archived in `docs/launch.md`

<a id="dk-063"></a>
#### DK-063 · Pre-launch QA pass and bug bash

**SP:** 8 · **Sprint:** S13 · **Labels:** `testing`, `quality`

Cross-browser (Chrome, Firefox, Safari), mobile (iOS Safari, Android Chrome), keyboard-only and screen-reader smoke pass for all R1/R2 tools; fix or ticket findings.

**Acceptance criteria**

- [ ] QA matrix documented
- [ ] No open P1/P2 bugs at launch

### E11 · JSON Diff

<a id="dk-110"></a>
#### DK-110 · JSON Diff core algorithm

**SP:** 8 · **Sprint:** S10 · **Labels:** `tool`, `json` · **Depends on:** DK-100

Structural diff producing path-based changes (added/removed/changed/type-changed). Array strategies: by index, by key (e.g. `id`), LCS. Ignore keys by path or glob.

**Acceptance criteria**

- [ ] Deterministic output for same input
- [ ] Array-by-key detects moved elements
- [ ] ≥ 30 unit tests incl. nested arrays and type changes

<a id="dk-111"></a>
#### DK-111 · JSON Diff UI

**SP:** 8 · **Sprint:** S10 · **Labels:** `tool`, `json`, `frontend` · **Depends on:** DK-110, DK-022

Side-by-side editors with inline highlights, structured change list, next/prev change navigation, options panel (array strategy, ignore keys, ignore order).

**Acceptance criteria**

- [ ] Clicking a change scrolls both sides
- [ ] Counts of added/removed/changed shown
- [ ] Mobile: unified view

<a id="dk-112"></a>
#### DK-112 · JSON Diff docs and e2e

**SP:** 3 · **Sprint:** S10 · **Labels:** `tool`, `docs`, `testing` · **Depends on:** DK-111

Documentation and e2e scenarios.

**Acceptance criteria**

- [ ] Docs pass template lint
- [ ] E2E green

### E12 · JSON to Types

<a id="dk-119"></a>
#### DK-119 · Spike: quicktype-core vs own inference engine

**SP:** 3 · **Sprint:** S11 · **Labels:** `spike`, `json`

Evaluate bundle size, output quality, customisability and license of quicktype-core against a custom engine. Write ADR.

**Acceptance criteria**

- [ ] ADR merged with decision and measured bundle sizes

<a id="dk-120"></a>
#### DK-120 · Type inference model from JSON samples

**SP:** 8 · **Sprint:** S11 · **Labels:** `tool`, `json` · **Depends on:** DK-119

Intermediate type model: primitives, objects, arrays, unions, nullable vs optional detection, merging of multiple samples/array items, nested type naming, naming conventions (Pascal/camel/snake).

**Acceptance criteria**

- [ ] Arrays of objects merged into one type with optional fields
- [ ] Stable, collision-free type names
- [ ] ≥ 30 unit tests

<a id="dk-121"></a>
#### DK-121 · Emitters: TypeScript interfaces/types and Zod schemas

**SP:** 5 · **Sprint:** S11 · **Labels:** `tool`, `json` · **Depends on:** DK-120

Generate TS `interface` or `type` declarations and Zod schemas from the model.

**Acceptance criteria**

- [ ] Generated code compiles with `tsc --strict` in tests
- [ ] Zod schema parses the original sample in tests

<a id="dk-124"></a>
#### DK-124 · JSON to Types UI

**SP:** 5 · **Sprint:** S11 · **Labels:** `tool`, `json`, `frontend` · **Depends on:** DK-121, DK-022

Target language selector, options (root name, naming, optional vs nullable, export style), output editor with language highlighting.

**Acceptance criteria**

- [ ] Switching target regenerates instantly
- [ ] Options persisted

<a id="dk-125"></a>
#### DK-125 · JSON to Types docs and e2e

**SP:** 3 · **Sprint:** S11 · **Labels:** `tool`, `docs`, `testing` · **Depends on:** DK-124

Documentation and e2e.

**Acceptance criteria**

- [ ] Docs pass template lint
- [ ] E2E green

### E40 · SQL Formatter

<a id="dk-400"></a>
#### DK-400 · SQL Formatter core

**SP:** 5 · **Sprint:** S10 · **Labels:** `tool`, `database` · **Depends on:** DK-026

Integrate `sql-formatter` with PostgreSQL, MySQL, SQLite (+ other supported dialects), keyword case, indentation, lines between queries, minify with optional comment stripping.

**Acceptance criteria**

- [ ] Snapshot tests per dialect
- [ ] Invalid SQL returns formatter error with position when available

<a id="dk-401"></a>
#### DK-401 · SQL Formatter UI, docs and e2e

**SP:** 5 · **Sprint:** S10 · **Labels:** `tool`, `database`, `frontend` · **Depends on:** DK-400, DK-022

Editors with SQL highlighting, dialect selector, options, minify toggle; docs and e2e.

**Acceptance criteria**

- [ ] Dialect choice persisted
- [ ] Docs + e2e done

### E50 · Cron Expression Parser

<a id="dk-500"></a>
#### DK-500 · Cron core: parsing, validation, description, next runs

**SP:** 8 · **Sprint:** S12 · **Labels:** `tool`, `devops` · **Depends on:** DK-026

Unix (5 fields, optional seconds) and Quartz (6–7 fields, `? L W #`) dialects with explicit selection; per-field validation; human-readable description; next N runs in chosen timezone.

**Acceptance criteria**

- [ ] Per-field error messages
- [ ] Next runs correct across DST (tests)
- [ ] ≥ 40 unit tests

<a id="dk-501"></a>
#### DK-501 · Cron UI with visual builder

**SP:** 8 · **Sprint:** S12 · **Labels:** `tool`, `devops`, `frontend` · **Depends on:** DK-500

Dialect switch, expression input with field highlighting, visual builder per field, presets, timezone selector, next 5–10 runs list. Includes docs and e2e.

**Acceptance criteria**

- [ ] Builder and text input stay in sync
- [ ] Docs + e2e done

### E51 · Environment Diff

<a id="dk-502"></a>
#### DK-502 · Env Diff core: parser and comparison

**SP:** 5 · **Sprint:** S12 · **Labels:** `tool`, `devops`, `privacy` · **Depends on:** DK-026

.env parser (quotes, `export`, multiline, comments, `${VAR}` references), compare two files: missing, extra, different values, duplicates; secret-name heuristics.

**Acceptance criteria**

- [ ] Parser matches dotenv behaviour on fixtures
- [ ] Duplicates reported with line numbers

<a id="dk-503"></a>
#### DK-503 · Env Diff UI with masking

**SP:** 5 · **Sprint:** S12 · **Labels:** `tool`, `devops`, `privacy` · **Depends on:** DK-502, DK-061

Values masked by default, reveal per value, names-only mode, matrix view, export report (names only). Includes docs and e2e.

**Acceptance criteria**

- [ ] Values never rendered unmasked unless user reveals
- [ ] Privacy guard e2e covers tool
- [ ] Docs + e2e done

---

## R3 — v1.1 More Tools

_JSON Schema, more type emitters, Regex, cURL Converter, HTTP Headers (paste)_ · 96 SP

### E04 · Documentation & i18n Infrastructure

<a id="dk-042"></a>
#### DK-042 · Documentation search

**SP:** 5 · **Sprint:** S14 · **Labels:** `docs`, `ux` · **Depends on:** DK-040, DK-034

Build-time search index (Pagefind) for docs, integrated into docs page and command palette.

**Acceptance criteria**

- [ ] Search works offline after page load
- [ ] Results show section headings
- [ ] Index size < 500 KB for current docs

### E05 · Frontend Delivery & Quality

<a id="dk-052"></a>
#### DK-052 · Frontend error monitoring with strict scrubbing

**SP:** 3 · **Sprint:** S16 · **Labels:** `observability`, `privacy` · **Depends on:** DK-050

Sentry (or GlitchTip) for JS errors with `beforeSend` removing breadcrumbs, request bodies and any editor content.

**Acceptance criteria**

- [ ] Test proves no tool input appears in event payload
- [ ] Can be disabled by env var

### E12 · JSON to Types

<a id="dk-122"></a>
#### DK-122 · Emitters: Python Pydantic v2 and PHP DTO

**SP:** 5 · **Sprint:** S15 · **Labels:** `tool`, `json` · **Depends on:** DK-121

Pydantic v2 models with Optional/aliases; PHP 8.3 readonly DTO classes with typed properties and constructor promotion.

**Acceptance criteria**

- [ ] Python output validated with `python -m py_compile` in CI
- [ ] PHP output validated with `php -l` in CI

<a id="dk-123"></a>
#### DK-123 · Emitter: Java classes / records

**SP:** 5 · **Sprint:** S15 · **Labels:** `tool`, `json` · **Depends on:** DK-121

Java 17+ records or POJOs with Jackson annotations option.

**Acceptance criteria**

- [ ] Output compiles with `javac` in CI job

### E13 · JSON Schema

<a id="dk-130"></a>
#### DK-130 · JSON Schema generator (Draft 2020-12)

**SP:** 8 · **Sprint:** S14 · **Labels:** `tool`, `json` · **Depends on:** DK-120

Generate schema with types, required fields, nested properties, arrays (`items`/`prefixItems`), enum detection heuristics, `format` detection (date-time, email, uuid, uri).

**Acceptance criteria**

- [ ] Generated schema validates the source sample
- [ ] Enum detection configurable (min samples, max distinct)
- [ ] ≥ 25 unit tests

<a id="dk-131"></a>
#### DK-131 · JSON Schema validator

**SP:** 5 · **Sprint:** S14 · **Labels:** `tool`, `json` · **Depends on:** DK-026

Validate JSON against a schema with Ajv (2020-12), errors mapped to JSON paths and editor positions.

**Acceptance criteria**

- [ ] Errors listed with path + editor highlight
- [ ] Invalid schema reported separately from invalid data

<a id="dk-132"></a>
#### DK-132 · JSON Schema UI (Generate / Validate modes)

**SP:** 5 · **Sprint:** S14 · **Labels:** `tool`, `json`, `frontend` · **Depends on:** DK-130, DK-131

Two-mode UI sharing editors; generator options panel.

**Acceptance criteria**

- [ ] Mode switch keeps inputs
- [ ] Works on mobile

<a id="dk-133"></a>
#### DK-133 · JSON Schema docs and e2e

**SP:** 3 · **Sprint:** S14 · **Labels:** `tool`, `docs`, `testing` · **Depends on:** DK-132

Documentation and e2e.

**Acceptance criteria**

- [ ] Docs pass template lint
- [ ] E2E green

### E31 · Regex Tester

<a id="dk-303"></a>
#### DK-303 · Regex Tester core (worker-isolated)

**SP:** 8 · **Sprint:** S15 · **Labels:** `tool`, `utility`, `performance` · **Depends on:** DK-024

Run JS RegExp in a worker with timeout to protect from catastrophic backtracking; all flags (g i m s u y d v); matches with indices, groups, named groups; replace and split modes.

**Acceptance criteria**

- [ ] Evil regex `(a+)+$` terminated by timeout with explanation
- [ ] Match indices correct for unicode
- [ ] ≥ 30 unit tests

<a id="dk-304"></a>
#### DK-304 · Regex Tester UI and pattern explanation

**SP:** 8 · **Sprint:** S15 · **Labels:** `tool`, `utility`, `frontend` · **Depends on:** DK-303

Live match highlighting, groups table, replace preview, token-by-token explanation of the pattern, cheat sheet; note on JS vs PCRE differences. Includes docs and e2e.

**Acceptance criteria**

- [ ] Highlights update < 100 ms for 100 KB text
- [ ] Explanation covers classes, quantifiers, groups, lookarounds
- [ ] Docs + e2e done

### E60 · cURL Converter

<a id="dk-600"></a>
#### DK-600 · cURL command parser

**SP:** 8 · **Sprint:** S16 · **Labels:** `tool`, `http`

Shell-aware tokenizer (quotes, escapes, line continuations) and flag parser: -X, -H, -d/--data*, --json, -u, -F, -G, -b, -k, -L, -I, --url, --compressed. Intermediate request model + warnings for unsupported flags.

**Acceptance criteria**

- [ ] Parses commands copied from Chrome/Firefox DevTools
- [ ] Unsupported flags produce warnings, never silent drops
- [ ] ≥ 40 unit tests

<a id="dk-601"></a>
#### DK-601 · Generators: fetch, Python requests, PHP Guzzle

**SP:** 5 · **Sprint:** S16 · **Labels:** `tool`, `http` · **Depends on:** DK-600

Code generation from request model preserving method, headers, query, body, auth.

**Acceptance criteria**

- [ ] Snapshot tests per generator
- [ ] Generated Python/PHP pass syntax check in CI

<a id="dk-602"></a>
#### DK-602 · Generators: Go net/http, Java HttpClient

**SP:** 5 · **Sprint:** S16 · **Labels:** `tool`, `http` · **Depends on:** DK-600

Code generation for Go and Java 11+.

**Acceptance criteria**

- [ ] Generated Go passes `go vet`, Java compiles in CI

<a id="dk-603"></a>
#### DK-603 · cURL Converter UI, docs and e2e

**SP:** 5 · **Sprint:** S16 · **Labels:** `tool`, `http`, `frontend` · **Depends on:** DK-601, DK-602

Input editor, target tabs, warnings panel, copy; docs and e2e.

**Acceptance criteria**

- [ ] Warnings visible next to output
- [ ] Docs + e2e done

### E61 · HTTP Headers Analyzer

<a id="dk-610"></a>
#### DK-610 · HTTP headers parser and knowledge base

**SP:** 5 · **Sprint:** S17 · **Labels:** `tool`, `http`

Parse raw pasted response headers; knowledge base of ~60 headers with purpose, category (caching, CORS, security, content), MDN links.

**Acceptance criteria**

- [ ] Handles folded/duplicate headers
- [ ] Every header in KB has description and category

<a id="dk-611"></a>
#### DK-611 · Header analyzers: caching, CORS, security

**SP:** 8 · **Sprint:** S17 · **Labels:** `tool`, `http`, `security` · **Depends on:** DK-610

Analyze Cache-Control directives, CSP (parsed, common weaknesses), HSTS, CORS consistency, X-Content-Type-Options, Referrer-Policy, Permissions-Policy; indicative score with disclaimer (not a security audit).

**Acceptance criteria**

- [ ] Each check has pass/warn/fail fixtures
- [ ] Disclaimer visible near score

<a id="dk-612"></a>
#### DK-612 · HTTP Headers Analyzer UI, docs and e2e

**SP:** 5 · **Sprint:** S17 · **Labels:** `tool`, `http`, `frontend` · **Depends on:** DK-611

Paste mode UI with grouped results and explanations; docs and e2e.

**Acceptance criteria**

- [ ] Docs + e2e done

---

## R4 — v1.2 Database Deep-Dive

_SQL Explain Visualizer, Schema Visualizer (PostgreSQL)_ · 56 SP

### E41 · SQL Explain Visualizer

<a id="dk-410"></a>
#### DK-410 · PostgreSQL EXPLAIN JSON parser and plan model

**SP:** 8 · **Sprint:** S18 · **Labels:** `tool`, `database`

Parse `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)` output (also without ANALYZE) into a normalized node tree incl. loops, timing, rows, buffers, CTE/InitPlan/SubPlan.

**Acceptance criteria**

- [ ] Fixtures from PG 14–17 parsed
- [ ] Graceful handling of missing ANALYZE data
- [ ] ≥ 20 unit tests

<a id="dk-411"></a>
#### DK-411 · Plan metrics and heuristics

**SP:** 8 · **Sprint:** S18 · **Labels:** `tool`, `database` · **Depends on:** DK-410

Exclusive vs inclusive time, % of total, row estimate error factor, flags: seq scan on large tables, misestimate > 10×, sort/hash spill to disk, nested loop with many loops, high buffer reads.

**Acceptance criteria**

- [ ] Each flag has a test fixture
- [ ] UI copy states this is guidance, not a complete optimization audit

<a id="dk-412"></a>
#### DK-412 · Plan tree visualization

**SP:** 8 · **Sprint:** S18 · **Labels:** `tool`, `database`, `frontend` · **Depends on:** DK-411

Interactive tree (React Flow) with node type, time bar, rows actual vs estimated, flags; collapse subtrees; zoom/pan; text tree fallback on mobile.

**Acceptance criteria**

- [ ] Plans with 200 nodes render < 1 s
- [ ] Hottest node highlighted

<a id="dk-413"></a>
#### DK-413 · Node details panel and plain-language explanations

**SP:** 5 · **Sprint:** S19 · **Labels:** `tool`, `database`, `docs` · **Depends on:** DK-412

Dictionary explaining each node type (Seq Scan, Index Scan, Bitmap Heap Scan, Nested Loop, Hash Join, Merge Join, Sort, Aggregate…) shown in details panel.

**Acceptance criteria**

- [ ] All node types from fixtures have explanations

<a id="dk-414"></a>
#### DK-414 · SQL Explain Visualizer docs and e2e

**SP:** 3 · **Sprint:** S19 · **Labels:** `tool`, `docs`, `testing` · **Depends on:** DK-413

Documentation and e2e.

**Acceptance criteria**

- [ ] Docs pass template lint
- [ ] E2E green

### E42 · Database Schema Visualizer

<a id="dk-420"></a>
#### DK-420 · PostgreSQL DDL parser

**SP:** 8 · **Sprint:** S19 · **Labels:** `tool`, `database`

Parse CREATE TABLE (columns, types, defaults, NOT NULL), PK, UNIQUE, FK (inline, table constraint, ALTER TABLE), CREATE INDEX. Evaluate pgsql-ast-parser vs libpg-query WASM inside ticket.

**Acceptance criteria**

- [ ] pg_dump --schema-only output of a sample DB parsed
- [ ] Unsupported statements skipped with warnings

<a id="dk-421"></a>
#### DK-421 · ER diagram rendering with auto-layout

**SP:** 8 · **Sprint:** S19 · **Labels:** `tool`, `database`, `frontend` · **Depends on:** DK-420

Table nodes with columns, PK/FK icons; relation edges with cardinality; ELK auto-layout; pan/zoom; drag tables.

**Acceptance criteria**

- [ ] 50 tables render < 2 s
- [ ] Layout deterministic

<a id="dk-422"></a>
#### DK-422 · Schema Visualizer: export, search, indexes panel

**SP:** 5 · **Sprint:** S20 · **Labels:** `tool`, `database` · **Depends on:** DK-421

Export SVG/PNG, search & focus table, highlight relations, indexes panel.

**Acceptance criteria**

- [ ] Exported SVG opens in browser/Figma
- [ ] PNG export at 2×

<a id="dk-424"></a>
#### DK-424 · Schema Visualizer docs and e2e

**SP:** 3 · **Sprint:** S20 · **Labels:** `tool`, `docs`, `testing` · **Depends on:** DK-422

Documentation and e2e.

**Acceptance criteria**

- [ ] Docs pass template lint
- [ ] E2E green

---

## R5 — v1.3 API Playground

_Browser-based API client_ · 34 SP

### E70 · API Playground

<a id="dk-700"></a>
#### DK-700 · Request builder

**SP:** 8 · **Sprint:** S20 · **Labels:** `tool`, `http`, `frontend`

Method, URL, query params table synced with URL, headers table, body types: JSON, text, form-urlencoded, multipart.

**Acceptance criteria**

- [ ] Params ↔ URL sync tested
- [ ] Body editor switches language by type

<a id="dk-701"></a>
#### DK-701 · Auth helpers and environment variables

**SP:** 5 · **Sprint:** S20 · **Labels:** `tool`, `http` · **Depends on:** DK-700

Bearer, Basic, API key (header/query); environments with `{{var}}` substitution stored locally; secrets marked and masked.

**Acceptance criteria**

- [ ] Unresolved variables highlighted
- [ ] Secret values masked in UI

<a id="dk-702"></a>
#### DK-702 · Request execution and CORS transparency

**SP:** 8 · **Sprint:** S20 · **Labels:** `tool`, `http` · **Depends on:** DK-700

Execute via `fetch` with abort; measure time and size; show status and exposed headers; detect CORS/network errors and explain them honestly with remediation hints.

**Acceptance criteria**

- [ ] CORS failure shows dedicated explanation panel
- [ ] E2E against local mock server with/without CORS headers

<a id="dk-703"></a>
#### DK-703 · Response viewer

**SP:** 5 · **Sprint:** S21 · **Labels:** `tool`, `http`, `frontend` · **Depends on:** DK-702, DK-102

JSON pretty/tree (reuse), raw, headers, image preview, HTML preview in sandboxed iframe.

**Acceptance criteria**

- [ ] HTML preview sandboxed without scripts
- [ ] Large responses truncated with download option

<a id="dk-704"></a>
#### DK-704 · Request history and Copy as cURL

**SP:** 5 · **Sprint:** S21 · **Labels:** `tool`, `http` · **Depends on:** DK-702, DK-600

Local history (last 50, opt-out, secrets redacted), restore request, Copy as cURL.

**Acceptance criteria**

- [ ] History can be disabled and cleared
- [ ] Generated cURL re-imports identically (round-trip test)

<a id="dk-705"></a>
#### DK-705 · API Playground docs and e2e

**SP:** 3 · **Sprint:** S21 · **Labels:** `tool`, `docs`, `testing` · **Depends on:** DK-703, DK-704

Docs incl. CORS explanation and e2e.

**Acceptance criteria**

- [ ] Docs pass template lint
- [ ] E2E green

---

## R6 — v2.0 Backend & Webhooks

_Laravel API, infrastructure, Webhook Inspector_ · 111 SP

### E80 · Backend Platform (Laravel)

<a id="dk-800"></a>
#### DK-800 · Laravel API scaffold in monorepo

**SP:** 8 · **Sprint:** S21 · **Labels:** `backend`, `infra` · **Depends on:** DK-005

`apps/api` with latest stable Laravel (PHP 8.4), Docker Compose dev (PostgreSQL, Redis), `/health` endpoint, PHPUnit, Pint, Larastan level 8, Makefile/composer scripts; CI job for API.

**Acceptance criteria**

- [ ] `docker compose up` gives working API locally
- [ ] CI runs Pint, Larastan, PHPUnit against real PostgreSQL/Redis service containers

<a id="dk-801"></a>
#### DK-801 · Production Docker images and compose stack

**SP:** 8 · **Sprint:** S22 · **Labels:** `backend`, `infra` · **Depends on:** DK-800

Multi-stage image (FrankenPHP or nginx + php-fpm), queue worker and scheduler containers, Caddy/Traefik reverse proxy, env management.

**Acceptance criteria**

- [ ] Image < 200 MB, non-root user
- [ ] Stack runs with one `docker compose up -d`

<a id="dk-802"></a>
#### DK-802 · VPS provisioning and Cloudflare setup

**SP:** 5 · **Sprint:** S22 · **Labels:** `infra`, `security`

Hetzner VPS, SSH keys only, firewall (only 80/443 from Cloudflare IPs), unattended upgrades, Cloudflare proxy, origin certificate, WAF basic rules.

**Acceptance criteria**

- [ ] Provisioning documented as script/Ansible
- [ ] Origin not reachable bypassing Cloudflare

<a id="dk-803"></a>
#### DK-803 · Continuous deployment for API

**SP:** 8 · **Sprint:** S22 · **Labels:** `ci`, `infra` · **Depends on:** DK-801, DK-802

Build and push images to GHCR, deploy via SSH on tag, run migrations, health-check gate, one-command rollback.

**Acceptance criteria**

- [ ] Failed health check rolls back automatically
- [ ] Deploy documented in runbook

<a id="dk-804"></a>
#### DK-804 · PostgreSQL backups and restore drill

**SP:** 5 · **Sprint:** S23 · **Labels:** `infra` · **Depends on:** DK-802

Daily encrypted backups to S3-compatible storage, 14-day retention, documented and tested restore.

**Acceptance criteria**

- [ ] Restore drill performed and documented

<a id="dk-805"></a>
#### DK-805 · Observability: logs, uptime, error tracking

**SP:** 5 · **Sprint:** S23 · **Labels:** `observability`, `backend` · **Depends on:** DK-801

Structured JSON logs without payload bodies, uptime monitoring, Sentry for PHP with scrubbing, basic metrics.

**Acceptance criteria**

- [ ] Alert on downtime > 2 min
- [ ] No webhook payloads in logs (test)

<a id="dk-806"></a>
#### DK-806 · API conventions: versioning, errors, CORS, rate limiting, OpenAPI

**SP:** 5 · **Sprint:** S21 · **Labels:** `backend`, `architecture` · **Depends on:** DK-800

`/v1` prefix, RFC 9457 problem+json errors, CORS limited to DevKit origins, Redis rate limiter, OpenAPI spec generated (Scramble) and published in docs.

**Acceptance criteria**

- [ ] Error format tested
- [ ] Rate limit headers returned
- [ ] OpenAPI available at `/docs/api`

### E81 · Webhook Inspector

<a id="dk-810"></a>
#### DK-810 · Webhook data model and migrations

**SP:** 5 · **Sprint:** S22 · **Labels:** `backend`, `webhooks` · **Depends on:** DK-800

`endpoints` (public id 128-bit random, hashed view token, expires_at, response config, quotas) and `webhook_requests` (method, path, query, headers jsonb, body bytea, size, content_type, received_at). Indexes for listing and expiry.

**Acceptance criteria**

- [ ] Migrations reversible
- [ ] Factories and model tests

<a id="dk-811"></a>
#### DK-811 · Create endpoint API

**SP:** 5 · **Sprint:** S23 · **Labels:** `backend`, `webhooks` · **Depends on:** DK-810, DK-806

`POST /v1/endpoints` returns endpoint URL and view token (capability URL). TTL options 1h/24h/7d, per-IP creation rate limit.

**Acceptance criteria**

- [ ] Token stored hashed
- [ ] Rate limit tested
- [ ] Feature tests without mocks against PostgreSQL

<a id="dk-812"></a>
#### DK-812 · Webhook ingestion route

**SP:** 8 · **Sprint:** S23 · **Labels:** `backend`, `webhooks`, `security` · **Depends on:** DK-810

`ANY /h/{id}/{path?}` accepts all methods, stores raw body and headers, payload limit 1 MB, quota 500 requests/endpoint, per-endpoint rate limit, configurable response status/body/delay, 410 for expired.

**Acceptance criteria**

- [ ] Binary bodies stored byte-exact
- [ ] Over-limit returns 413/429 without storing
- [ ] Load test: 200 req/s sustained on target VPS

<a id="dk-813"></a>
#### DK-813 · Read API: list, filter, get, download

**SP:** 8 · **Sprint:** S24 · **Labels:** `backend`, `webhooks` · **Depends on:** DK-812

Cursor-paginated list, filters (method, content type, date range, full-text search in headers/body), single request, raw download; auth via view token header.

**Acceptance criteria**

- [ ] Wrong token returns 404 (no enumeration)
- [ ] Search uses indexed query (EXPLAIN checked)

<a id="dk-814"></a>
#### DK-814 · Retention and cleanup jobs

**SP:** 5 · **Sprint:** S24 · **Labels:** `backend`, `webhooks`, `privacy` · **Depends on:** DK-812

Scheduled job deletes expired endpoints and requests in batches; manual delete endpoint/request APIs.

**Acceptance criteria**

- [ ] Expired data removed within 15 min of expiry
- [ ] Deletes are hard deletes (tested)

<a id="dk-815"></a>
#### DK-815 · Live updates for new requests

**SP:** 5 · **Sprint:** S24 · **Labels:** `backend`, `webhooks` · **Depends on:** DK-813

Cursor-based polling (`since` param, ETag/304) as baseline; ADR on Laravel Reverb/SSE for later.

**Acceptance criteria**

- [ ] New request visible in UI within 3 s
- [ ] Idle polling returns 304

<a id="dk-816"></a>
#### DK-816 · Frontend: create and manage endpoints

**SP:** 5 · **Sprint:** S24 · **Labels:** `frontend`, `webhooks` · **Depends on:** DK-811, DK-021

Create endpoint flow, copy URL, TTL countdown, endpoints list kept in localStorage (with view tokens), delete endpoint.

**Acceptance criteria**

- [ ] Lost tokens cannot be recovered — UI explains this
- [ ] Works on mobile

<a id="dk-817"></a>
#### DK-817 · Frontend: request list and detail viewer

**SP:** 8 · **Sprint:** S25 · **Labels:** `frontend`, `webhooks` · **Depends on:** DK-813, DK-816

Virtualized request list; detail tabs: overview, headers, query, body (JSON/XML/text/form/hex), copy as cURL, download payload.

**Acceptance criteria**

- [ ] 10k requests list scrolls smoothly
- [ ] Binary body shown as hex dump

<a id="dk-818"></a>
#### DK-818 · Frontend: search, filtering and live indicator

**SP:** 5 · **Sprint:** S25 · **Labels:** `frontend`, `webhooks` · **Depends on:** DK-815, DK-817

Filter bar mapped to API filters, live update indicator with pause, delete requests.

**Acceptance criteria**

- [ ] Filters reflected in URL
- [ ] Paused stream buffers new count

<a id="dk-819"></a>
#### DK-819 · Webhook Inspector security review and abuse protection

**SP:** 8 · **Sprint:** S25 · **Labels:** `security`, `backend` · **Depends on:** DK-812, DK-813

Threat model, `X-Robots-Tag: noindex` on capability URLs, strict CSP on viewer, no HTML rendering of payloads, Cloudflare WAF/rate rules, abuse contact, k6 load test.

**Acceptance criteria**

- [ ] Threat model doc merged
- [ ] k6 report attached
- [ ] Pen-test checklist (OWASP ASVS L1 subset) passed

<a id="dk-820"></a>
#### DK-820 · Webhook Inspector docs and e2e

**SP:** 5 · **Sprint:** S26 · **Labels:** `docs`, `testing`, `webhooks` · **Depends on:** DK-818

Docs (privacy, retention, limits) and Playwright e2e against dockerized API in CI.

**Acceptance criteria**

- [ ] E2E: create endpoint → send webhook via curl → see it in UI
- [ ] Privacy page updated (server-side tool)

---

## R7 — v2.1 Webhooks Pro

_Signatures, replay, presets, Event Payload Viewer, Headers URL mode_ · 60 SP

### E61 · HTTP Headers Analyzer

<a id="dk-613"></a>
#### DK-613 · URL fetch mode via backend with SSRF protection

**SP:** 8 · **Sprint:** S26 · **Labels:** `tool`, `http`, `backend`, `security` · **Depends on:** DK-806

`GET /v1/headers?url=` in Laravel: HEAD/GET with redirects up to 5, blocks private/reserved IPs (incl. DNS rebinding via resolved-IP pinning), only http/https, ports 80/443, 5 s timeout, rate limit.

**Acceptance criteria**

- [ ] SSRF test suite (localhost, 169.254.169.254, IPv6, redirects to private) passes
- [ ] UI states that URL is fetched by server

### E82 · Webhooks Advanced & Event Payloads

<a id="dk-830"></a>
#### DK-830 · Client-side signature verification (Stripe, GitHub, generic HMAC)

**SP:** 8 · **Sprint:** S27 · **Labels:** `webhooks`, `security` · **Depends on:** DK-817

Verify Stripe-Signature (with timestamp tolerance), X-Hub-Signature-256, generic HMAC-SHA256 header in the browser using Web Crypto; secret never sent to server.

**Acceptance criteria**

- [ ] Official test vectors pass
- [ ] Privacy guard covers secret input

<a id="dk-831"></a>
#### DK-831 · Provider presets and event detection

**SP:** 5 · **Sprint:** S26 · **Labels:** `webhooks` · **Depends on:** DK-817

Detect Stripe/GitHub/Slack/Shopify events by headers, show event type and link to provider docs.

**Acceptance criteria**

- [ ] Detection fixtures per provider

<a id="dk-832"></a>
#### DK-832 · Server-side replay with SSRF protection

**SP:** 13 · **Sprint:** S27 · **Labels:** `webhooks`, `backend`, `security` · **Depends on:** DK-813, DK-613

Replay stored request to a user URL: http/https only, ports 80/443/8080/8443, block private/reserved ranges incl. IPv6 and DNS rebinding (resolve once, pin IP), redirects disabled, 10 s timeout, 1 MB response cap, replay rate limit; show target response.

**Acceptance criteria**

- [ ] SSRF test suite passes
- [ ] Replay result stored and displayed
- [ ] Audit log of replays (without bodies)

<a id="dk-833"></a>
#### DK-833 · Browser replay to localhost

**SP:** 5 · **Sprint:** S27 · **Labels:** `webhooks`, `frontend` · **Depends on:** DK-817

Replay from the browser to `http://localhost:*` for local development; explain CORS requirements.

**Acceptance criteria**

- [ ] Works with local server that enables CORS
- [ ] Clear error otherwise

<a id="dk-834"></a>
#### DK-834 · Compare two webhook events

**SP:** 3 · **Sprint:** S26 · **Labels:** `webhooks` · **Depends on:** DK-817, DK-110

Select two requests and diff bodies/headers using JSON Diff.

**Acceptance criteria**

- [ ] Reuses DK-110 engine

<a id="dk-835"></a>
#### DK-835 · Retry simulation

**SP:** 5 · **Sprint:** S28 · **Labels:** `webhooks`, `backend` · **Depends on:** DK-812

Endpoint response rules: fail first N requests with chosen status, add delay, then succeed.

**Acceptance criteria**

- [ ] Rules covered by feature tests

<a id="dk-840"></a>
#### DK-840 · Event Payload Viewer

**SP:** 8 · **Sprint:** S28 · **Labels:** `tool`, `webhooks` · **Depends on:** DK-130, DK-121

Browse curated sample payloads per provider with field descriptions, generated JSON Schema and types (reuse E12/E13).

**Acceptance criteria**

- [ ] Field docs rendered next to JSON
- [ ] “Generate types” opens JSON to Types prefilled

<a id="dk-841"></a>
#### DK-841 · Payload library content

**SP:** 5 · **Sprint:** S28 · **Labels:** `content`, `webhooks` · **Depends on:** DK-840

Author 20+ sample events (Stripe, GitHub, Slack, Shopify, Twilio) written by us based on public docs, with source links.

**Acceptance criteria**

- [ ] Each sample validated against its schema
- [ ] Sources linked

---

## R8 — v2.2 Expansion

_German locale, Dockerfile Helper, Playground advanced, MySQL DDL_ · 69 SP

### E42 · Database Schema Visualizer

<a id="dk-423"></a>
#### DK-423 · MySQL DDL support

**SP:** 8 · **Sprint:** S30 · **Labels:** `tool`, `database` · **Depends on:** DK-420

Extend parser for MySQL dialect (backticks, ENGINE, KEY definitions, AUTO_INCREMENT).

**Acceptance criteria**

- [ ] mysqldump --no-data sample parsed

### E52 · Dockerfile Helper

<a id="dk-504"></a>
#### DK-504 · Dockerfile linter with explanations

**SP:** 8 · **Sprint:** S29 · **Labels:** `tool`, `devops`

Rule-based checks (hadolint-inspired subset): `latest` tag, missing USER, apt without `--no-install-recommends`/cleanup, ADD vs COPY, missing HEALTHCHECK, too many layers, secrets in ENV. Each rule explained.

**Acceptance criteria**

- [ ] ≥ 15 rules with fixtures
- [ ] Findings linked to lines

<a id="dk-505"></a>
#### DK-505 · Dockerfile templates generator

**SP:** 5 · **Sprint:** S29 · **Labels:** `tool`, `devops` · **Depends on:** DK-504

Generate multi-stage Dockerfiles for Node, PHP/Laravel, Python, Go with options. Includes docs and e2e.

**Acceptance criteria**

- [ ] Generated templates pass own linter
- [ ] Docs + e2e done

### E70 · API Playground

<a id="dk-706"></a>
#### DK-706 · Import cURL into Playground

**SP:** 3 · **Sprint:** S30 · **Labels:** `tool`, `http` · **Depends on:** DK-704

Paste cURL to fill request builder (reuse parser).

**Acceptance criteria**

- [ ] Warnings for unsupported flags shown

<a id="dk-707"></a>
#### DK-707 · OpenAPI import

**SP:** 8 · **Sprint:** S30 · **Labels:** `tool`, `http` · **Depends on:** DK-700

Import OpenAPI 3.x (JSON/YAML) and list operations to prefill requests.

**Acceptance criteria**

- [ ] Petstore and 2 real-world specs import

<a id="dk-708"></a>
#### DK-708 · Collections

**SP:** 8 · **Sprint:** S31 · **Labels:** `tool`, `http` · **Depends on:** DK-704

Save requests into collections (local), import/export JSON.

**Acceptance criteria**

- [ ] Export/import round-trip

<a id="dk-709"></a>
#### DK-709 · Request chaining

**SP:** 8 · **Sprint:** S31 · **Labels:** `tool`, `http` · **Depends on:** DK-708, DK-701

Extract values from a response (JSONPath) into variables used by next requests.

**Acceptance criteria**

- [ ] Chained login→request scenario e2e

### E90 · German Localization

<a id="dk-900"></a>
#### DK-900 · Prepare German locale

**SP:** 5 · **Sprint:** S29 · **Labels:** `i18n` · **Depends on:** DK-045

Enable `de` locale, locale switcher (EN/DE), hreflang tags, locale-aware date/number formatting.

**Acceptance criteria**

- [ ] /de routes exported statically
- [ ] hreflang validated

<a id="dk-901"></a>
#### DK-901 · Translate UI to German

**SP:** 5 · **Sprint:** S29 · **Labels:** `i18n`, `content` · **Depends on:** DK-900

Translate shell and all tool UI catalogs; terminology glossary.

**Acceptance criteria**

- [ ] 0 missing keys
- [ ] Glossary in docs

<a id="dk-902"></a>
#### DK-902 · Translate documentation for top tools

**SP:** 8 · **Sprint:** S30 · **Labels:** `i18n`, `docs` · **Depends on:** DK-900

German docs for the 8 most used tools; fallback to EN with notice for others.

**Acceptance criteria**

- [ ] Fallback notice shown

<a id="dk-903"></a>
#### DK-903 · German Impressum/Privacy and SEO check

**SP:** 3 · **Sprint:** S29 · **Labels:** `i18n`, `legal`, `seo` · **Depends on:** DK-900, DK-060

German versions of legal pages, sitemap per locale.

**Acceptance criteria**

- [ ] Sitemap lists both locales
