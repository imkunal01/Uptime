# Progress

Current phase: 1 (implemented and API/DB verified; browser flow & CI pending)

## Done
- Documentation
- Phase 0 monorepo setup (`npm` workspaces): `apps/api`, `apps/web`, `packages/shared`
- Phase 0 live verification against running PostgreSQL and Redis:
  - `GET /health` returned HTTP `200 {"status":"ok","services":{"database":"ok","redis":"ok"}}`
- Phase 1 Authentication:
  - Prisma migration `20261227144616_init_auth` applied (`User`, `RefreshToken`)
  - Shared Zod auth schemas and DTO types in `packages/shared/src/auth.ts`
  - API auth middleware (`validateBody`, `createOriginCheck`, `requireCsrfHeader`, `createRequireAuth`, `AppError`, `errorHandler`)
  - `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout`, `GET /api/v1/me`
  - `argon2` password hashing, `HS256` short-lived access JWT (`jose`, memory-only on web), rotating `httpOnly` `refresh_token` cookie stored SHA-256 hashed with replay/reuse revocation inside `prisma.$transaction`
  - React login/register form, single-flight silent refresh (`AuthProvider`), protected page calling `GET /api/v1/me`, and Vite proxy forwarding `/api` and `/health`
  - Updated `.env.example`, `docker-compose.yml`, `.github/workflows/ci.yml`, `README.md`, `docs/API.md`, and `docs/DATABASE.md`
- Checks verified locally (Node `v26.15.0`, `npm` `11.21.3`):
  - `prisma migrate dev` applied `20261227144616_init_auth` and generated Prisma Client v6.19.3
  - `argon2` hash/verify smoke test passed
  - `npm run build` passed (`shared`, `api`, `web`)
  - `npm run typecheck` passed (`shared`, `api`, `web`)
  - `npm run lint` passed (0 errors, 0 warnings)
  - `npm test` passed (`2` files, `10/10` tests: 3 in `health.test.ts`, 7 in `auth.test.ts` running against live PostgreSQL)

## In progress
- Verify Phase 1 manually in the browser (register, reload stays signed in, logout returns to login, wrong password shows error)
- Verify `docker compose up --build` and GitHub Actions CI remotely

## Next
- Complete browser + CI checks for Phase 1
- Phase 2: Organizations (`Organization`, `Membership`, switch org, membership middleware, wrong-organization tests)

## Known bugs
- None reported yet. Note: `vite build` reports a chunk-size advisory (`501.30 kB` JS bundle due to Zod in `apps/web`); `npm install` still shows 8 transitive audit vulnerabilities (not force-upgraded) and npm 11 `allowScripts` warnings.
