# StockFlow Architecture (as implemented)

This describes the architecture **as built**, with the actual file locations.

## Stack

- **Web:** `apps/web` — React 18, Vite, TypeScript (strict), React Router v6, TanStack Query v5, React Hook Form + Zod, Tailwind CSS, Recharts (dashboard charts).
- **API:** `apps/api` — Express, TypeScript, Zod request validation, Prisma ORM, Argon2id, JWT (jose) with rotated refresh tokens in HTTP-only cookies.
- **Data:** PostgreSQL 16. Money is stored as **integer paise**; quantities as **fixed-precision micro-units** (1 unit = 10 000); timestamps UTC.
- **Jobs:** `apps/worker` — polls the database on an interval (10 min) and generates low-stock/out-of-stock/customer-due/supplier-due/overdue alerts and emails. Redis is provisioned in Compose but queues are not yet used (documented upgrade path).
- **Email:** nodemailer, SMTP configured purely via environment variables (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`). Emails are skipped when SMTP is not configured.
- **Testing:** Vitest (unit + integration), Supertest (API), a dedicated `stockflow_test` database that is reset per run.
- **Runtime:** Docker Compose (`docker-compose.yml`) for local development; separate Dockerfiles for api/web/worker in `infrastructure/docker/`.

## Repository layout (as built)

```text
stockflow/
  apps/
    web/                 React application (23 screens)
    api/                 Express API + Prisma (owns the database)
    worker/              Background notification/email jobs
  packages/
    shared/              Money/quantity math, permission model, feature keys, schemas
    ui/                  Accessible UI primitives (Button, Card, Table, Modal, ...)
    config/              Shared lint/TypeScript configuration
  infrastructure/
    docker/              Dockerfiles and startup scripts
  docs/                  Implementation documentation (this directory)
  docker-compose.yml
```

## Deployment shape

```text
Browser -> React web (Vite dev proxy / static) -> Express API -> PostgreSQL
                                                  |  -> (worker polls DB for alerts)
```

The API exposes `/health` and `/api/health`; the worker is a separate container.

## Module boundaries (as implemented)

Each domain lives in `apps/api/src/domains/<domain>/` with its own routes and service files:

| Domain | Files | Responsibility |
| --- | --- | --- |
| `auth` | `routes.ts`, `service.ts` | Register (feature-flag aware), login, refresh, logout, change password |
| `business` | `routes.ts` | Business profile, settings, locations, invoice series, **feature flags, system settings, email notification settings, data export (JSON/CSV/XLSX streaming)** |
| `users` | `routes.ts` | Users CRUD, roles + permission management |
| `catalog` | `routes.ts` | Products (CRUD, import/export CSV, bulk price, barcode lookup), categories, brands, units, tax rates |
| `contacts` | `routes.ts` | Customers and suppliers with running ledgers and profile summaries |
| `inventory` | `routes.ts`, `service.ts` | Stock overview, immutable movement ledger, adjustments, opening stock, transfers |
| `sales` | `routes.ts`, `service.ts` | Atomic billing: sale + invoice + payments + ledger + stock + audit in one transaction |
| `purchases` | `routes.ts`, `service.ts` | Atomic inbound stock, supplier ledger, payments, cancellation |
| `returns` | `routes.ts`, `service.ts` | Sales returns and purchase returns with net-quantity eligibility |
| `reports` | `routes.ts` | Sales/purchase/inventory/business reports, dues, tax summary |
| `dashboard` | `routes.ts` | KPIs, 7-day trend, monthly trend, profit/margin, payment mix, stock health |
| `audit` | `routes.ts` | Audit history explorer (before/after JSON) |
| `notifications` | `routes.ts`, `service.ts` | Bell feed with actor-scoped visibility, mark-read |
| `notes` | `routes.ts` | Personal per-user quick notes |

Cross-domain changes (completing a sale, cancelling a purchase, returns) are coordinated in the domain service inside **one serializable transaction**.

## Tenancy and locations

Every business-owned row carries `businessId`; stock is scoped by `locationId`. A default location is created during onboarding/registration. Multi-location support (stock transfers, store-wise documents) is implemented and used by the inventory module.

## Security baseline (implemented)

- Passwords hashed with Argon2id (`apps/api/src/lib/auth.ts`).
- Short-lived access token + rotated refresh token in HTTP-only cookies (`sf_access` / `sf_refresh`).
- Role/permission checks enforced in the API (`requirePermission` middleware) — the UI only hides what the API rejects.
- Feature-flag enforcement (`requireFeature` middleware) returns `403 FEATURE_DISABLED`.
- Zod validation on every request body/query; helmet, CORS allow-list, structured pino logging with request IDs.
- Audit events for sensitive writes (actor, entity, before/after, correlation id) via `apps/api/src/lib/audit.ts`.

## Financial and inventory rules (implemented)

- Money: integer paise (`packages/shared/src/money.ts`); quantities: micro-units (`packages/shared/src/quantity.ts`).
- Immutable inventory movements with `balanceBefore`/`balanceAfter`; corrections create reversal entries, never edits (`apps/api/src/lib/inventory.ts`).
- Sales/purchases/cancellations/returns run in `Serializable` transactions with idempotency keys (`idempotencyKey` unique columns) and row locking (`SELECT ... FOR UPDATE` on balances).
- Invoice numbers generated atomically via `UPDATE ... RETURNING` on `InvoiceSeries` (`apps/api/src/lib/invoiceNumber.ts`).
- Tax math centralized in `apps/api/src/lib/tax.ts` (inclusive/exclusive modes, CGST/SGST/IGST split).
- Client sends intent only — totals are always server-computed.

## Not implemented / documented upgrade path

- Redis-backed queues and dead-letter handling (worker currently polls).
- S3-compatible object storage for images (schema has `ProductImage`/`FileAsset`; no upload endpoint yet).
- OpenAPI generated docs (API contract is documented manually in `docs/api-contract.md`).
- Invoice PDF generation (browser print flow used instead; `/api/sales/:id/pdf` is not implemented).
- Phase 8 production hardening (load tests, backup drill, monitoring stack) — see `implementation-plan.md`.