# StockFlow Mobile (Android)

## Project Overview

StockFlow Mobile is the **Android-first** companion application for the StockFlow inventory management and billing system. It mirrors the full feature set of the web application with a **professional, stunning, smooth and user-friendly** native experience.

**Platform scope**

- Android is the primary and only supported platform for this release.
- iOS is planned for the long future. Keep the architecture iOS-ready (no Android-only hard dependencies without an abstraction) but do not spend time on iOS specifics.

**Primary users**

- Business owners and store managers (oversight: dashboard, reports, dues)
- Billing operators (fast sales, invoices, returns — the core daily workflow)
- Inventory staff (products, stock adjustments, transfers, movements)
- Sales staff (browse catalog, customer balances)

The app must feel like a polished commercial SaaS product — a billing operator should complete a sale in a few taps while the phone is in one hand.

## API (single source of truth)

**`apps/api` is the only API. We will not develop any new API — no new endpoints, no separate mobile backend.** The mobile app consumes the existing `apps/api` routes as-is (see the contract below), and all business rules are enforced there.

- Base URL: `https://stockflow.technicalheist.com/api`
- **Must be configurable** (build-time via `--dart-define=API_BASE_URL`, overridable at runtime in a hidden settings screen). The production instance may move to a different domain later.
- The API contract is defined in `../../../docs/api-contract.md` and is shared with the web app. The mobile app MUST NOT re-implement business rules — totals, tax, stock and ledger math are always server-computed. The app sends intent (customer, lines, quantities, payment) and renders server results.
- Endpoint list: auth (register/login/refresh/logout/me), business + settings + locations + features + email-notifications + export, users/roles, catalog (products, categories, brands, units, tax-rates, import/export, bulk price), contacts (customers, suppliers + profiles), inventory (stock, movements, adjustments, opening stock, transfers), sales (complete, drafts, list, detail, cancel, payments), purchases (complete, list, detail, cancel, payments), returns (sales/purchase, create + lists), reports (all endpoints), dashboard, audit, notifications, notes.

### Authentication strategy (mobile — existing API only, additively extended)

**We build no new API and no mobile backend.** The mobile app consumes only the existing `apps/api`. To make native auth clean, `apps/api` was **extended additively** without affecting the web app:

- `POST /api/auth/login` and `POST /api/auth/refresh` now **also return `accessToken` and `refreshToken` in the response body** (the web app ignores them and keeps using the httpOnly cookies).
- The API already accepts `Authorization: Bearer <accessToken>` on every authenticated route; refresh tokens are rotated server-side with replay protection (JWT `jti` bound to the session secret).

Mobile flow:

1. `POST /api/auth/login` → keep `accessToken` **in memory**, store `refreshToken` in `flutter_secure_storage`.
2. Every request sends `Authorization: Bearer <accessToken>`.
3. On 401 (or before expiry), `POST /api/auth/refresh` with `{ refreshToken }` → store the new tokens, retry the failed request once.
4. Logout: `POST /api/auth/logout` (requires a valid access token) then clear storage.

No new endpoints; the web app's cookie flow is unchanged.

## Feature parity with web (all current web features)

| Area | Required features |
| --- | --- |
| Dashboard | KPI cards (today sales/purchases, gross profit, customer dues), 7-day sales vs purchases chart, monthly performance chart, payment-method breakdown, top products, stock health, low-stock alerts, notifications feed, recent invoices, quick actions |
| Sales & billing | Fast billing workspace (search/scan → cart → qty → discount → GST → payment → complete), partial payments, credit sales, invoice list + detail, add payment, cancel with reason, invoice view + PDF share |
| Invoices | List with search/status filters, detail with line items (HSN, GST split), paid/due states, cancellation |
| Returns | Sales returns tied to invoices (net-quantity limits), purchase returns tied to purchases, return lists |
| Purchases | New purchase (supplier, lines, prices, payments), purchase list/detail, cancel, add payment |
| Inventory | Stock overview with status badges, stock movements ledger, adjustments (in/out, damage, expiry), opening stock, transfers (dispatch/receive/cancel) |
| Products | List with search/filters/sort, add/edit, stock status indicators, deactivate/activate, bulk price, CSV import/export |
| Master data | Categories, brands, units, tax rates CRUD |
| Customers / Suppliers | Lists, profiles (balance, ledger, history), add/edit, search |
| Reports | Sales summary/daily/monthly/products/customers, purchases, inventory, business (profit/tax), dues, returns |
| Users & roles | User CRUD, role management with permission chips (admin only) |
| Settings | Business profile, invoice config, locations, **feature flags**, public registration toggle, **email notifications**, **data export** (JSON/CSV/XLSX download) |
| Notes | Personal quick notes with pin |
| Docs | In-app help (the web docs content, adapted to screens) |
| Notifications | Bell with unread badge, feed, mark read, **push notifications (FCM)** for alerts |
| Theme | Light/dark (system + manual toggle), persisted |

## Design direction

- **Material 3** foundation customized into a distinct StockFlow identity — bold primary (blue `#2563eb` family), smooth elevation, generous spacing, rounded 16–24dp cards.
- **"Wow" polish**: animated number counters on KPIs, springy tab transitions, skeleton loading with shimmer, empty states with illustrations, haptic feedback on key actions (billing complete), pull-to-refresh everywhere, bottom-sheet modals for quick entry (new sale, add payment).
- **Billing workspace** must be thumb-reachable: large product search bar with scanner shortcut, big +/- quantity steppers, sticky total bar, prominent "Complete sale" button, hardware-keyboard Enter-to-add for scanner/keyboard input.
- **Navigation**: bottom navigation (Dashboard, Billing, Inventory, More) + drawer/overflow for secondary sections (Purchases, Returns, Reports, Customers, Suppliers, Settings, Notes, Docs, Users). Detail screens push on top.
- Dark mode identical to the web palette; both themes tested for contrast.
- Responsive to small screens and landscape; target min Android 8 (API 26).

## Technical stack (decided — Flutter)

- **Flutter** (current stable), Dart with strict lints, **Material 3**.
- **State management**: Riverpod 2 (providers for API clients, auth session, theme, per-screen state). Bloc is an acceptable alternative if the team prefers it — decide in Phase 0 and stay consistent.
- **Networking**: `dio` + `dio_cookie_manager` with a persisted cookie jar (existing cookie auth, no tokens), base URL from config.
- **Models/JSON**: `freezed` + `json_serializable`; manual mappers for API DTOs.
- **Navigation**: `go_router` (declarative routes, deep links to invoice/sale ids).
- **Theming**: `ColorScheme.fromSeed` + custom tokens; dark/light/system modes persisted in `shared_preferences`.
- **Charts**: `fl_chart` (dashboard bar/line/donut charts).
- **Barcode scanning**: `mobile_scanner` (maintained, Android-first) on the billing screen.
- **Secure storage**: persisted cookie jar (app-private files) for session cookies; `shared_preferences` for theme and non-secret prefs.
- **Push notifications**: `firebase_messaging` (FCM) with one notification channel per alert level; deep links to the relevant screen.
- **Invoice PDF**: `pdf` + `printing` (render from invoice JSON, share/save via the system sheet).
- **Export download**: `dio` download with auth header → save into app documents → `share_plus` to open in Excel/Sheets.
- **Money/quantity constants**: the monorepo `packages/shared` is TypeScript and cannot be imported from Dart. Port the **constants** (paise scale, quantity scale, payment methods, feature keys, permission keys, notification types) into a Dart module with parity unit tests.
- **Testing**: `flutter_test` (unit/widget tests for money formatting, cart math, auth flow, theme), `integration_test` (Android E2E: login → sale → invoice), `flutter_lints` in CI.

## Repository layout

```text
mobile-app/
  AGENTS.md               (this file)
  docs/
    README.md             Doc index + status
    architecture.md       Stack decisions, auth, navigation, theming
    implementation-plan.md Phased delivery plan
  lib/
    main.dart
    app.dart              App root: theme + router + Riverpod providers
    core/
      api/                dio client, auth interceptor, endpoints
      auth/               session controller (login/refresh/logout)
      config/             API base URL (dart-define + runtime override)
      theme/              Tokens, light/dark schemes
      storage/            secure storage + preferences wrappers
      constants/          Ported money/quantity/feature constants (+ tests)
    features/
      auth/               Login, register, onboarding
      dashboard/
      billing/            Billing workspace, invoice detail, scanner
      invoices/
      purchases/
      returns/
      inventory/          Stock, movements, adjustments, transfers
      products/
      master_data/        Categories, brands, units, tax rates
      contacts/           Customers, suppliers
      reports/
      settings/           Business, invoice, features, email, export
      notes/
      notifications/
    shared/
      widgets/            Design system widgets (cards, badges, steppers)
      utils/              Formatting (₹, quantities), validation
  test/                   Unit/widget tests (mirrors lib/)
  integration_test/       Android E2E flows
  android/                Android host app
```

## Business rules (must never change)

1. Totals, tax (GST inclusive/exclusive), stock and ledger math are **server-authoritative**. The app only displays and transmits intent.
2. Money: integer paise. Quantities: micro-units in API responses (display divides by 10 000); request bodies use decimal units.
3. Idempotency: sale/purchase completion supports `idempotencyKey` — the billing screen must generate one per submission and disable double-submit.
4. Feature flags: disabled features are blocked by the API; the app should hide them from navigation using `/business/features`.
5. Export/email settings/notes are user-scoped the same way as web.
6. Errors: display the API `{ error: { code, message } }` shape; offline → banner, never silently drop a sale.
7. Client never recomputes totals for submission — the cart preview may calculate a **display-only** estimate (labeled as estimate) but the server response is what is stored and shown.

## Quality gates (every phase)

- `flutter analyze` clean; `flutter test` passes (unit/widget).
- New screens handle loading (skeleton/shimmer), error (retry), and empty states.
- Money rendered in ₹ with 2 decimals; quantities with unit names.
- Touch targets ≥ 48dp; billing workspace usable one-handed.
- Billing happy path + failures (insufficient stock, duplicate tap) covered by `integration_test`.
- Dark/light mode verified on every new screen.
- No secrets in code; API URL from config.

## Reference documents

- API contract: `../docs/api-contract.md`
- Implementation docs (web): `../docs/implementation-plan.md`, `../docs/architecture.md`
- Mobile plans: `docs/README.md`, `docs/architecture.md`, `docs/implementation-plan.md`