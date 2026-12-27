# Database

Add each table only in the phase that needs it.

| Table | Key fields | Phase |
|---|---|---|
| User | id (uuid PK), email (unique, normalized lowercase), passwordHash, createdAt, updatedAt | 1 (migrated: `20261227144616_init_auth`) |
| RefreshToken | id (uuid PK), userId (FK -> User.id, cascade, indexed), tokenHash (unique SHA-256), expiresAt, revokedAt (nullable), createdAt | 1 (migrated: `20261227144616_init_auth`) |
| Organization | id, name, slug (unique) | 2 |
| Membership | userId, organizationId, role; unique(userId, organizationId) | 2 |
| Invitation | organizationId, email, role, tokenHash, expiresAt, acceptedAt | 3 |
| AuditLog | organizationId, actorId, action, targetId, before, after, createdAt | 5 |
| Monitor | organizationId, name, url, intervalSec, paused, status, failCount | 6 |
| CheckResult | organizationId, monitorId, up, statusCode, ms, checkedAt | 7 |
| Incident | organizationId, monitorId, startedAt, resolvedAt | 8 |
| Team, TeamMember | organizationId, name; teamId, userId. Monitor gets teamId | 9 |
| Subscription | organizationId (unique), plan, status, providerId, periodEnd | 10 |
| WebhookEvent | providerEventId (unique), type, payload, processedAt | 11 |
| DailyStat | organizationId, monitorId, date, checks, failures, avgMs | 12 |
| Domain | organizationId, hostname, token, verifiedAt | 13 |

## Tenancy rules
- Every tenant table has organizationId, with an index starting with it.
- Never look up a tenant record by id alone.
