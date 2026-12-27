# Product Requirements

## Product
A multi-tenant uptime monitoring SaaS. Teams add website or API URLs, the system checks them on a schedule and alerts when one fails.

## Users
Small development teams and businesses.

## Features
- Accounts, organizations, invitations, teams
- Roles and permissions
- URL monitoring, incidents, email alerts
- Plans, subscriptions, limits
- Audit logs and analytics

## Plans (starting values)
| | Free | Pro |
|---|---|---|
| Monitors | 5 | 50 |
| Members | 3 | 20 |
| Fastest interval | 5 min | 1 min |

## Not building (v1)
SMS/phone alerts, mobile app, public status pages, multi-region checks, SSO, custom roles.

## Quality goals
- No organization can read or change another's data.
- Duplicate payment webhooks have no extra effect.
- A failing target URL never crashes the worker.
