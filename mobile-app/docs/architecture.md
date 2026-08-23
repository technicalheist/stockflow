# StockFlow Mobile — Architecture (Flutter)

## Stack (decided)

| Concern | Choice | Notes |
| --- | --- | --- |
| Framework | Flutter (stable), Material 3 | Android-first; iOS-ready without Android-only deps |
| Language | Dart 3, `flutter_lints` strict | |
| State | Riverpod 2 | API clients, session, theme, screen state; Bloc acceptable if preferred — fixed in Phase 0 |
| Networking | `dio` + Bearer interceptor | Access token in memory; refresh via existing endpoints (tokens returned in body); replay-safe rotation |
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

- **Single source of truth**: `apps/api` only. No new endpoints and no mobile backend; the API was extended **additively** (login/refresh now return tokens in the body; Bearer already accepted by `requireAuth`; refresh tokens carry a `jti` bound to the session secret for replay-safe rotation). The web app's cookie flow is untouched.
- **Base URL**: compile-time `--dart-define=API_BASE_URL=https://stockflow.technicalheist.com/api` with a runtime override stored in `shared_preferences` (hidden in Settings > Developer). The effective URL = runtime override if set, else dart-define, else a development fallback.
- **Auth**: `POST /api/auth/login` → `accessToken` held in memory (dio interceptor adds `Authorization: Bearer`), `refreshToken` in `flutter_secure_storage`.
- **Flow**: on 401 or near expiry, `POST /api/auth/refresh` with `{ refreshToken }` → rotate tokens → retry the failed request once. Logout: `POST /api/auth/logout` + clear storage.
- **401 handling**: one refresh-retry cycle; on failure → sign out → redirect to login.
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
- Refresh token in `flutter_secure_storage` (Keystore-backed on Android); access token in memory only; nothing is logged.
- No logging of tokens or customer PII; dio logs are stripped in release builds.
- All requests are HTTPS by default (the config validates the scheme).

## Folder layout

See `AGENTS.md` → "Repository layout". Each feature owns its screens, providers, widgets and tests under `lib/features/<feature>/`.