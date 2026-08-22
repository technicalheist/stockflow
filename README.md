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
pnpm --filter @stockflow/api exec prisma migrate dev   # create schema
pnpm --filter @stockflow/api db:seed                    # demo data
pnpm dev                                                # api on :4000, web on :5173
```

Or run everything in containers:

```bash
docker compose up --build
```

Seed login: `admin@stockflow.local` / `admin12345`

## Local development without Docker

Requires a PostgreSQL instance and sets `DATABASE_URL` accordingly.

## Tests

```bash
pnpm test                 # all workspaces
pnpm --filter @stockflow/api test        # API domain tests
pnpm --filter @stockflow/shared test     # money/quantity tests
```

## Key design rules

- Money is **integer paise** everywhere — no floating point.
- Inventory changes are **immutable movements** with before/after balances.
- Sales, purchases, returns, cancellations run in **serializable transactions** with idempotency keys.
- Invoice numbers are generated **atomically** from configured series.
- Client sends intent only — totals are always computed server-side.
- Every sensitive operation writes an **audit event** (actor, entity, before/after).

## Documentation

See `docs/` for the architecture, phased implementation plan, domain model, and quality gates.