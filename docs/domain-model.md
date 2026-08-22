# StockFlow Domain Model and Invariants

## Core records

| Area | Primary records |
| --- | --- |
| Identity | User, Role, Permission, Session, Business, Location |
| Catalog | Product, Category, Brand, Unit, TaxRate, ProductPrice, ProductImage |
| Inventory | InventoryBalance, InventoryMovement, StockAdjustment, StockTransfer |
| CRM | Customer, Supplier, CustomerLedgerEntry, SupplierLedgerEntry |
| Sales | Sale, SaleLine, Invoice, Payment, PaymentAllocation, SalesReturn, SalesReturnLine |
| Purchases | Purchase, PurchaseLine, PurchasePayment, PurchaseReturn, PurchaseReturnLine |
| Operations | Notification, AuditEvent, FileAsset, BusinessSettings, InvoiceSeries |

## Required invariants

1. An inventory movement is immutable, belongs to one product and location, and records quantity delta, balance before/after, source document, actor, and timestamp.
2. A completed sale creates its invoice, payment/receivable ledger entries, tax snapshot, and outbound inventory movements in one transaction.
3. A completed purchase creates payable/payment ledger entries, tax snapshot, and inbound inventory movements in one transaction.
4. Returns reference original completed documents; their quantity may not exceed the net quantity still eligible to return.
5. Cancellations create reversal records. They never silently delete a completed financial or stock document.
6. Product tax, price, and description are copied onto sale/purchase lines so historic documents remain accurate after catalog edits.
7. A payment allocation cannot exceed either the payment amount or document balance.
8. Every business-owned document is isolated by `business_id`; all stock operations are additionally constrained by `location_id`.
9. Negative stock is rejected by default. A permission-controlled setting may allow it, and the action must be audited.
10. Financial totals are server-calculated from lines, discount and tax rules; the client sends intent, not trusted totals.

## Transaction states

- **Sale/invoice:** draft → completed → partially returned / returned; completed → cancelled only through a reversal flow.
- **Purchase:** draft → received/completed → partially returned / returned; completed → cancelled only through reversal.
- **Payment:** recorded → allocated or partially allocated → fully allocated; refunds are separate negative/reversal records.
- **Stock transfer:** draft → dispatched → received, with outbound and inbound movements linked by one transfer reference.

## Tax calculation

Centralize GST calculation in a tested tax service. It determines CGST/SGST versus IGST from business and customer/supplier state, supports inclusive and exclusive price modes, rounds predictably at line and document levels, and saves the result as document-line snapshots.
