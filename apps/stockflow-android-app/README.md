# StockFlow Android App

Native Kotlin + Jetpack Compose (Material 3) Android application for the **StockFlow Inventory Management and Billing System** (`technicalheist/stockflow`).

## Architecture & Stack

- **Language & UI**: Kotlin, Jetpack Compose, Material 3 (Light / Dark / System theme)
- **UI & Navigation**: Material 3 Jetpack Compose with `ModalNavigationDrawer` sidebar, Android 12+ Splash Screen (`core-splashscreen`), custom adaptive launcher icons, and AndroidX Navigation 3 (`NavDisplay`, typed `NavKey` routes)
- **Networking**: OkHttp + `kotlinx.serialization` targeting `apps/api` (`https://stockflow.technicalheist.com/api` by default, runtime configurable)
- **Auth & Security**: Bearer JWT (`accessToken` kept strictly in-memory, `refreshToken` stored in `EncryptedSharedPreferences`), single-flight `401` refresh & retry
- **Device Features**: CameraX + ML Kit Barcode Scanning (POS billing & catalog search), Android `PdfDocument` + `FileProvider` GST invoice PDF & JSON/CSV/XLSX export sharing

## Modules Implemented

- **Auth**: Sign in, Business Registration, configurable API endpoint URL
- **Dashboard**: KPI cards, quick actions, 7-day sales vs purchases bar chart, stock health, low-stock alerts, top products, recent invoices
- **POS Billing**: One-handed checkout, customer selector & quick-add, barcode scanner, cart steppers, line price/discount editor, Cash/Card/UPI/Credit/Bank Transfer & partial payment, idempotency keys, instant invoice PDF share
- **Invoices & Sales**: Search/status filters, detail view, add payment, sales return, cancel with reason, PDF share
- **Inventory & Products**: Stock overview by store/warehouse, adjustments (in/out/damage/expiry), immutable movement ledger, inter-store transfers, products CRUD, Master Data (Categories, Brands, Units, GST rates)
- **Purchases & Returns**: New purchase workflow, purchase detail & payments, sales returns & purchase returns
- **Contacts & Reports**: Customers & Suppliers profiles with ledgers, Profit & Loss, Sales, Purchases, GST Tax, Inventory Valuation, and Dues reports
- **Admin & Tools**: Settings (business profile, invoice settings, locations, feature flags, public registration, email alerts, JSON/CSV/XLSX export), Users & Roles, Audit History, Notifications, Quick Notes, In-App Guide

## Build & Test

```bash
export JAVA_HOME=/opt/homebrew/opt/openjdk@17
./gradlew testDebugUnitTest assembleDebug
```
