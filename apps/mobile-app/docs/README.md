# StockFlow Mobile — Documentation

Planning and implementation documents for the Android mobile application.

Read in this order:

1. [Architecture](architecture.md) — stack decisions, auth strategy, navigation, theming, security
2. [Implementation plan](implementation-plan.md) — phased delivery with deliverables and acceptance criteria
3. The requirements and feature parity matrix live in the root [`AGENTS.md`](../../../AGENTS.md)

**Status:** planning phase. No application code exists yet; the API it consumes is fully implemented (see the root `docs/`).

**Key constraints**

- Android only (iOS in the long future, architecture kept portable).
- Built with **Flutter** (Material 3) — the web app remains React, the two share only the REST API and business rules.
- API base URL: `https://stockflow.technicalheist.com/api` — configurable via `--dart-define`, replaced later with the production domain.
- Full feature parity with the web app (billing workspace is the priority path).
- Business rules live server-side; the app sends intent and renders results. Constants (paise/quantity scales, keys) are ported to Dart with parity tests since `packages/shared` is TypeScript.