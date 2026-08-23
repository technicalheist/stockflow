# StockFlow Desktop — Standalone (no API required)

A fully self-contained desktop app for Windows, macOS and Linux. Everything runs
locally: the StockFlow API logic is **embedded in the app**, and all data lives in
a **SQLite database** on the user's machine. No servers, no internet, no accounts.

This is the app you ship to clients: `.exe`, `.deb`, `.dmg` — nothing else needed.

## How it works

```
┌────────────────────────────────────────────────────┐
│ Electron window (Chromium)                         │
│   React web app (apps/web build)                   │
└──────────────┬─────────────────────────────────────┘
               │ http://127.0.0.1:<port>/api/*   (same origin → cookies work)
┌──────────────▼─────────────────────────────────────┐
│ Local server (inside the app)                      │
│   • serves the bundled web UI (renderer/)          │
│   • proxies /api/* → embedded StockFlow API        │
└──────────────┬─────────────────────────────────────┘
               │ in-process Express (vendored apps/api, SQLite)
┌──────────────▼─────────────────────────────────────┐
│ SQLite database                                    │
│   %APPDATA%\StockFlow\stockflow.db  (Windows)      │
│   ~/Library/Application Support/StockFlow/ (macOS) │
└────────────────────────────────────────────────────┘
```

- **First launch**: the app creates the database (all 42 tables) and seeds the
  4 system roles. The user then registers through the built-in screen — business,
  admin account, default units and GST rates are created automatically.
- **Dev mode** (`pnpm dev:desktop`, unpackaged): a **demo business with demo data**
  is seeded automatically so you can explore the app immediately:

  ```
  email:    admin@stockflow.local
  password: admin12345
  ```

  (6 products, 2 customers, 2 suppliers, 3 invoices, 1 purchase — dashboard
  numbers are populated). Packaged installs do **not** seed demo data — clients
  start clean with the register flow. Set `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`
  / `SEED_BUSINESS_NAME` to override the demo account.
- **The API code is vendored from `apps/api`** at build time (`scripts/vendor.mjs`)
  with small standalone patches. Business rules are identical to the cloud API.

## Building

Prerequisites: Node.js 20+, pnpm, and a one-time build of the web UI.

```bash
# 1. Build the React UI (from repo root)
pnpm --filter @stockflow/web build

# 2. Build the standalone app (from this folder)
pnpm install        # installs deps, vendors API, generates Prisma SQLite client
pnpm run build      # compiles Electron main + vendored API + copies renderer

# 3. Produce installers (from this folder)
pnpm dist:win       # Windows: NSIS installer + portable .exe  (build on Windows)
pnpm dist:mac       # macOS: .dmg
pnpm dist:linux     # Linux: .AppImage + .deb
```

Output goes to `release/`.

> **Windows**: NSIS installers cannot be built on macOS (needs Wine). Build
> `dist:win` on a Windows machine, or use the GitHub Actions workflow at
> `.github/workflows/desktop-windows.yml` (builds the `.exe` on a Windows runner
> and uploads it as an artifact).

## Running in development

```bash
pnpm run build
pnpm start
```

No API server needed — the app boots its own embedded server on a random port.

## Integration test

```bash
pnpm run build
node test-standalone.cjs
```

Boots the embedded API against a throwaway database and exercises the full flow:
register → login → product → sale → stock movement → dashboard → idempotency.

## Data & backups

- Data lives in one SQLite file: `stockflow.db` in the app's data folder.
- Menu **File → Back up data…** — safe copy with a consistent checkpoint.
- Menu **File → Open data folder** — locate the database directly.
- To start fresh: close the app, delete `stockflow.db`, relaunch, re-register.

## How the vendored API is patched (for maintainers)

`scripts/vendor.mjs` copies `apps/api` → `vendor/api` and applies:

| Patch | Why |
| --- | --- |
| Strip auto-listen block from `index.ts` | embedded server binds its own port |
| `argon2` → Node `crypto.scrypt` password hashing | removes the native module (cross-platform builds stay simple) |
| Remove `SELECT ... FOR UPDATE` | SQLite serializes writes; row locks unsupported |
| Remove `mode: "insensitive"` filters | Postgres-only; SQLite `LIKE` is already case-insensitive |
| Rewrite `@prisma/client` imports → `generated/client` | client is generated locally, not from the npm package |
| `schema.prisma` → SQLite (`provider = "sqlite"`, `@db.Timestamptz` stripped) + `prisma migrate diff` → `prisma/schema.sqlite.sql` | DDL is executed directly on first run — **no Prisma CLI at runtime** |

Re-run `pnpm install` (or `node scripts/vendor.mjs`) after changing `apps/api` to
refresh the vendored copy.

## Project layout

```
desktop-standalone/
├── src/
│   ├── main.ts            # window, menus, backup, first-run init
│   ├── embedded-server.ts # boots the vendored Express API in-process (SQLite)
│   ├── db.ts              # first-run DDL + system role seeding
│   ├── backup.ts          # checkpoint + copy backup
│   └── proxy.ts           # static server + /api proxy (cookies just work)
├── scripts/
│   ├── vendor.mjs         # vendors + patches apps/api, generates SQLite schema/DDL
│   ├── generate-client.mjs
│   ├── bundle-api.mjs     # compiles vendored API (tsc → dist/vendor-api)
│   ├── build-renderer.mjs # copies apps/web/dist → renderer/
│   └── gen-icon.mjs
├── vendor/                # vendored api + shared (build artifacts)
├── generated/             # Prisma SQLite client + engines (build artifact)
├── prisma/                # SQLite schema + DDL (build artifacts)
├── renderer/              # bundled web UI (build artifact)
└── release/               # installers (build artifact)
```