# StockFlow Mobile — Implementation Plan (Flutter)

Delivery follows vertical slices: the **billing workflow** (login → search/scan → cart → payment → invoice) is the core product path and is delivered before secondary modules. Each phase ends with a runnable build and an acceptance review.

Legend: planned phases; statuses update as work lands.

## Phase 0 — Foundations and design system

**Goal:** a beautiful, consistent base before any business feature.

**Deliverables**

- Decide state (Riverpod) and navigation (go_router) foundations; CI (analyze + test) wired.
- Design tokens: color schemes (light/dark from seed `#2563EB`), spacing, radii, typography, elevation — implemented as theme extensions.
- Core widget kit: `SFButton`, `SFCard`, `SFBadge`, `SFTable/ListTile`, `SFSkeleton` (shimmer), `SFEmptyState`, `SFErrorState` (retry), `SFDrawer/BottomNav`, `SFBottomSheet`, `SFStepper` (qty +/-), `SFFormField` with validation states.
- Config plumbing: `API_BASE_URL` dart-define + runtime override screen.
- Constants parity module (`lib/core/constants/`) + parity unit tests.

**Acceptance:** app boots into a themed shell with dark/light toggle; analyze+tests green in CI; base URL override works.

## Phase 1 — Auth

**Goal:** secure, reliable session management.

**Deliverables**

- Login screen (email/password, error handling, demo hint), register screen (respects the public-registration setting), logout.
- dio Bearer interceptor: access token in memory, refresh via `POST /api/auth/refresh` (tokens returned in body; already implemented in `apps/api`), single retry, session expiry → login redirect.
- Session persistence: refresh token in `flutter_secure_storage`; restore session on cold start (`/me` → refresh → retry once).
- Network layer handles API `{ error: { code, message } }` shapes and surfaces them in forms/banners.

**Acceptance:** E2E on emulator: login → session survives app restart → logout revokes server-side.

## Phase 2 — App shell and Dashboard

**Goal:** the "wow" first screen and navigation backbone.

**Deliverables**

- Bottom navigation (Dashboard, Billing, Inventory, More) + drawer with all sections; feature-flag-driven visibility.
- Dashboard: KPI cards with animated counters, 7-day sales vs purchases bar chart, monthly performance area chart, payment-method donut, top products, stock-health donut, low-stock list, recent invoices, notifications feed, quick actions (New Sale, Add Product…).
- Pull-to-refresh; skeleton shimmer; error retry.

**Acceptance:** dashboard matches web data; charts animate smoothly; dark mode verified.

## Phase 3 — Catalog, master data and inventory

**Goal:** users can manage what they sell and how much exists.

**Deliverables**

- Products: list (search/filters/sort/pagination), add/edit form (₹→paise inputs, tax rate, HSN, min stock, opening stock on create), stock badges, activate/deactivate, bulk price, CSV import/export via system sheet.
- Master data: categories, brands, units, tax rates CRUD (as the web Master Data page).
- Inventory: stock overview with location filters, movements ledger, adjustments (in/out/damage/expiry with reason), opening stock, transfers (create/receive/cancel).

**Acceptance:** product created on device appears in web and vice versa; stock adjusts with correct movement records.

## Phase 4 — Billing workspace (CORE)

**Goal:** the fastest, most delightful part of the app — one-handed sale completion.

**Deliverables**

- Search bar with debounce + barcode scanner shortcut (`mobile_scanner`); Enter-to-add from hardware keyboard; results show price, tax, stock.
- Cart: line list with qty steppers, line discounts, remove; customer picker (walk-in default); document discount; GST estimate display (labeled estimate).
- Payment: method chips (cash/card/UPI/credit/bank transfer), amount field, quick "full amount" button, balance-due; partial payment state.
- Complete sale: idempotency key per submission, double-submit lock, success animation + haptics, invoice number surfaced, link to invoice.
- Failures surfaced clearly: insufficient stock, payment > total, network (banner + retry with same key).
- Invoice detail: line items, HSN, CGST/SGST split, payments, due; add payment; cancel with reason; PDF generation (`pdf` + `printing`) + share/save.

**Acceptance:** E2E: scan → add 2 items → partial cash payment → complete → invoice opens → PDF shares. Duplicate-tap test creates exactly one invoice.

## Phase 5 — Purchases and returns

**Goal:** inbound stock and exception handling.

**Deliverables**

- Purchases: new purchase (supplier, lines, purchase price, payments), list/detail, add payment, cancel.
- Returns: sales returns (invoice → lines → net-quantity limits → refund/credit), purchase returns; return lists.

**Acceptance:** completing a purchase increases stock and supplier balance; returns beyond eligibility are blocked with the API message.

## Phase 6 — Contacts and reports

**Goal:** customer/supplier insight and decision-ready numbers.

**Deliverables**

- Customers/Suppliers: lists with search and balance, add/edit, profiles (ledger, sales/purchases history, payments, returns), credit limit display.
- Reports: sales (summary, daily/monthly, products, customers), purchases, inventory (stock, valuation, fast/dead), business (profit, tax), dues, returns — with date/entity filters matching web.

**Acceptance:** report figures reconcile with the same API responses the web shows.

## Phase 7 — Settings, notes, docs, notifications

**Goal:** self-service administration on the phone.

**Deliverables**

- Settings: business profile, invoice defaults, locations, **feature flags** toggles, public registration toggle, **email notifications** toggles + recipients, **data export** (JSON/CSV/XLSX via dio download + share_plus).
- Users & roles (admin): user CRUD, role permissions chips.
- Notes: list + editor + pin; Docs: in-app help screens (web docs content adapted).
- Notifications: in-app feed with unread badge + mark-read; FCM push with channel per level and deep links.

**Acceptance:** a feature disabled on the phone hides its nav item and the API rejects it; an admin exports XLSX and opens it in Sheets; push arrives for low stock.

## Phase 8 — Polish, hardening and release

**Goal:** a Play Store-ready Android build.

**Deliverables**

- Performance: list virtualization (large inventories), chart culling, app size budget, startup time.
- Accessibility pass (content descriptions, contrast, 48dp targets), edge-to-edge, predictive back, Android 13+ notification permission flow.
- Offline UX finalization (banners, retry semantics).
- Full `integration_test` suite (login, billing happy path + failures, inventory adjust, settings toggle).
- Release checklist: signed build (Play App Signing), staged rollout, crash reporting hook, README ops notes.

**Acceptance:** fresh install → login → complete a sale → invoice PDF → all quality gates pass on a physical device.

## Recommended implementation sequence per slice

1. Confirm workflow + permission behaviour (parity with web).
2. Add Dart models + API client methods (+ unit tests for money/quantity).
3. Implement providers and screen widgets (loading/error/empty states).
4. Verify against the live API; dark mode check.
5. Add integration_test coverage for the happy path and key failures.
6. Polish (animations, haptics, accessibility) and document in the app Docs section.