# ADR-011: One static build per locale

- Status: accepted
- Date: 2026-12-11
- Refines: ADR-002 (static export), ADR-008 (i18n from day one)

## Context

`plan/02-Architecture.md` sketches an `app/[locale]/` folder. In a static export nothing can rewrite URLs, so English would live at `/en/tools/…` instead of `/tools/…`, and `/` would need a redirect. A second, unprefixed copy of the routes fails to build while English is the only locale, because a dynamic segment needs at least one page.

## Decision

Build the site once per locale with `NEXT_PUBLIC_LOCALE`, and set Next.js' `basePath` to the locale's prefix. `scripts/build.ts` puts English into `out/` and every other locale into `out/<locale>/`.

## Consequences

- English URLs have no prefix; German will be under `/de`.
- Routes, links and components don't deal with locales. Adding one takes a catalog and an entry in `src/i18n/config.ts`.
- Pages contain the messages of one language only.
- Build time and the size of `out/` grow with every locale.
- Switching the language is a full page load.
