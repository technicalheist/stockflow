# StockFlow Delivery Record

This is the phased plan from the original blueprint mapped to **what was actually delivered**, with pointers to the code. Statuses are current as of the last commit.

Legend: ✅ delivered · 🟡 partially delivered · ⬜ not started

## Phase 1 — Monorepo, Docker, engineering baseline ✅

- pnpm workspace with `apps/web`, `apps/api`, `apps/worker`, `packages/shared`, `packages/ui`, `packages/config` (`pnpm-workspace.yaml`).
- Express API with strict TypeScript, pino structured logging, request IDs, health endpoints (`apps/api/src/index.ts`).
- Docker Compose with PostgreSQL, Redis, API, web, worker (`docker-compose.yml`); Dockerfiles in `infrastructure/docker/`.
- Prisma schema, migrations (`apps/api/prisma/migrations/` — 3 migrations), seed (`apps/api/prisma/seed.ts`), `.env.example`.
- Auth scaffolding (Argon2id + JWT cookies), error boundaries, route guards, app shell, accessible UI primitives (`packages/ui`).

## Phase 2 — Business setup, users, catalog, contacts ✅

- Business profile, default location, settings, units, categories, brands, GST rates, invoice series (`apps/api/src/domains/business/routes.ts`, `catalog/routes.ts`).
- User management with Administrator / Manager / Billing Staff / Inventory Staff roles plus custom roles; server-enforced permission middleware (`packages/shared/src/permissions.ts`, `apps/api/src/middleware/auth.ts`).
- Products: SKU/barcode uniqueness, pricing, tax/HSN, minimum level, active status, CSV import/export, bulk price update, search/filter/sort/pagination (`catalog/routes.ts`).
- Customers and suppliers with opening balances and profile summaries (`contacts/routes.ts`).
- Dashboard shell with live KPIs and quick actions (`dashboard/routes.ts`).

## Phase 3 — Inventory ledger and stock operations ✅

- Location-aware balances + immutable movement ledger with before/after (`apps/api/src/lib/inventory.ts`).
- Opening stock, manual adjustment, damage, expiry, each with reason + permission check + audit (`inventory/service.ts`).
- Negative-stock rejection with a permission-controlled override (`allowNegativeStock` setting).
- Stock overview, movement history with filters and reference links, transfers (dispatch/receive/cancel) (`inventory/routes.ts`).
- Low/out-of-stock alerts and audit events.

## Phase 4 — Sales, billing, payments, invoices ✅

- Keyboard-friendly billing workspace with search/barcode add, cart editing, discounts, GST, partial payments (`apps/web/src/pages/sales/NewSale.tsx`).
- Atomic completion: invoice + tax snapshot + payments + customer ledger + inventory reduction + audit + notification in one serializable transaction with idempotency keys (`sales/service.ts`).
- Printable GST invoice (HSN, CGST/SGST split, due amount), add-payment flow, controlled cancellation with full reversal (`sales/service.ts`).
- Invoice list/detail with filters and payment status; dashboard cards for today's sales, dues, top products, recent invoices.

## Phase 5 — Purchases and supplier payments ✅

- Atomic purchase completion: stock in, supplier ledger, payments, audit (`purchases/service.ts`).
- Purchase history, partial/pending supplier payments, cancellation with reversal, stock receipt links.
- Dashboard purchase metrics and supplier profile histories.

## Phase 6 — Returns, tax, and reports ✅

- Sales returns tied to invoices (refund/credit, inventory in, customer balance update) with net-quantity eligibility (`returns/service.ts`).
- Purchase returns (supplier credit, inventory out, payable update).
- Centralized tax service (`lib/tax.ts`) — inclusive/exclusive modes, CGST/SGST/IGST split, snapshots on document lines.
- Reports: sales (summary/daily/monthly/products/customers/methods), purchases, inventory (stock/valuation/fast & dead), business (profit/tax), dues, returns (`reports/routes.ts`).

## Phase 7 — Multi-location, notifications, audit, advanced features 🟡

- ✅ Locations (stores/warehouses), stock transfers with linked outbound/inbound movements, location-scoped documents.
- ✅ Notification centre: bell dropdown + dashboard feed; business-wide alerts vs actor-scoped events; low/out-of-stock, dues, overdue, sale/purchase events, adjustments, cancellations.
- ✅ Audit-history explorer with actor/entity/date filters and before/after JSON (`audit/routes.ts`).
- 🟡 Advanced reports exist (movement summary, valuation, fast/slow/dead stock) but category/customer/supplier/product performance dashboards are not built.

## Phase 8 — Production hardening ⬜

Not started: load/security review, backup/restore drill, monitoring stack, UAT with GST scenarios, release checklist.

## Phase 9 — Platform features ✅ (requested after core delivery)

- In-app documentation (`apps/web/src/pages/Docs.tsx`, `/docs`).
- Feature flags per business (`FeatureFlag` table, `requireFeature` middleware, Settings > Features) — disabled modules are blocked by the API.
- Public registration toggle (`SystemSetting` key `public_registration`, checked by `auth/service.ts`).
- Role-aware data export — `data:export` permission (Administrator + Manager); JSON/CSV/XLSX, streamed with chunked reads + backpressure (`business/routes.ts`); sections filtered by the caller's view permissions.
- Email notifications: per-feature toggles (`EmailNotificationSetting`), nodemailer SMTP service (`apps/api/src/lib/email.ts`), worker sends alert emails.
- Personal notes (`Note` model, `notes/routes.ts`, `/notes`).
- Dark/light theme (`apps/web/src/lib/theme.tsx`, topbar toggle, class-based dark palette in `index.css`).

## Implementation sequence used per feature

1. Agree workflow/permission behaviour → 2. migration + fixtures → 3. domain service + transaction tests → 4. validated API endpoints → 5. React workflow + browser verification → 6. audit/notification/report hooks → 7. Compose + docs updates.