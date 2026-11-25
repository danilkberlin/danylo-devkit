# @devkit/web

Next.js frontend: App Router, TypeScript (strict), Tailwind CSS v4 and shadcn/ui (Radix). It is built as a static export: `next build` writes plain HTML/JS/CSS to `out/`, with no server at runtime.

| Script           | What it does                                               |
| ---------------- | ---------------------------------------------------------- |
| `pnpm dev`       | Dev server on http://localhost:3000                        |
| `pnpm build`     | Static export to `out/`                                    |
| `pnpm lint`      | ESLint with the shared `@devkit/config-eslint/next` preset |
| `pnpm typecheck` | Generates route types, then runs `tsc --noEmit`            |

Imports:

- `@/…` resolves to `src/…`
- `@devkit/…` resolves to workspace packages in `packages/`: add one with `pnpm add @devkit/<name>@workspace:*`. Packages can export TypeScript source directly; Next compiles it.

Add shadcn/ui components with `pnpm dlx shadcn@latest add <component>` from this directory. They land in `src/components/ui/`.

Static export rules: no API routes, server actions, middleware or `next/image` optimization. Dynamic routes need `generateStaticParams`.
