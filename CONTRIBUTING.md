# Contributing

This repository contains a Go API and a React frontend.

The API is Fiber v3 with Huma generating OpenAPI 3.1 and Scalar docs from the
handler types. See `backend/README.md` for the backend layout and how to add an
endpoint.

## Prerequisites

- Docker Desktop, running with Linux containers
- mise
- Git
- PowerShell 7 on Windows

## Setup

Copy `.env.example` to `.env` and fill it in (the root `README.md` says where
each value comes from). Then, from the repository root:

```sh
mise run bootstrap
mise run setup
mise run db:dev:start
mise run db:dev:migrate:up
mise run dev
```

## Secrets

`.env.example` is the committed list of variable names, with no values. `.env`
holds the real ones and is never committed. Docker Compose and every mise task
read it.

The same file serves local development and production. For local development
`DB_*` describes the Postgres that Compose runs, and storage points at Floci:

```sh
DB_HOST=db
DB_PORT=5432
DB_USER=app
DB_PASSWORD=<anything>
DB_NAME=app
API_PORT=8080
S3_ENDPOINT=http://localhost:4566
S3_PUBLIC_URL=http://localhost:4566/basics
S3_REGION=us-east-1
S3_BUCKET=basics
AWS_ACCESS_KEY_ID=test
AWS_SECRET_ACCESS_KEY=test
```

Run `mise run floci:start` and `mise run floci:bucket` before the API, which
checks the bucket at startup. Supabase, Modal, OpenRouter and Shopify use the
real accounts even locally. To run a `db:prod:*` task or
`mise run deploy`, switch `DB_*` to the Supabase session pooler and fill in
`DEPLOY_HOST` and `DOMAIN`.

## Development

`mise run dev` runs the frontend with Bun and the API plus PostgreSQL in
Compose. It starts PostgreSQL only if it is not already running, so a database
left over from an earlier task is reused. Ctrl+C stops the frontend and removes
the API container. PostgreSQL keeps running; stop it with
`mise run db:dev:stop`.

Run only one part when needed:

```sh
mise run backend
mise run frontend
```

The API is available at `http://localhost:8080`. Scalar API docs are at
`http://localhost:8080/docs`.

## Database

```sh
mise run db:dev:start
mise run db:dev:migrate:create -- add_widgets
mise run db:dev:migrate:up
mise run db:dev:migrate:down
mise run db:dev:migrate:status
mise run db:dev:reset
mise run db:dev:stop
```

Migrations live in `backend/internal/database/migrations` and are embedded into
the binary. The server checks at startup that they have all been applied and
refuses to start otherwise; it never applies them itself.

Do not edit a migration that has already been applied. Create a new migration
instead. `db:dev:reset` deletes the local PostgreSQL volume.

## Supabase

Supabase hosts the production database and issues auth tokens. Application
development runs against the local PostgreSQL above; only migrations are pushed
to Supabase.

```sh
mise run db:prod:migrate:status
mise run db:prod:migrate:up
mise run db:prod:migrate:down
```

These run the same embedded migrations as the development tasks, from the host
rather than inside the API container. Both environments describe the database
with the same `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, and `DB_NAME`; the
prod task assembles a connection string from them and escapes the password.

In prod, `DB_PORT` must be 5432, the session-mode pooler. The transaction pooler
on 6543 gives each statement a different backend, which strands the session
advisory lock Goose takes. Locally `DB_PORT` only picks which host port the
container publishes on, since the API always reaches PostgreSQL on 5432 inside
the Compose network.

The API reads `SUPABASE_URL` in every environment, including local development,
so token verification talks to the real project while the data stays local. To
check that a machine can reach it:

```sh
curl localhost:8080/health/supabase
```

That fetches the project's public JWKS document and returns it. A 502 carries
the underlying DNS, TLS, or HTTP error. It is separate from `/health`, which
never reports on a dependency. Note the JWKS path is
`/auth/v1/.well-known/jwks.json`; the shorter `/auth/v1/jwks` sits behind the
API gateway and answers 401.

The frontend reads `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, which Vite
substitutes at build time; `src/lib/supabase.ts` is the only place that calls
`createClient`.

`users.id` holds the `sub` claim from a Supabase access token. There is no
foreign key to `auth.users`, because that schema exists only in the Supabase
project and migrations have to apply locally too. Nothing at the database level
enforces that a row matches a real Supabase account, or removes it when one is
deleted, so the application is the only thing keeping the table honest.

To delete someone's account, remove the auth account and their app data
together, in one transaction, after a confirmation prompt:

```sh
mise run db:prod:user:delete -- someone@example.com
```

`POST /api/v1/users/me` creates the row, and `repository.User.Create` writes it.
The id it takes must come from a token that has already been verified, never
from a request body or a path parameter.

Project settings (auth providers, redirect URLs, JWT expiry) are managed in the
Supabase dashboard, not in this repository.

## AWS emulator

Floci is independent of the application stack:

```sh
mise run floci:start
mise run floci:status
mise run floci:stop
mise run floci:reset
```

Floci listens on `http://localhost:4566` and is not stopped by the backend or
combined development task.

## Before opening a change

```sh
mise run api:generate
mise run fmt
mise run lint
mise run build
mise run test
```

The OpenAPI YAML is generated manually at `backend/openapi.yaml`. It is not
regenerated during Air reloads, and CI fails if the committed file differs from
what the code produces.

The frontend's API client is generated from that file into
`frontend/src/api/generated`, which is not committed. `bun run dev`, `build`,
and `typecheck` regenerate it, so run `mise run api:generate` after changing a
route before you expect the frontend to see it.

`@hey-api/openapi-ts` is pinned to a `next` prerelease because the stable
release crashes on TypeScript 7, which has no compiler API for it to import
([hey-api#4235](https://github.com/hey-api/hey-api/issues/4235)). Move back to
a stable version once one supports TypeScript 7. A dependency bot may offer
`0.97.3` or later as a security fix for GHSA-hhx9-57xq-r5rw, because the
prerelease's version string sorts below that range. Taking that offer brings
the crash back.

Fill in `.github/pull_request_template.md` when you open a pull request.

## Deploying

See the root `README.md`.
