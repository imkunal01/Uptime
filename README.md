# Multi-Tenant Uptime Monitoring SaaS

Phase 0 foundation for a multi-tenant uptime monitoring SaaS built as a TypeScript monorepo (`npm` workspaces).

See `docs/` for product requirements, architecture, roadmap, and rules (`AGENTS.md`).

## Monorepo layout

- `apps/api` — Express 5 API, Prisma 6 (PostgreSQL), Redis (`ioredis`), Zod env validation, Vitest + Supertest
- `apps/web` — React + Vite page calling `GET /health`
- `packages/shared` — Shared Zod schemas and TypeScript types (`@uptime/shared`)

## Phase 0 scope

- Express 5 `GET /health` checking both PostgreSQL (`SELECT 1`) and Redis (`PING`)
- React + Vite page displaying **API OK** (or **API Error** with per-service statuses)
- Docker Compose running `postgres`, `redis`, `api`, and `web`
- Prisma 6 configured against PostgreSQL with **no feature tables yet**
- ESLint, TypeScript type checking, API tests, and GitHub Actions CI workflow

Authentication, organizations, RBAC, monitors, workers, and billing are intentionally deferred to later phases.

## Prerequisites

- Node.js `22+` (with `npm`)
- Docker Desktop (for running PostgreSQL, Redis, API, and web together)

## Setup

1. Copy the example environment file:

   ```powershell
   Copy-Item .env.example .env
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

## Run everything with Docker Compose

Make sure Docker Desktop is running, then:

```powershell
docker compose up --build
```

- Web UI: `http://localhost:5173` (should display **API OK**)
- API health check: `http://localhost:3000/health`

Stop containers with `docker compose down` (add `-v` to delete Postgres/Redis volumes).

## Run locally without containerizing API/web

1. Start PostgreSQL and Redis only:

   ```powershell
   docker compose up -d postgres redis
   ```

2. Ensure `.env` exists at the repository root (copied from `.env.example`).

3. Start the API and web dev servers in separate terminals:

   ```powershell
   npm run build:shared
   npm run dev:api
   npm run dev:web
   ```

`apps/web` proxies `/health` to `VITE_API_TARGET` (default `http://localhost:3000`).

## Checks

```powershell
npm run prisma:validate   # Requires DATABASE_URL in environment or apps/api/.env
npm run prisma:generate
npm run build
npm run lint
npm run typecheck
npm test
```

## Connecting Prisma (Phase 0 -> Phase 1)

Prisma 6 is wired to `DATABASE_URL` in `apps/api/prisma/schema.prisma`, with no models yet.

1. Start PostgreSQL (`docker compose up -d postgres`) or point `DATABASE_URL` in `.env` at your Postgres instance.
2. When running Prisma CLI commands directly from your host, make sure `DATABASE_URL` is exported in your shell (or copy it into `apps/api/.env`).
3. Verify connectivity:

   ```powershell
   $env:DATABASE_URL="postgresql://postgres:postgres@localhost:5432/uptime_saas?schema=public"
   npm run prisma:validate
   echo "SELECT 1;" | npm exec --workspace=@uptime/api -- prisma db execute --stdin --schema=prisma/schema.prisma
   ```

4. Migrations begin in Phase 1 when `User` and `RefreshToken` are added (`npm exec --workspace=@uptime/api -- prisma migrate dev --name init_auth`).
