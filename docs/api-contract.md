# StockFlow API Contract (v1)

Base URL: `http://localhost:4000/api`. All routes except `auth/register`, `auth/login`, `auth/refresh`, `/health` require authentication. Auth is cookie-based: `sf_access` (short-lived) + `sf_refresh` (rotated, httpOnly). `POST /auth/refresh` with the refresh cookie rotates it.

Error shape: `{ "error": { "code", "message", "details? } }`. Codes: `VALIDATION_ERROR`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `INSUFFICIENT_STOCK`, `INTERNAL_ERROR`.

Money: integer **paise** everywhere (₹100 = 10000). Quantities in the API: **decimal units** in request bodies (e.g. `quantity: 2`); responses return stored micro-units (×10000) where noted.

## Auth
- `POST /auth/register` `{ name, email, password (min 8), businessName }` → 201 `{ businessId, userId, locationId }`
- `POST /auth/login` `{ email, password }` → sets cookies
- `POST /auth/refresh` (cookie) → rotates tokens
- `POST /auth/logout`
- `GET /auth/me` → `{ id, name, email, role: { permissions: [{permission}] }, business }`

## Business & settings
- `GET /business` → business + settings + locations + users
- `PATCH /business` `{ name, address, phone, email, gstin, timezone }`
- `GET /business/settings` → `{ invoicePrefix, invoiceFooter, invoiceTerms, defaultMinimumStock, allowNegativeStock, taxInclusivePricing, defaultPaymentMethods[], invoiceSeries[] }`
- `PATCH /business/settings` (any subset of the above)
- `GET /business/locations`, `POST /business/locations` `{ name, type: store|warehouse, address?, isDefault? }`, `PATCH /business/locations/:id`
- `POST /business/invoice-series` `{ name, prefix, nextNumber?, padding?, locationId? }`

## Users & roles
- `GET /users` (business users), `POST /users` `{ name, email, password, roleId }`, `PATCH /users/:id` `{ name?, roleId?, active? }`
- `GET /users/roles` (with permissions), `POST /users/roles` `{ name, description?, permissions: string[] }`, `PATCH /users/roles/:id`
- `GET /users/builtin-roles` → ROLE_PERMISSIONS map

## Catalog
- `GET /catalog/products?search=&categoryId=&brandId=&status=active|inactive|all&page=&pageSize=&sortBy=&sortOrder=` → `{ data: [{..., currentStock, stockStatus}], pagination }`
- `POST /catalog/products` `{ name, sku, productCode?, barcode?, categoryId?, brandId?, unitId, purchasePrice, sellingPrice, mrp, taxRateId?, hsnCode?, minimumStock (decimal units), openingStock (decimal units), description?, active }`
- `GET /catalog/products/:id`, `PATCH /catalog/products/:id` (partial), `POST /catalog/products/:id/deactivate|activate`
- `POST /catalog/products/bulk-price` `{ productIds[], sellingPrice?, purchasePrice?, mrp? }`
- `GET /catalog/products/export/csv` (CSV download)
- `POST /catalog/products/import/csv` `{ rows: [{ name, sku, barcode?, unit?, sellingPrice?, purchasePrice?, mrp?, minimumStock?, hsn? }] }`
- `GET /catalog/products/barcode/:barcode?locationId=`
- `GET|POST /catalog/categories`, `GET|POST|PATCH|DELETE /catalog/brands`, `GET|POST /catalog/units`, `GET|POST /catalog/tax-rates`

## Contacts
- `GET /contacts/customers?search=&status=&page=&pageSize=` → `{ data: [{..., balance}], pagination }`
- `POST /contacts/customers` `{ name, mobile?, email?, address?, gstin?, type: retail|wholesale|distributor|walk_in, creditLimit, openingBalance (signed paise), active }`
- `GET /contacts/customers/:id` → profile with `{ balance, totalPurchases, totalInvoices, amountPaid, amountDue, ledger[], sales[], returns[], payments[] }`
- `PATCH /contacts/customers/:id`
- Same shape for `/contacts/suppliers` (supplier: contactPerson, balance, totalPurchases, purchaseInvoices, amountPaid, amountPayable, ledger, purchases, returns, payments)

## Inventory
- `GET /inventory/stock?locationId=&status=healthy|low|out_of_stock|all&search=&page=&pageSize=` → rows with `quantity (micro), stockValue, status, locations[]` + `summary { totalProducts, lowStock, outOfStock, totalValue }`
- `GET /inventory/movements?productId=&locationId=&type=&from=&to=&page=&pageSize=` → ledger rows (quantities micro, `quantityDelta` signed)
- `POST /inventory/adjustments` `{ productId, locationId, type: adjustment|damage|expiry, direction: in|out, quantity (decimal), reason }`
- `POST /inventory/opening-stock` `{ productId, locationId, quantity (decimal), unitCost?, reason? }`
- `POST /inventory/transfers` `{ fromLocationId, toLocationId, lines: [{productId, quantity (decimal)}], note? }` (dispatches)
- `GET /inventory/transfers`, `POST /inventory/transfers/:id/receive`, `POST /inventory/transfers/:id/cancel` `{ reason }`

## Sales
- `POST /sales` (complete sale atomically) `{ customerId?, locationId, lines: [{ productId, quantity (decimal), sellingPrice?, discountPaise? }], discountPaise?, notes?, payments?: [{ method: cash|card|upi|credit|bank_transfer, amountPaise, reference? }], idempotencyKey? }` → 201 full sale with invoice/lines/payments/customer. Totals computed server-side.
- `GET /sales?search=&status=&customerId=&from=&to=&page=&pageSize=` → rows with invoice, customer, location
- `GET /sales/:id` → detail with lines (product+taxRate+unit), payments, returns
- `POST /sales/:id/cancel` `{ reason }`
- `POST /sales/:id/payments` `{ method, amountPaise, reference? }`

## Purchases
- `POST /purchases` `{ supplierId, locationId, lines: [{ productId, quantity (decimal), purchasePrice?, discountPaise? }], discountPaise?, additionalChargesPaise?, notes?, payments?, idempotencyKey? }`
- `GET /purchases?search=&status=&supplierId=&from=&to=&page=&pageSize=`
- `GET /purchases/:id`, `POST /purchases/:id/cancel` `{ reason }`, `POST /purchases/:id/payments`

## Returns
- `GET /returns/sales`, `POST /returns/sales` `{ invoiceId, lines: [{ saleLineId, quantity (decimal) }], refundMethod (default credit), reason? }`
- `GET /returns/sales/:id`
- `GET /returns/purchases`, `POST /returns/purchases` `{ purchaseId, lines: [{ purchaseLineId, quantity (decimal) }], creditMethod?, reason? }`

## Dashboard
- `GET /dashboard` → `{ stats: { todaySales (paise), todaySalesCount, todayPurchases, todayInvoices, totalProducts, totalInventoryValue, lowStockProducts, outOfStockProducts, pendingCustomerPayments, pendingSupplierPayments, totalCustomers, totalSuppliers }, trend: [{date, salesPaise, purchasesPaise}] (7 days), topProducts[], lowStock[], stockStatusCounts, recentSales[], recentInvoices[] }`

## Reports (all accept from/to/productId/categoryId/customerId/supplierId/locationId filters)
- `GET /reports/sales/summary` → `{ totalSales, taxCollected, amountPaid, amountDue, invoiceCount, byPaymentMethod[] }`
- `GET /reports/sales/daily`, `GET /reports/sales/monthly`, `GET /reports/sales/products`, `GET /reports/sales/customers`
- `GET /reports/purchases/summary`, `GET /reports/purchases/monthly`, `GET /reports/purchases/suppliers`
- `GET /reports/inventory/stock` → rows + `summary` + `fastMoving` + `deadStock`
- `GET /reports/inventory/movements`
- `GET /reports/business/profit` → `{ revenue, costOfGoods, grossProfit, grossMargin, salesIncludingTax, purchasesIncludingTax, taxCollected, taxPaid }`
- `GET /reports/business/tax` → `{ outputTaxPaise, inputTaxPaise, netPayablePaise, taxableSalesPaise, taxablePurchasesPaise }`
- `GET /reports/dues/customers`, `GET /reports/dues/suppliers`, `GET /reports/returns/summary`

## Audit & notifications
- `GET /audit?userId=&entityType=&action=&from=&to=&search=&page=&pageSize=` → rows with `before/after` JSON
- `GET /notifications?unreadOnly=true&page=&pageSize=` → `{ data, unread, pagination }`
- `POST /notifications/:id/read`, `POST /notifications/read-all`
- Visibility rule: notifications **with an actor** are visible only to that actor; **actor-less alerts** are visible to all business users.

## Platform features
- `GET /business/features` → flags list; `PATCH /business/features/:key` `{ enabled }` (business:settings)
- `GET /business/system-settings` → `{ publicRegistration }`; `PATCH /business/system-settings` `{ publicRegistration }`
- `GET /business/email-notifications`; `PATCH /business/email-notifications/:feature` `{ enabled?, email? }`
- `GET /business/export?scope=all|catalog|contacts|sales|purchases|inventory` → **JSON** export (streamed; requires `data:export`; sections filtered by the caller's view permissions)
- `GET /business/export/json?scope=` — same as above (alias)
- `GET /business/export/csv?scope=` → **CSV** export (streamed, `## Section` markers)
- `GET /business/export/xlsx?scope=` → **Excel workbook** (streamed; one sheet per section)
- `GET /notes` / `POST /notes` `{ title, content?, pinned? }` / `PATCH /notes/:id` / `DELETE /notes/:id` (personal, user-scoped)

## Quantity scale note
Request bodies use decimal units (`quantity: 2.5`). API response `quantity`, `minimumStock`, `balanceBefore/After`, `quantityDelta` fields are **micro-units (×10000)**. `amountPaise` fields are integer paise in both directions.