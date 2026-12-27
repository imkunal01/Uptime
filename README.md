# Multi-Tenant Uptime Monitoring SaaS

Multi-tenant uptime monitoring SaaS built as a TypeScript monorepo (`npm` workspaces) with a modular-monolith backend.

See `docs/` for product requirements, architecture, roadmap, and rules (`AGENTS.md`).

## Monorepo layout

- `apps/api` — Express 5 API, Prisma 6 (PostgreSQL), Redis (`ioredis`), Zod validation, `argon2` + `jose` auth, Vitest + Supertest
- `apps/web` — React + Vite app calling `/health` and `/api/v1/*`
- `packages/shared` — Shared Zod schemas and TypeScript types (`@uptime/shared`)

## Implemented phases

### Phase 0: Setup
- Express 5 `GET /health` checking both PostgreSQL (`SELECT 1`) and Redis (`PING`)
- Docker Compose running `postgres`, `redis`, `api`, and `web`
- ESLint, TypeScript type checking, Vitest + Supertest tests, GitHub Actions CI workflow

### Phase 1: Authentication
- Prisma migration `init_auth`: `User` and `RefreshToken` tables
- `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout`, `GET /api/v1/me`
- `argon2` password hashing, short-lived `HS256` access token (kept in memory only), rotating `httpOnly` refresh cookie stored SHA-256 hashed with replay detection
- CSRF checks (`SameSite=Lax`, `Path=/api/v1/auth`, `Origin` allowlist, and required `X-Requested-With: uptime-web` on `/auth/refresh` and `/auth/logout`)
- React sign-in / register form, silent session refresh on page load, and protected page calling `GET /api/v1/me`

Organizations, invitations, RBAC, monitors, workers, and billing are intentionally deferred to later phases.

## Prerequisites

- Node.js `22+` (with `npm`)
- Docker Desktop (for PostgreSQL, Redis, API, and web)

## Setup

1. Copy the example environment file and set a random 32+ character `JWT_ACCESS_SECRET` in `.env`:

   ```powershell
   Copy-Item .env.example .env
   ```

   You can generate a secret with:

   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
   ```

2. Install dependencies:

   ```powershell
   npm install
   ```

3. Generate the Prisma client and build all workspaces:

   ```powershell
   npm run prisma:generate
   npm run build
   ```

## Run with Docker Compose

Make sure Docker Desktop is running, then:

```powershell
docker compose up --build --watch
```

This enables Docker Compose Watch (`develop.watch` in `docker-compose.yml`):
- Edits inside `apps/api/src` and `apps/web/src` (plus `apps/web/index.html`) sync straight into the containers for `tsx watch` / Vite HMR.
- Edits to `apps/web/vite.config.ts` sync and restart the `web` container.
- Edits to `package.json`, `package-lock.json`, `apps/api/prisma`, or `packages/shared` automatically rebuild the affected image (reusing the cached `npm ci` layer when dependencies did not change).

If containers are already running without `--watch`, run `docker compose watch` in a separate terminal.

Apply database migrations (when starting against a fresh database):

```powershell
node --env-file=.env -e "import('node:child_process').then(c => process.exit(c.spawnSync('npm', ['run', 'prisma:migrate:deploy'], { stdio: 'inherit', shell: true }).status ?? 1))"
```

- Web UI: `http://localhost:5173`
- API health check: `http://localhost:3000/health`

Stop containers with `docker compose down` (add `-v` to delete Postgres/Redis volumes).

## Run locally without containerizing API/web

1. Start PostgreSQL and Redis only:

   ```powershell
   docker compose up -d postgres redis
   ```

2. Ensure `.env` exists at the repository root with `JWT_ACCESS_SECRET` set (at least 32 chars).

3. Apply Prisma migrations (make sure `DATABASE_URL` is exported or loaded from `.env`):

   ```powershell
   $env:DATABASE_URL="postgresql://postgres:postgres@localhost:5432/uptime_saas?schema=public"
   npm run prisma:migrate:deploy
   ```

4. Start the API and web dev servers in separate terminals:

   ```powershell
   npm run build:shared
   npm run dev:api
   npm run dev:web
   ```

`apps/web` proxies `/health` and `/api` to `VITE_API_TARGET` (default `http://localhost:3000`).

## Checks

```powershell
npm run prisma:validate       # Requires DATABASE_URL in environment or apps/api/.env
npm run prisma:generate
npm run build
npm run lint
npm run typecheck
npm test                      # auth.test.ts runs against DATABASE_URL (cleans up its own @test.local rows)
```
