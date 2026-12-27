# API

Base path: /api/v1. JSON only.
Organization routes: /orgs/:orgId/...
Error shape: { "error": { "code": "...", "message": "..." } }
Status codes: 400 invalid, 401 not logged in, 403 no permission, 404 not found or not yours, 409 conflict, 429 rate limited.

## Endpoints (add details as each phase is built)
| Area | Endpoints |
|---|---|
| Health (root, outside `/api/v1`) | `GET /health` — checks PostgreSQL and Redis collectively; returns `200` `{ "status": "ok", "services": { "database": "ok", "redis": "ok" } }` or `503` with per-service statuses and `{ "error": { "code": "SERVICE_UNAVAILABLE", "message": "..." } }` |
| Auth | POST /auth/register, /auth/login, /auth/refresh, /auth/logout; GET /me |
| Orgs | POST, GET /orgs; GET, PATCH /orgs/:orgId |
| Members | GET members; POST invitations; POST /invitations/accept; PATCH, DELETE members/:userId |
| Audit | GET audit-logs |
| Monitors | CRUD monitors; POST pause, resume; GET results, incidents |
| Teams | CRUD teams; add and remove members |
| Billing | GET subscription; POST checkout, cancel; POST /webhooks/razorpay |
| Analytics | GET analytics |
| Domains | POST, GET domains; POST verify |
