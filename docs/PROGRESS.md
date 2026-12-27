# Progress

Current phase: 0 (awaiting Docker / GitHub Actions live verification)

## Done
- Documentation
- Phase 0 monorepo setup (`npm` workspaces): `apps/api`, `apps/web`, `packages/shared`
- Shared `healthResponseSchema` and `HealthResponse` type in `packages/shared`
- Express 5 API with Zod env validation, Prisma 6 schema (no feature tables), `ioredis` client, error middleware, and `GET /health` checking both PostgreSQL and Redis
- React + Vite status page calling `/health` (via Vite proxy) and showing `API OK` or `API Error` with per-service statuses
- `docker-compose.yml` (`postgres`, `redis`, `api`, `web`), Dockerfiles, `.env.example`, `.gitignore`, `.dockerignore`, ESLint flat config, `.github/workflows/ci.yml`, and `README.md`
- Verified locally (Node `v26.15.0`, `npm` `11.21.3`):
  - `npm run prisma:validate` (with `DATABASE_URL` set) passed
  - `npm run prisma:generate` generated Prisma Client v6.19.3
  - `npm run build` passed (`shared`, `api`, `web`)
  - `npm run typecheck` passed (`shared`, `api`, `web`)
  - `npm run lint` passed (0 errors, 0 warnings)
  - `npm test` passed (1 file, 3/3 tests in `health.test.ts` with mocked dependency checks)
  - Fail-fast env check verified (`node apps/api/dist/server.js` exits 1 with Zod errors when `DATABASE_URL` and `REDIS_URL` are missing)

## In progress
- Verify `docker compose up --build` and live `GET /health` + web page against running PostgreSQL and Redis containers
- Initialize git repository, push to GitHub, and verify `.github/workflows/ci.yml` passes remotely

## Next
- Complete live Docker + CI checks for Phase 0
- Phase 1: Authentication (first Prisma migration: `User` and `RefreshToken`)

## Known bugs
- None reported yet. Note: `npm install` reported 8 vulnerabilities from transitive deps (not force-upgraded) and npm 11 `allowScripts` warnings for Prisma/esbuild install scripts (`prisma:generate` was run explicitly afterwards). `docker compose config` and live container runs were not verified yet because Docker Desktop is not running and sandbox blocks `~/.docker/config.json`.
