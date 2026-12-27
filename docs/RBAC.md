# Roles and permissions

Four fixed roles. The role-to-permission map lives in packages/shared.

| Permission | Owner | Admin | Member | Viewer |
|---|---|---|---|---|
| org:read, monitor:read, analytics:read | yes | yes | yes | yes |
| monitor:create, monitor:update | yes | yes | yes | no |
| monitor:delete | yes | yes | no | no |
| member:invite, member:remove, member:role | yes | yes | no | no |
| team:manage, domain:manage | yes | yes | no | no |
| audit:read | yes | yes | no | no |
| org:update | yes | yes | no | no |
| billing:manage | yes | no | no | no |

## Extra rules
- An organization always has at least one Owner.
- Only an Owner can grant or remove the Owner role.
