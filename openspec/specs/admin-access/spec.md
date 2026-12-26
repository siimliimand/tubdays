# admin-access Specification

## Purpose
Restricting the admin pages and their actions to the verified owner. Implemented in `src/lib/admin/auth.ts`.
## Requirements
### Requirement: Verified admin only
Every admin page, action and route SHALL verify the Cloudflare Access token and SHALL do nothing without a valid one.

#### Scenario: Action without a token
- **WHEN** a server action is called directly on staging without a valid token
- **THEN** it writes nothing and returns not found

#### Scenario: Local development
- **WHEN** `ENVIRONMENT` is `development`
- **THEN** the admin opens without a token

