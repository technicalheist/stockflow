# StockFlow

A modern, professional **Inventory Management and Billing System** for small and medium-sized businesses — products, inventory, customers, suppliers, sales & billing, purchases, returns, GST, and reports in one application.

## Stack

- **Monorepo:** pnpm workspaces — `apps/web` (React + Vite), `apps/api` (Express + Prisma), `apps/worker` (background notifications)
- **Shared:** `packages/shared` (money/quantity math, permissions, API schemas), `packages/ui` (accessible primitives), `packages/config`
- **Database:** PostgreSQL (money as integer paise; quantities as fixed-precision micro-units; UTC timestamps)
- **Testing:** Vitest unit + integration tests, Supertest API tests

## Quick start (Docker Compose)

```bash
cp .env.example .env
docker compose up -d postgres redis   # database only
pnpm install
pnpm --filter @stockflow/api db:migrate   # apply migrations
pnpm --filter @stockflow/api db:seed      # demo data
pnpm dev                                  # api on :4000, web on :5173
```

> If Docker Hub is unreachable on your machine, install PostgreSQL locally (e.g. `brew install postgresql@16`), create a `stockflow` superuser role, and point `DATABASE_URL` at it before running the migration commands.

Or run everything in containers:

```bash
docker compose up --build
```

Seed login: `admin@stockflow.local` / `admin12345`

## Local development without Docker

Requires a PostgreSQL instance and sets `DATABASE_URL` accordingly.

## Tests

```bash
pnpm test                 # all workspaces (97 unit/integration tests)
pnpm --filter @stockflow/api test        # API domain tests (80)
pnpm --filter @stockflow/shared test     # money/quantity/permissions tests (17)
```

API tests need a PostgreSQL database (default `postgresql://stockflow:stockflow@localhost:5432/stockflow_test`);
override with `TEST_DATABASE_URL`. The schema is reset automatically before each run.

## Verifying end-to-end

1. `pnpm dev` starts API (`:4000`) and web (`:5173`).
2. Sign in with the seeded demo user (`admin@stockflow.local` / `admin12345`).
3. Create a product → complete a sale with partial payment → check the invoice,
   stock movement ledger, customer balance, audit history and reports.

Run `pnpm -r typecheck && pnpm -r lint && pnpm -r test` before shipping a change.

Tests: `pnpm -r test` runs 124+ unit/integration tests (money math, permissions, tax, inventory ledger,
sales/purchases/returns atomicity, RBAC, reports, feature flags, exports, notes, notifications).

## Platform features

- **Documentation** (`/docs`): in-app guides for every module plus FAQ.
- **Feature flags** (`Settings > Features`): enable/disable any module per business; disabled modules are hidden from the sidebar and rejected by the API with `403`.
- **Public registration toggle**: block new account registrations from Settings.
- **Role-aware data export** (`Settings > Export data`): JSON export of catalog, contacts, sales, purchases and inventory; each section is only included when the caller's role can view it (`data:export` permission required — Administrator and Manager).
- **Email notifications** (`Settings > Email notifications`): per-feature toggles (low stock, dues, overdue, sale completed, etc.) with optional per-feature recipients. Configure SMTP via environment variables:
  ```env
  SMTP_HOST=smtp.example.com
  SMTP_PORT=587
  SMTP_SECURE=false
  SMTP_USER=you@example.com
  SMTP_PASS=your-password
  SMTP_FROM=StockFlow <you@example.com>
  ```
  Emails are skipped when SMTP is not configured.
- **Personal notes** (`/notes`): private per-user quick notes with pinning.
- **Dark/light theme**: toggle in the top bar, persisted per browser.

## Key design rules

- Money is **integer paise** everywhere — no floating point.
- Inventory changes are **immutable movements** with before/after balances.
- Sales, purchases, returns, cancellations run in **serializable transactions** with idempotency keys.
- Invoice numbers are generated **atomically** from configured series.
- Client sends intent only — totals are always computed server-side.
- Every sensitive operation writes an **audit event** (actor, entity, before/after).

## Documentation

See `docs/` for the architecture, phased implementation plan, domain model, and quality gates.