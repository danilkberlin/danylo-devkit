# syntax=docker/dockerfile:1

# Dependencies and source. Debian instead of Alpine: the glibc builds of SWC, Tailwind and
# Turborepo are the ones CI uses.
FROM node:26-trixie-slim AS base
ENV HUSKY=0 \
    NEXT_TELEMETRY_DISABLED=1 \
    TURBO_TELEMETRY_DISABLED=1
WORKDIR /app
RUN chown node:node /app
COPY --chown=node:node package.json ./
# Node 26 has no Corepack. The version comes from "packageManager", as in CI.
RUN npm install --global "$(node -p 'require("./package.json").packageManager')"
USER node
# Needs only the lockfile, so source changes don't download the packages again.
COPY --chown=node:node pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch
COPY --chown=node:node . .
# Not `--offline`: pnpm checks the lockfile against registry metadata, which `fetch` doesn't keep.
RUN pnpm install --frozen-lockfile

# Dev server with hot reload, see compose.yaml.
FROM base AS dev
EXPOSE 3000
CMD ["pnpm", "--filter", "@devkit/web", "dev"]

FROM base AS build
RUN pnpm build

# The static export behind nginx, as a non-root user.
FROM nginxinc/nginx-unprivileged:1.30-alpine-slim AS web
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/web/out /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD wget -q --spider http://127.0.0.1:8080/ || exit 1
