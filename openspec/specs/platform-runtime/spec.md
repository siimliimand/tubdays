# platform-runtime Specification

## Purpose
How the app is built, configured and deployed on Cloudflare Workers: environments, bindings, EU data location and the health check. See `docs/setup.md`.
## Requirements
### Requirement: App deploys to Cloudflare Workers
The application SHALL build with vinext and deploy to Cloudflare Workers from a single command per environment, without a Node.js server.

#### Scenario: Deploy to staging
- **WHEN** a developer runs `npm run deploy:staging` with valid Cloudflare credentials
- **THEN** the app is built and deployed to the `staging` Worker and the home page responds with HTTP 200

#### Scenario: Local development
- **WHEN** a developer runs `npm run dev`
- **THEN** the app runs locally with local emulations of D1, R2, KV and email, without needing Cloudflare credentials

### Requirement: Separate environments
The system SHALL have `staging` and `production` environments, each with its own D1 database, R2 bucket and KV namespace. No environment SHALL read or write another environment's data.

#### Scenario: Staging isolation
- **WHEN** data is written through the staging deployment
- **THEN** it appears only in the staging D1 database, never in production

### Requirement: EU data location
D1 databases and R2 buckets SHALL be created with the EU jurisdiction.

#### Scenario: Database creation documented
- **WHEN** a developer follows the setup instructions to create a database
- **THEN** the documented command includes `--jurisdiction=eu`

### Requirement: Typed binding access
Server code SHALL access Cloudflare bindings only through one typed accessor, so missing bindings fail clearly.

#### Scenario: Missing binding
- **WHEN** code requests a binding that is not configured in the current environment
- **THEN** an error names the missing binding instead of failing with `undefined` later

### Requirement: Health check
The system SHALL expose `GET /api/health`. It reports the status of each binding (D1 query, R2 head, KV read, email binding present) without exposing secrets or data.

#### Scenario: All bindings healthy
- **WHEN** all bindings respond
- **THEN** the endpoint returns HTTP 200 with `{"status":"ok"}` and the status of each binding

#### Scenario: A binding fails
- **WHEN** the D1 query fails
- **THEN** the endpoint returns HTTP 503 and marks `d1` as failing

### Requirement: Estonian base document
Every page SHALL render with `<html lang="et">` by default, and all user-facing strings SHALL come from a translation dictionary (Estonian only at first).

#### Scenario: Default language
- **WHEN** any public page is requested
- **THEN** the HTML element has `lang="et"`

### Requirement: Cookieless analytics
The site SHALL use Cloudflare Web Analytics and SHALL NOT load third-party advertising or tracking scripts.

#### Scenario: Analytics snippet
- **WHEN** a production page is loaded
- **THEN** only the Cloudflare Web Analytics beacon is loaded for analytics, and no analytics cookies are set

