# StockFlow Domain Model (as implemented)

The system of record is the Prisma schema at `apps/api/prisma/schema.prisma` (PostgreSQL, 38 tables, 3 migrations). This document describes the implemented model and the invariants enforced in code.

## Core records

| Area | Prisma models |
| --- | --- |
| Identity & tenancy | `User`, `Role`, `RolePermission`, `Session`, `Business`, `Location` |
| Catalog | `Product`, `Category`, `Brand`, `Unit`, `TaxRate`, `ProductImage` |
| Inventory | `InventoryBalance`, `InventoryMovement`, `StockAdjustment`, `StockTransfer`, `StockTransferLine` |
| CRM | `Customer`, `CustomerLedgerEntry`, `Supplier`, `SupplierLedgerEntry` |
| Sales | `Sale`, `SaleLine`, `Invoice`, `Payment`, `PaymentAllocation` |
| Purchases | `Purchase`, `PurchaseLine`, `PurchasePayment` |
| Returns | `SalesReturn`, `SalesReturnLine`, `PurchaseReturn`, `PurchaseReturnLine` |
| Operations | `Notification`, `AuditEvent`, `FileAsset`, `BusinessSettings`, `InvoiceSeries` |
| Platform | `SystemSetting`, `FeatureFlag`, `EmailNotificationSetting`, `Note` |

Key conventions:

- Money = integer paise (fields end in `Paise`), quantities = integer micro-units (`QUANTITY_SCALE = 10 000`), timestamps UTC.
- Every business-owned row has `businessId`; stock is additionally scoped by `locationId`.
- Catalog references (`categoryId`, `brandId`, `unitId`, `taxRateId`) use `onDelete: Restrict` so products can never be silently orphaned.
- Document lines (`SaleLine`, `PurchaseLine`) snapshot price, tax rate and totals so historical documents survive catalog edits.
- `Sale.idempotencyKey` / `Purchase.idempotencyKey` are unique — duplicate submissions return the existing document.

## Invariants and where they are enforced

1. **Immutable movement ledger.** `applyMovement` (`apps/api/src/lib/inventory.ts`) locks the balance row (`SELECT ... FOR UPDATE`), computes before/after, and writes one `InventoryMovement` per change. Corrections are new movements; history is never edited.
2. **Atomic sale completion.** `completeSale` (`apps/api/src/domains/sales/service.ts`) creates invoice, payments, customer ledger entries, outbound movements, audit event and notification inside one `Serializable` transaction; totals are server-computed from lines + tax service.
3. **Atomic purchase completion.** `completePurchase` (`purchases/service.ts`) — same pattern for inbound stock, supplier ledger and payments.
4. **Returns respect net eligibility.** `createSalesReturn` / `createPurchaseReturn` (`returns/service.ts`) reject quantities beyond `quantity - returnedQuantity`.
5. **Cancellations are reversals.** `cancelSale` / `cancelPurchase` restore stock, reverse ledgers/payments, mark invoices cancelled and write audit events — never a silent delete.
6. **Ledger balance continuity.** `appendCustomerLedger` / `appendSupplierLedger` (`apps/api/src/lib/ledger.ts`) compute `balanceAfter` from the previous entry; profiles read the latest balance.
7. **Payment ≤ balance.** Payments are rejected when they exceed the document total or the remaining due.
8. **No negative stock by default.** `applyMovement` throws `INSUFFICIENT_STOCK` unless `allowNegativeStock` (business setting) permits it; the action is audited.
9. **Client sends intent.** All totals are recomputed server-side; request bodies for sales/purchases carry lines and quantities only.
10. **Atomic invoice numbering.** `nextInvoiceNumber` (`apps/api/src/lib/invoiceNumber.ts`) uses a single `UPDATE ... RETURNING` on `InvoiceSeries` — concurrent billing can never duplicate a number.

## Transaction states

- **Sale/invoice:** `draft → completed → partially_returned / returned`; `completed → cancelled` (reversal flow).
- **Purchase:** `draft → completed → partially_returned / returned`; `completed → cancelled` (reversal flow).
- **Payment:** `recorded → partially_allocated → allocated`; cancellations mark payments `refunded`.
- **Stock transfer:** `draft → dispatched → received`; `cancelled` restores source stock.

## Tax calculation

`apps/api/src/lib/tax.ts` is the single source of truth:

- Exclusive mode adds tax on top of price; inclusive mode derives it via `price × rate / (100 + rate)`.
- `splitTax` produces CGST/SGST halves (odd paisa stays on CGST) or full IGST.
- Line results are snapshotted onto `SaleLine`/`PurchaseLine`; document totals never add tax twice (line totals already include it).

## Data export

Exports (`business/routes.ts`) stream every collection in chunks (default 5 000, `EXPORT_CHUNK_SIZE`), use keyset pagination for `InventoryMovement`, and honor backpressure — memory stays bounded for millions of rows. Sections are filtered by the caller's permissions.