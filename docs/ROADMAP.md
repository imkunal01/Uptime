# Roadmap

One feature per phase. Each phase includes database, API, UI and tests.
Do not start the next phase until every check passes and all earlier tests still pass.

## Phase 0: Setup
Build: monorepo, Express /health, React page that calls it, Postgres, Redis, Prisma, CI.
Test: one command starts everything; the page shows "API OK"; CI is green.

## Phase 1: Authentication
Build: register, login, refresh, logout, protected page.
Test: wrong password fails; logged-out user gets 401; logout revokes the refresh token.

## Phase 2: Organizations
Build: create, list, switch; creator becomes Owner; membership middleware.
Test: user A cannot open user B's organization.

## Phase 3: Invitations and members
Build: invite by email, accept, list, remove. Only an Owner can do this for now.
Test: invite works once; expired or wrong-email invite fails.

## Phase 4: RBAC
Build: permission middleware, change roles, hide disallowed buttons.
Test: each role against each route in RBAC.md; last Owner cannot be removed.

## Phase 5: Audit logs
Build: log member and organization changes in the same transaction; log page.
Test: each action creates one entry; a failed action creates none.

## Phase 6: Monitor management (no checking yet)
Build: create, edit, pause, delete, list; audit these actions.
Test: CRUD works; bad URLs rejected; other organizations get 404; Viewer cannot create.

## Phase 7: Check engine
Build: worker, BullMQ schedules, SSRF protection, results and current status.
Test: good URL shows UP, bad URL DOWN; private IPs and redirects to them are blocked; pause and delete stop jobs.

## Phase 8: Incidents and alerts
Build: open after 3 failures, resolve on recovery, email on both.
Test: stopping a test server sends exactly one alert; restarting sends one recovery.

## Phase 9: Teams
Build: create teams, add members, assign a monitor; alerts go to that team (else Owners and Admins).
Test: correct people receive the email; other organizations' users cannot be added.

## Phase 10: Plans and limits (no payments yet)
Build: Free and Pro limits; switch plan with a dev-only script.
Test: 6th monitor on Free is rejected, also with two requests at once; member and interval limits hold.

## Phase 11: Billing
Build: Razorpay checkout, cancel, webhooks, reconciliation job. Define what happens to extra monitors on downgrade (suggested: pause them).
Test: payment upgrades; bad signature rejected; duplicate and out-of-order events are safe.

## Phase 12: Analytics
Build: daily rollups, uptime %, response time chart, raw data retention.
Test: seeded results give the expected numbers; running the rollup twice changes nothing.

## Phase 13: Hardening
Build: domain verification (DNS TXT) required for monitors, rate limits, security headers, structured logs.
Test: unverified domain is not checked; too many logins get 429.

## Phase 14: Deployment
Build: production images, AWS deploy, HTTPS, migrations in pipeline, backups, monitoring.
Test: full Playwright flow passes on the live URL; a backup restores.
Until this phase is done, run checks only against your own test URLs.
