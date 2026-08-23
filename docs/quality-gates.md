# StockFlow Quality Gates (current status)

## Met today

| Gate | Status | How to verify |
| --- | --- | --- |
| TypeScript typecheck passes | ✅ `pnpm -r typecheck` → 0 errors | strict mode + `noUncheckedIndexedAccess` |
| Unit + integration tests pass | ✅ `pnpm -r test` → **127 tests** (17 shared, 110 API) | Vitest; API tests run against `stockflow_test` (auto-reset) |
| API routes validated & authorized | ✅ | Zod validation + `requirePermission` + `requireFeature` on every router |
| Database changes are migrations | ✅ | `apps/api/prisma/migrations/` (init, restrict_master_data_deletes, platform_features); `prisma migrate deploy` works from scratch |
| Business operations audited | ✅ | `writeAudit` on creates/updates/deletes/complete/cancel/adjust/payment/return; `AuditEvent` rows with before/after JSON |
| Idempotency + transaction tests | ✅ | duplicate-submission tests for sales and purchases; serializable transactions |
| UI responsive, keyboard-operable, loading/error/empty states | ✅ | loading/error/empty components used across all 23 screens; billing workspace keyboard-first |
| Docker Compose starts services | 🟡 | Compose files exist and are validated; verified locally with Homebrew PostgreSQL (Docker Hub pulls were blocked in the dev environment) |
| Web build passes | ✅ `pnpm --filter @stockflow/web build` | Vite production build |

## Release gate coverage

| Requirement | Coverage |
| --- | --- |
| Billing Staff can create customer/product, complete cash/UPI/card/credit or partial-payment sale, print/download invoice | ✅ implemented + exercised by browser smoke tests |
| Sale changes stock exactly once, correct GST totals, correct customer balance | ✅ `sales/service.test.ts` (invoice number, stock -exactly-once, ledger entries, tax snapshot) |
| Purchase updates supplier balance and stock exactly once | ✅ `purchases/service.test.ts` |
| Stock adjustment & cancellation produce traceable movements + audit | ✅ `inventory/service.test.ts`, `sales/service.test.ts` (cancel) |
| Dashboard/stock indicators/invoice lists/reports reconcile with records | ✅ `reports/routes.test.ts` + dashboard verified against transaction data |
| E2E happy paths + key failures (insufficient stock, duplicate completion, invalid tax config, unauthorized op) | ✅ insufficient stock (unit + API), duplicates (idempotency), invalid payloads (400), unauthorized (401/403 RBAC tests) |

## Known gaps (documented, not blocking MVP)

- Load/security/accessibility review, backup/restore rehearsal, monitoring stack (Phase 8) — not started.
- OpenAPI generated docs — the contract is maintained manually in `docs/api-contract.md`.
- Invoice PDF generation — print flow is used instead.
- Playwright browser tests are not wired into CI; verification is manual via browser sessions.