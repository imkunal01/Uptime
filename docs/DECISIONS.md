# Decisions

| Decision | Alternative | Why |
|---|---|---|
| Modular monolith | Microservices | Simpler to build, test and deploy |
| Express | NestJS | Simple and lightweight |
| PostgreSQL + Prisma | MongoDB | Relations and transactions |
| Shared database with organizationId | Database per tenant | Lower cost and effort |
| Fixed roles mapped in code | Role tables | No custom roles in v1 |
| Razorpay | Stripe | Practical from India |
