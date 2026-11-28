# Admin SPA (ADR 0019), built from the repo root: docker build -f admin/Dockerfile .
FROM node:24-slim AS build
RUN corepack enable
WORKDIR /repo

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY admin/package.json admin/
COPY web-kit/package.json web-kit/
COPY shared/package.json shared/
RUN pnpm install --frozen-lockfile --filter @ecommerce/admin... --ignore-scripts

COPY tsconfig.base.json ./
COPY shared shared
COPY web-kit web-kit
COPY admin admin
WORKDIR /repo/admin
RUN pnpm build

# Static files under /srv/admin, so the URL path maps to the file path; the main Caddy proxies /admin* here.
FROM caddy:2-alpine
COPY admin/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /repo/admin/dist /srv/admin
