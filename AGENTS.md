# Rules for the AI assistant

## Before any task
Read docs/PROGRESS.md, the current phase in docs/ROADMAP.md and docs/ARCHITECTURE.md.

## Always
- Work only on the current phase. Do not start later features.
- Plan first: list the files you will change and wait for approval.
- Every tenant query filters by organizationId.
- Every organization route checks membership and permission on the server.
- Validate all input with Zod.
- Schema changes go through Prisma migrations.
- Write tests with the feature, including a "wrong organization" test.
- Never commit secrets. Keep .env.example current.

## Ask first
Adding a dependency, changing the schema, or changing a documented decision.

## After a task
Run lint, type check and tests. Update docs/PROGRESS.md, and API.md / DATABASE.md if they changed.
