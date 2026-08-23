# StockFlow Documentation

This directory documents **how StockFlow is implemented** — the architecture that was actually built, the domain model as it exists in the database, the delivery record, and the quality gates with their current status.

Read the documents in this order:

1. [Architecture (as implemented)](architecture.md) — stack, repository layout, module boundaries, security baseline
2. [Delivery record](implementation-plan.md) — the original phased plan mapped to what was delivered, with code pointers
3. [Domain model (implemented)](domain-model.md) — the Prisma models, invariants and where they are enforced
4. [Quality gates (status)](quality-gates.md) — what passes today and how to verify it
5. [API contract](api-contract.md) — the live REST contract the web app integrates against

**Repository at a glance**

```text
stockflow/                     pnpm monorepo (TypeScript)
  apps/api/                    Express API + Prisma (the system of record)
    prisma/schema.prisma       Full domain model (38 tables, 3 migrations)
    prisma/seed.ts             Demo business, roles, products, invoices
    src/domains/*              One directory per business domain
  apps/web/                    React + Vite + TanStack Query + Tailwind
    src/pages/*                23 screens incl. billing workspace & dashboard
    src/lib/theme.tsx          Dark/light theme
  apps/worker/                 Background jobs (stock alerts, due alerts, emails)
  packages/shared/             Money/quantity math, permissions, feature keys
  packages/ui/                 Accessible UI primitives
  packages/config/             Shared lint/TS config
  infrastructure/docker/       Dockerfiles for api/web/worker
  docker-compose.yml           Postgres + Redis + api + web + worker
```

The API is the only component that talks to PostgreSQL; the web app never does.

**Running it**

```bash
cp .env.example .env
docker compose up -d postgres redis   # or a local PostgreSQL (brew install postgresql@16)
pnpm install
pnpm db:migrate     # apply migrations
pnpm db:seed        # demo data: admin@stockflow.local / admin12345
pnpm dev            # API :4000, web :5173
```

**Tests**

```bash
pnpm -r test        # 127 tests: 17 shared + 110 API integration
```

API tests need `stockflow_test` in PostgreSQL (created automatically if the role exists; override with `TEST_DATABASE_URL`).