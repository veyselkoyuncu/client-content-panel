# Client & Content Tracking Panel — API

REST API for the content tracking panel: session auth, clients, contents and dashboard summary. Fastify, TypeScript, Kysely, PostgreSQL. Runs independently of the frontend.

## Commands

```
cp .env.example .env
docker compose up -d --build                          # db + migrate + api on 127.0.0.1:3002
docker compose run --rm migrate node dist/db/seed.js  # reset demo data
docker compose down                                   # stop, keep data
docker compose down -v                                # stop and drop the database volume

docker compose up -d db   # database only, then:
npm run dev               # API with reload on :4000
npm run db:migrate
npm run db:seed
npm run typecheck
npm test                  # API tests against a recreated panel_test database
```

## Structure

```
src/
  server.ts, app.ts        bootstrap, plugins, route registration
  config/env.ts            environment validation
  db/                      connection, table types, migrations, migrator, seed
  modules/<name>/          *.routes.ts → *.service.ts → *.repository.ts, *.schemas.ts
  shared/                  errors, error handler, validation helpers
```

## Domain rules

- Every content item belongs to exactly one client (`client_id NOT NULL`, `ON DELETE RESTRICT`).
- Content types: `social_post`, `blog_post`, `web_page`, `other`.
- Social posts can target several platforms (`instagram`, `linkedin`, `tiktok`, `x`, `facebook`, `youtube`); other types have none, and changing the type away from `social_post` clears them. One status covers all platforms of a content; platforms that need separate approval are separate contents.
- Content statuses: `draft`, `in_review`, `published`. New content starts as `draft` or `in_review`, never `published`.
- Allowed transitions: `draft → in_review`, `in_review → draft | published`. Published content is read-only; the only way back is the unpublish action (`published → draft`). Invalid transitions return `409 INVALID_TRANSITION`.
- Every creation, status change and deletion is recorded in `content_status_events` (`action`) with the acting user, in the same transaction as the change. Events copy the content title and client name, so history survives deleting the content (`content_id` becomes null) or the client.
- Content has an optional due date (planned publish date). Content is overdue when its due date is before today (Europe/Istanbul) and it is not published.
- Client names are unique, case-insensitive with Turkish casing rules.
- A client with content cannot be deleted.
- Dashboard numbers are computed with aggregate queries on every request.
- Authentication uses an opaque session token in an httpOnly cookie; only its SHA-256 hash is stored in `sessions`. Sessions last 7 days. There is no registration; users come from the seed.
- A content can have one assignee (`assignee_id`, set to null when the user is deleted). Every assignee change, including the first one at creation, is an `assigned` event with the previous and new person. Users without a password hash are team members who can be assigned but cannot sign in.

## Conventions

- Routes never query the database directly; services hold the rules, repositories hold the queries.
- Request input is validated with Zod through `parseInput`; failures become `400 VALIDATION_ERROR` with field details.
- Every route is described in `src/docs/openapi.ts` (request schemas come from the Zod schemas, responses are written there). A test fails when a route is added or removed without updating it.
- Errors are thrown as `AppError` (`notFound`, `conflict`, `validationError`, `unauthorized`) and rendered by the central error handler.
- Response shape: `{ data }` for success, `{ data, meta }` for lists, `{ error: { code, message, details? } }` for errors.
- JSON uses camelCase; the database uses snake_case (Kysely `CamelCasePlugin`).
- Schema changes only through new files in `src/db/migrations/`, registered in `migrations/index.ts`. Never edit a migration that has been deployed.
- Avoid N+1 queries; use joins and aggregates.
- Code, identifiers and commit messages in English; user-facing messages in Turkish.
- Comments only where the reason is not obvious from the code.
- Never commit `.env` files or secrets.

## Workflow

- `main` only changes through pull requests; every change gets its own branch (`feat/…`, `fix/…`, `chore/…`).
- A change is verified locally (`npm run typecheck`, `npm test`, and manually against the running API) before it is committed.
- Pull requests must pass CI (typecheck and tests against PostgreSQL) before they are merged.
- Schema changes ship as a new migration in the same pull request as the code that needs them.
- After a merge that touches `backend/`, the API is redeployed on the VM.

## Deployment

Docker Compose on a Linux VM (ARM64) behind Caddy at `https://panel-api.lazyantlab.com`. The API binds to `127.0.0.1:3002`; the database port is bound to loopback only.

Redeploy after merging to `main` (migrations run automatically before the API starts):

```
cd ~/apps/client-content-panel && git pull --ff-only
cd backend && docker compose up -d --build
```
