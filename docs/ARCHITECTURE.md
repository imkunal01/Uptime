# Architecture

Monorepo, modular monolith. One backend codebase, two processes: API and worker.

## Stack
TypeScript. React, Vite, TanStack Query, Tailwind. Node, Express 5, Zod.
PostgreSQL, Prisma. Redis, BullMQ. Razorpay (test mode).
Vitest, Supertest, Playwright. Docker Compose, GitHub Actions, AWS. Mailpit for local email.

## Folders
    apps/web/                 React app
    apps/api/prisma/          schema and migrations
    apps/api/src/server.ts    API entry
    apps/api/src/worker.ts    worker entry
    apps/api/src/middleware/  auth, permission, errors
    apps/api/src/modules/<name>/  routes, controller, service, schema, tests
    packages/shared/          types, validation, permission names

## Request flow
route -> auth -> permission -> validate -> controller -> service -> Prisma

## Rules
- Controllers handle HTTP. Services hold business logic.
- A module uses another module through its service, not its tables.
- Slow work (email, checks, webhooks, rollups) goes to the worker.

## Security
- Password hashing with argon2.
- Short-lived access token; rotating refresh token in an httpOnly cookie, stored hashed.
- Protect cookie endpoints against CSRF.
- Monitor checks block private and internal addresses, including at connection time (SSRF).
