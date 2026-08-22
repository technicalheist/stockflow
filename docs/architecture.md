# StockFlow Architecture

## Chosen stack

StockFlow will be a TypeScript monorepo, with each dependency installed at the current stable release when implementation begins and locked using the package manager lockfile. This avoids writing a plan that becomes stale by pinning transient “latest” versions today.

- **Web:** React, Vite, TypeScript, React Router, TanStack Query, React Hook Form, Zod, Tailwind CSS, and a component library built on accessible primitives.
- **API:** Node.js LTS, Express, TypeScript, Zod request validation, Prisma ORM, and OpenAPI documentation.
- **Data:** PostgreSQL as the system of record; Redis for queues, caching, and rate-limit/session support where needed.
- **Jobs and files:** Redis-backed worker for notifications, exports, and invoice PDFs; S3-compatible object storage for logos and product images.
- **Testing:** Vitest for unit/integration tests, Supertest for API tests, Playwright for end-to-end workflows, and Testcontainers or Docker Compose PostgreSQL for database tests.
- **Runtime:** Docker Compose for local development and production-like integration; separate production images for web, API, and worker.

## Repository layout

```text
stockflow/
  apps/
    web/                 React application
    api/                 Express API
    worker/              Background jobs
  packages/
    shared/              Shared types, constants, schemas
    ui/                  Reusable UI components and design tokens
    config/              Shared lint, TypeScript, and test configuration
  infrastructure/
    docker/              Dockerfiles and startup scripts
  docs/                  Product, architecture, and delivery documents
  docker-compose.yml
```

Use a workspace-aware package manager (pnpm) with a single lockfile. The API owns database access; the React app must never connect to PostgreSQL directly.

## Deployment shape

```text
Browser -> React web container -> Express API container -> PostgreSQL
                                      |        |
                                      |        -> Object storage
                                      -> Redis -> Worker container
```

The reverse proxy/TLS layer remains deployment-environment specific and is not part of local Compose. Health endpoints will be exposed by the API and worker.

## Module boundaries

Organize the API by business domain rather than only by technical layer: `auth`, `users`, `roles`, `businesses`, `locations`, `products`, `inventory`, `customers`, `suppliers`, `sales`, `purchases`, `returns`, `payments`, `tax`, `invoices`, `reports`, `notifications`, `audit`, and `settings`.

Each domain owns its routes, validation, service/use-case layer, persistence queries, and tests. Cross-domain changes—such as completing a sale—are coordinated in an explicit application service and one database transaction.

## Tenancy and location readiness

Model the top-level business from day one, even if version one initially serves one business. Every business-owned row receives a `business_id`; stock is stored per `location_id`. Create one default location during onboarding so the initial UI stays simple while later stores and warehouses require no data migration.

## Security baseline

- Passwords hashed with Argon2id; short-lived access tokens and rotated refresh tokens in secure, HTTP-only cookies.
- Role and permission checks enforced by the API, never just by UI visibility.
- Zod validation for input, parameterized ORM queries, CORS allow-list, secure headers, rate limits, structured request logging, and secrets only through environment variables.
- Audit events for sensitive writes, including actor, timestamp, entity, before/after values, and correlation ID.

## Financial and inventory rules

- Store money as integer paise, never floating-point values.
- Store quantities as fixed-precision decimals.
- Store timestamps in UTC and present them in the business time zone.
- Use immutable inventory movement and payment ledger records; corrections create reversal/adjustment entries rather than editing history.
- Completion, cancellation, and return operations run in serializable database transactions with idempotency keys and row locking where stock is affected.
- Invoice numbers are generated atomically within the configured business/location series.
