# Caddy with the built frontend. Built from the repository root, because the
# frontend generates its API client from backend/openapi.yaml.
FROM oven/bun:1.4.2 AS build

WORKDIR /src/frontend
COPY frontend/package.json frontend/bun.lock ./
RUN bun install --frozen-lockfile

COPY backend/openapi.yaml /src/backend/openapi.yaml
COPY frontend/ ./
# Vite writes these into the bundle at build time, so changing one needs a rebuild.
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_ANON_KEY
RUN bun run build

FROM caddy:2

COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /src/frontend/dist /srv
