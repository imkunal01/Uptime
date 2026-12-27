# API

Base path: /api/v1. JSON only.
Organization routes: /orgs/:orgId/...
Error shape: { "error": { "code": "...", "message": "..." } }
Status codes: 400 invalid, 401 not logged in, 403 no permission, 404 not found or not yours, 409 conflict, 429 rate limited.

## Endpoints (add details as each phase is built)
| Area | Endpoints |
|---|---|
| Health (root, outside `/api/v1`) | `GET /health` — checks PostgreSQL and Redis collectively; returns `200` `{ "status": "ok", "services": { "database": "ok", "redis": "ok" } }` or `503` with per-service statuses and `{ "error": { "code": "SERVICE_UNAVAILABLE", "message": "..." } }` |
| Auth (Phase 1) | `POST /api/v1/auth/register` (`201 { user, accessToken }`, sets `httpOnly` `refresh_token` cookie; `400`/`409`); `POST /api/v1/auth/login` (`200 { user, accessToken }`, sets cookie; `400`/`401`); `POST /api/v1/auth/refresh` (requires `X-Requested-With: uptime-web` + cookie; rotates token; `200`/`401`/`403`); `POST /api/v1/auth/logout` (requires `X-Requested-With: uptime-web`; revokes token and clears cookie; `204`/`403`); `GET /api/v1/me` (`Authorization: Bearer <token>`; `200 { user }`/`401`). All `/auth/*` POST routes reject mismatched `Origin` with `403`. |
| Orgs | POST, GET /orgs; GET, PATCH /orgs/:orgId |
| Members | GET members; POST invitations; POST /invitations/accept; PATCH, DELETE members/:userId |
| Audit | GET audit-logs |
| Monitors | CRUD monitors; POST pause, resume; GET results, incidents |
| Teams | CRUD teams; add and remove members |
| Billing | GET subscription; POST checkout, cancel; POST /webhooks/razorpay |
| Analytics | GET analytics |
| Domains | POST, GET domains; POST verify |
