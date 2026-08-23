# StockFlow Mobile — Architecture (Flutter)

## Stack (decided)

| Concern | Choice | Notes |
| --- | --- | --- |
| Framework | Flutter (stable), Material 3 | Android-first; iOS-ready without Android-only deps |
| Language | Dart 3, `flutter_lints` strict | |
| State | Riverpod 2 | API clients, session, theme, screen state; Bloc acceptable if preferred — fixed in Phase 0 |
| Networking | `dio` + auth interceptor | Bearer token attach, auto-refresh + single retry, base URL from config |
| JSON/models | `freezed` + `json_serializable` | DTOs mirror the API contract |
| Navigation | `go_router` | Declarative, deep links (invoice, product, note ids) |
| Theming | `ColorScheme.fromSeed` + custom tokens | Light/dark/system, persisted in `shared_preferences` |
| Charts | `fl_chart` | Dashboard bar/line/donut |
| Barcode | `mobile_scanner` | Billing workspace scan-to-add |
| Secure storage | `flutter_secure_storage` | Refresh token only |
| Push | `firebase_messaging` (FCM) | Channel per alert level; deep link into the screen |
| PDF | `pdf` + `printing` | Invoice rendering from JSON, share/save via system sheet |
| Export | `dio` download + `share_plus` | Auth header required; never bare URLs |
| Tests | `flutter_test`, `integration_test` | Unit/widget + Android E2E (Maestro is not used; integration_test runs on the emulator) |

## API client and auth

- **Base URL**: compile-time `--dart-define=API_BASE_URL=https://stockflow.technicalheist.com/api` with a runtime override stored in `shared_preferences` (hidden in Settings > Developer). The effective URL = runtime override if set, else dart-define, else a development fallback.
- **Bearer mode**: the API `requireAuth` middleware will accept `Authorization: Bearer <accessToken>` alongside the existing cookie path (`apps/api/src/middleware/auth.ts`). This is additive; the web app is unaffected.
- **Flow**: login via `POST /api/auth/login` → access token kept **in memory** (dio interceptor), refresh token in `flutter_secure_storage`. Before expiry (or on a 401), call `POST /api/auth/refresh` and retry the failed request once. Logout calls the API and wipes storage.
- **401 handling**: single retry after refresh; on failure → sign out → redirect to login.
- **Offline**: no full offline mode in MVP. Requests fail fast with a banner; the billing cart remains editable locally so the user can retry the sale once connectivity returns (idempotency key prevents duplicates).

## Navigation

```text
Bottom tabs:  Dashboard | Billing | Inventory | More
More (drawer): Purchases, Returns, Customers, Suppliers, Reports,
               Notes, Docs, Notifications, Users (admin), Settings, Audit
Pushed routes: invoice detail, product form, customer/supplier profile,
               purchase detail, adjustments, transfers, export
```

- `go_router` with typed routes; deep links: `/invoice/:saleId`, `/product/:id`, `/note/:id`.
- Feature flags (`/business/features`) drive which destinations are visible.

## Theming

- `ThemeData` built from `ColorScheme.fromSeed(seedColor: Color(0xFF2563EB))` with StockFlow tokens (surface, borders, success/warning/danger) mirroring the web palette.
- Mode: `system` default, manual light/dark override; persisted.
- Every screen is verified in both modes (quality gate).

## State model (Riverpod)

- `apiClientProvider` — dio with auth interceptor.
- `authControllerProvider` — session, user, permissions; login/logout/refresh.
- `settingsControllerProvider` — business, feature flags, email settings cache (invalidated by Settings screens).
- Feature providers per module: `dashboardProvider`, `stockProvider`, `invoiceListProvider`, `noteListProvider`, etc. — each a `FutureProvider`/`Notifier` with refresh + retry.
- Billing cart is a local `Notifier` scoped to the billing screen (lines, quantities, payments) and cleared on success.

## Constants parity (important)

`packages/shared` is TypeScript and cannot be imported into Dart. Port into `lib/core/constants/` with **parity unit tests**:

- Money: `PAISE_PER_RUPEE = 100`; Quantity: `QUANTITY_SCALE = 10000`
- Payment methods, document statuses, movement types, notification types/levels
- Feature flag keys, email feature keys, permission keys (for role-gated UI)
- GST split rules are display-only; tax math stays on the server

## Security

- No secrets in the repo; base URL via dart-define/env.
- Refresh token in `flutter_secure_storage` (Keystore-backed on Android); access token in memory only.
- No logging of tokens or customer PII; dio logs are stripped in release builds.
- All requests are HTTPS by default (the config validates the scheme).

## Folder layout

See `AGENTS.md` → "Repository layout". Each feature owns its screens, providers, widgets and tests under `lib/features/<feature>/`.