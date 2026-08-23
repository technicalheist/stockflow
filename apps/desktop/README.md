# StockFlow Desktop (Electron — API-connected)

Windows desktop app for StockFlow. It wraps the existing web UI (`apps/web`) in an
Electron shell and connects to the **existing API** (`apps/api`).

> Looking for the app that works with **no API at all** (all data stored locally)?
> That's the standalone build: `apps/desktop-standalone/`.

## How it works

```
┌─────────────────────────────────────────────┐
│ Electron window (Chromium)                  │
│   React web app (apps/web build)            │
└──────────────┬──────────────────────────────┘
               │ http://127.0.0.1:<port>/api/*   (same origin → cookies just work)
┌──────────────▼──────────────────────────────┐
│ Local server (in Electron main process)     │
│   • serves the bundled web app (renderer/)  │
│   • proxies /api/* → your StockFlow API     │
└──────────────┬──────────────────────────────┘
               │ HTTPS + cookies
┌──────────────▼──────────────────────────────┐
│ StockFlow API (apps/api deployment)         │
└─────────────────────────────────────────────┘
```

Because the app talks to the API through its own local server, cookies, CORS and
`Secure` cookies all behave exactly like a normal web app — no tokens to manage.

## Prerequisites

- Node.js 20+ and pnpm 11 (see repo root)

## Run in development (hot reload)

Terminal 1 — local API (needs PostgreSQL; see root `docker-compose.yml`):

```bash
docker compose up -d          # PostgreSQL
pnpm db:migrate && pnpm db:seed
pnpm dev:api
```

Terminal 2 — web dev server (Vite, proxies /api to localhost:4000):

```bash
pnpm dev:web
```

Terminal 3 — desktop app:

```bash
pnpm --filter @stockflow/desktop dev
```

The Electron window loads `http://localhost:5173` and works against the **local**
API. Edit React code → Vite hot-reloads inside the Electron window.

## Production build & package

```bash
pnpm --filter @stockflow/web build          # builds the React UI
pnpm --filter @stockflow/desktop build      # compiles Electron main + bundles renderer
```

Then produce an installer for your platform:

| Command | Output |
| --- | --- |
| `pnpm --filter @stockflow/desktop dist:win` | `apps/desktop/release/StockFlow Setup x.y.z.exe` (NSIS installer) + portable `.exe` |
| `pnpm --filter @stockflow/desktop dist:mac` | `apps/desktop/release/StockFlow-x.y.z-arm64.dmg` |
| `pnpm --filter @stockflow/desktop dist:linux` | `apps/desktop/release/*.AppImage` + `*.deb` |

> **Windows note:** building the NSIS installer requires Wine on macOS/Linux.
> Either run `dist:win` on a Windows machine, or use the included GitHub Actions
> workflow (`.github/workflows/desktop-windows.yml`).

## Pointing the app at your API

In the packaged app: menu **File → Connection settings…** → enter the API base URL
(default `http://127.0.0.1:4000/api` for a local API) → Save & reload.

The setting is stored in the app's user-data folder:

- Windows: `%APPDATA%\StockFlow\config.json`
- macOS: `~/Library/Application Support/StockFlow/config.json`

In dev mode the app uses the Vite dev server (which proxies `/api` to
`localhost:4000`). Set `STOCKFLOW_LOCAL_SERVER=1` to force the packaged-style
local server + proxy instead.

## Project layout

```
apps/desktop/
├── src/
│   ├── main.ts        # Electron main process: window, menu, settings window
│   ├── proxy.ts       # local static server + /api proxy to the remote API
│   └── preload.ts     # safe bridge for the Connection settings window
├── scripts/
│   ├── build-renderer.mjs  # copies apps/web/dist → renderer/
│   └── gen-icon.mjs        # generates resources/icon.png
├── renderer/          # bundled web app (build output, gitignored)
├── resources/         # build resources (app icon)
├── electron-builder.yml
└── release/           # installers (gitignored)
```

## Troubleshooting

- **Blank window in dev** — Vite dev server not running; start `pnpm dev:web`.
- **Login fails against production API** — open File → Connection settings and
  verify the API base URL.
- **Packaged app shows an old UI** — the renderer is bundled at build time; run
  `pnpm --filter @stockflow/web build` again before `dist:*`.