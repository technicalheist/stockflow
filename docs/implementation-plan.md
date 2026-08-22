# StockFlow Phased Implementation Plan

## Delivery principles

Build vertical slices that are useful and testable, not isolated screens. The sales → invoice → payment → inventory relationship is the core product path and takes precedence over advanced modules. Each phase ends with an acceptance review and a deployable environment.

## Phase 0 — Discovery, foundations, and UX direction

**Goal:** Turn the product brief into unambiguous, testable specifications before building business features.

**Deliverables**

- Confirm business decisions: supported states, tax-inclusive/exclusive defaults, negative-stock policy, invoice numbering format, payment methods, return/refund policy, initial store model, and required invoice PDF fields.
- Produce wireframes for app shell, dashboard, product list/form, customer/supplier profiles, billing workspace, purchase workflow, invoice detail, and stock movement history.
- Define design tokens, responsive breakpoints, table/filter conventions, loading/error/empty states, and keyboard flows for billing.
- Document API conventions, error format, pagination/filter query contract, RBAC matrix, and event/audit vocabulary.

**Acceptance:** Stakeholders approve the core user flows and unresolved policy choices are recorded before schema work begins.

## Phase 1 — Monorepo, Docker, CI, and engineering baseline

**Goal:** Establish a reproducible TypeScript development environment.

**Deliverables**

- Create pnpm workspace with `apps/web`, `apps/api`, `apps/worker`, and shared packages.
- Scaffold React/Vite web app and Express API with strict TypeScript, linting, formatting, test runners, environment validation, and health endpoints.
- Add PostgreSQL, Redis, API, web, and worker services to Docker Compose with persistent local volumes and documented `.env.example`.
- Configure Prisma migrations, seed mechanism, structured logging, request IDs, OpenAPI generation, CI checks, and a basic deployment build.
- Add authentication scaffolding, error boundaries, route guards, app shell, and reusable accessible UI primitives.

**Acceptance:** A fresh clone starts with Docker Compose; a seeded user logs in; web-to-API health check, migrations, lint, typecheck, unit tests, and one browser smoke test pass.

## Phase 2 — Business setup, users, catalog, and contacts (MVP Priority 1)

**Goal:** Make the system ready to record real products and counterparties.

**Deliverables**

- Business profile, default location, basic settings, units, categories, brands, GST rates, invoice series configuration.
- User management with Administrator, Manager, Billing Staff, and Inventory Staff roles; server-enforced permission middleware.
- Products: image upload, SKU/barcode uniqueness, pricing, tax/HSN, minimum level, active status, import/export, search/filter/sort/pagination, and deactivation.
- Customers and suppliers: CRUD, status, searchable identifiers, opening balance entries, and profile summaries.
- Dashboard shell with safely derived catalog/contact counts and quick-action navigation.

**Acceptance:** An administrator can onboard a business, add users, catalog records, products, customers, and suppliers. Restricted users cannot invoke unauthorized API actions.

## Phase 3 — Inventory ledger and stock operations (MVP Priority 1)

**Goal:** Create a durable inventory source of truth before sales and purchasing.

**Deliverables**

- Location-aware inventory balances and immutable movement ledger.
- Opening stock, receiving, manual adjustment, damage, expiry, and stock return operations, each with reason and permission checks.
- Stock availability checks, low/out-of-stock status, valuation calculation, and concurrency-safe balance updates.
- Inventory overview, stock movement history, filters, reference links, CSV export, and adjustment UI.
- Low-stock notification generation and audit events for stock-changing operations.

**Acceptance:** Every stock total can be reconciled from its movement history; duplicate and concurrent stock requests cannot corrupt a balance.

## Phase 4 — Sales, billing, payments, and invoices (MVP Priority 2)

**Goal:** Deliver the primary, fast billing workflow.

**Deliverables**

- Keyboard-friendly billing workspace with product/barcode search, cart editing, customer selection, discounts, GST, and clear payment totals.
- Draft and completion workflow for sales; cash, card, UPI, credit, and partial payments; customer receivable ledger.
- Atomic invoice creation, configured numbering, printable responsive invoice view, PDF generation, and download/share entry points.
- Invoice list/detail with filters, payment status, duplication, and controlled cancellation/reversal.
- Dashboard cards for today’s sales/invoices, customer dues, recent sales, and top-selling products.

**Acceptance:** Completing a sale exactly once creates a correct invoice, tax snapshot, payment/receivable entries, inventory reduction, audit event, and visible dashboard/history records.

## Phase 5 — Purchases and supplier payments (MVP Priority 2)

**Goal:** Complete the inbound inventory and payable workflow.

**Deliverables**

- Purchase draft, supplier/product selection, quantity, purchase price, discount, GST, additional charges, receive/completion flow, and supplier payable ledger.
- Purchase invoice/history, partial and pending supplier payments, cancellation/reversal, and stock receipt links.
- Dashboard purchase/pending-supplier metrics and supplier profile histories.

**Acceptance:** Completing or cancelling a purchase updates stock, tax, supplier balance, payment information, and audit history consistently.

## Phase 6 — Returns, tax, and operational reports (MVP Priority 3)

**Goal:** Finish day-to-day exception handling and decision-ready reporting.

**Deliverables**

- Sales returns tied to invoices, refund/credit paths, inventory increases, and customer balance updates.
- Purchase returns tied to purchase documents, supplier credits, inventory decreases, and payable updates.
- Tax configuration UI and GST summary, including CGST/SGST/IGST and credit/debit note records where needed.
- Sales, purchase, inventory, customer/supplier dues, return, revenue, gross-profit, and tax reports with date/entity filters and exports.

**Acceptance:** Return quantity limits are enforced; all GST report totals reconcile to document snapshots; report filters/export data match database records.

## Phase 7 — Multi-location, notifications, audit, and advanced reporting (MVP Priority 4)

**Goal:** Add operational scale without compromising the simple core experience.

**Deliverables**

- Store/warehouse administration, location selector, location-scoped views, stock transfers, and store-wise documents/reports.
- Notification centre for low/out stock, overdue customer/supplier payments, expiry, adjustments, and cancellations.
- Audit-history explorer with actor/entity/date filters and before/after display.
- Advanced reports: movement, valuation, fast/slow/dead stock, category/customer/supplier/product performance.

**Acceptance:** Users only see authorized location data; transfers preserve total stock and produce linked outbound/inbound history; critical changes are discoverable in audit history.

## Phase 8 — Production hardening and launch

**Goal:** Make StockFlow safe, observable, and supportable in production.

**Deliverables**

- Load/security/accessibility review, backup/restore rehearsal, migration policy, retention policy, and operational runbook.
- Monitoring, error tracking, logs, alerting, job retry/dead-letter policy, and health/readiness checks.
- Performance optimization for billing, search, dashboard aggregates, reporting, and database indexes.
- Full acceptance suite, user acceptance testing with realistic Indian GST scenarios, documentation, onboarding data, and release checklist.

**Acceptance:** The quality gates pass in a production-like environment; backup restoration works; launch stakeholders approve go-live.

## Recommended implementation sequence within each vertical slice

1. Agree on workflow and permission behaviour.
2. Add schema migration and test fixtures.
3. Implement domain service and transaction tests.
4. Expose validated, authorized API endpoints and OpenAPI contract.
5. Build the React workflow and browser tests.
6. Add auditing, notifications/reporting projections where applicable.
7. Verify Docker Compose, CI, accessibility, and operational documentation.

## Phase 9 — Platform features (documentation, flags, export, email, notes, theming)

**Goal:** Add the self-service platform features requested after the core workflow went live.

**Deliverables**

- **In-app documentation** (`/docs`): topic-based help sections covering every module (billing, purchases, inventory, returns, reports, settings) plus quick-start and FAQ.
- **Feature flags** (`Settings > Features`): per-business enable/disable of modules — products, sales, purchases, returns, inventory, customers, suppliers, reports, users, roles, audit, master data, notifications, exports, email notifications. Disabled features return `403 FEATURE_DISABLED` from the API; the UI hides disabled modules from the sidebar.
- **Public registration toggle** (`Settings > General`): a global system setting that disables `POST /api/auth/register` (returns `403 REGISTRATION_DISABLED`) so an operator can prevent strangers from creating accounts.
- **Role-aware data export** (`Settings > Export`): a `data:export` permission granted to Administrator and Manager. The export endpoint builds a JSON bundle (catalog, contacts, sales, purchases, inventory) and filters each section by the caller's permissions — a billing or inventory employee cannot export sections they cannot view.
- **Email notifications** (`Settings > Email notifications`): per-feature toggles (low stock, out of stock, customer/supplier dues, overdue, sale completed, purchase received, adjustments, cancellations). SMTP settings come from environment variables (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`); email sending is best-effort and skipped when SMTP is not configured. The worker sends emails for enabled alert features.
- **Personal notes** (`/notes`): per-user quick notes with create/edit/delete and pinning, isolated by user.
- **Dark/light theme**: persisted toggle in the topbar (localStorage), class-based dark mode with a palette override layer.

**Acceptance:** A feature can be disabled and enforced server-side; registration can be blocked; an admin can export all data while a billing-staff account cannot export restricted sections; emails are dispatched (or logged as skipped) when SMTP is configured; notes are user-private; theme persists across sessions.
