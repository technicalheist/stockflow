-- CreateTable
CREATE TABLE "stockflow_sf_business" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "address" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "gstin" TEXT,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    "logoUrl" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "stockflow_sf_user" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "businessId" TEXT,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "roleId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "lastLoginAt" DATETIME,
    CONSTRAINT "stockflow_sf_user_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "stockflow_sf_business" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_user_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "stockflow_sf_role" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stockflow_sf_role" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "stockflow_sf_role_permission" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "roleId" TEXT NOT NULL,
    "permission" TEXT NOT NULL,
    CONSTRAINT "stockflow_sf_role_permission_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "stockflow_sf_role" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stockflow_sf_session" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "refreshToken" TEXT NOT NULL,
    "userAgent" TEXT,
    "ip" TEXT,
    "expiresAt" DATETIME NOT NULL,
    "revokedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "stockflow_sf_session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "stockflow_sf_user" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stockflow_sf_location" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "businessId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'store',
    "address" TEXT,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "stockflow_sf_location_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "stockflow_sf_business" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stockflow_sf_category" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "businessId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "parentId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "stockflow_sf_category_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "stockflow_sf_business" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_category_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "stockflow_sf_category" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION
);

-- CreateTable
CREATE TABLE "stockflow_sf_brand" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "businessId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "stockflow_sf_brand_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "stockflow_sf_business" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stockflow_sf_unit" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "businessId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "shortName" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "stockflow_sf_unit_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "stockflow_sf_business" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stockflow_sf_tax_rate" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "businessId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "rate" REAL NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'cgst_sgst',
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "stockflow_sf_tax_rate_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "stockflow_sf_business" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stockflow_sf_product" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "businessId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "productCode" TEXT,
    "barcode" TEXT,
    "description" TEXT,
    "categoryId" TEXT,
    "brandId" TEXT,
    "unitId" TEXT,
    "purchasePrice" INTEGER NOT NULL DEFAULT 0,
    "sellingPrice" INTEGER NOT NULL DEFAULT 0,
    "mrp" INTEGER NOT NULL DEFAULT 0,
    "taxRateId" TEXT,
    "hsnCode" TEXT,
    "minimumStock" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "hasImage" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "stockflow_sf_product_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "stockflow_sf_business" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_product_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "stockflow_sf_category" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_product_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "stockflow_sf_brand" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_product_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "stockflow_sf_unit" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_product_taxRateId_fkey" FOREIGN KEY ("taxRateId") REFERENCES "stockflow_sf_tax_rate" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stockflow_sf_product_image" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "productId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "stockflow_sf_product_image_productId_fkey" FOREIGN KEY ("productId") REFERENCES "stockflow_sf_product" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stockflow_sf_inventory_balance" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "productId" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "stockflow_sf_inventory_balance_productId_fkey" FOREIGN KEY ("productId") REFERENCES "stockflow_sf_product" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_inventory_balance_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "stockflow_sf_location" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stockflow_sf_inventory_movement" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "productId" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "quantityDelta" INTEGER NOT NULL,
    "balanceBefore" INTEGER NOT NULL,
    "balanceAfter" INTEGER NOT NULL,
    "unitCostPaise" INTEGER NOT NULL DEFAULT 0,
    "referenceType" TEXT,
    "referenceId" TEXT,
    "referenceNumber" TEXT,
    "reason" TEXT,
    "userId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "stockflow_sf_inventory_movement_productId_fkey" FOREIGN KEY ("productId") REFERENCES "stockflow_sf_product" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_inventory_movement_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "stockflow_sf_location" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_inventory_movement_userId_fkey" FOREIGN KEY ("userId") REFERENCES "stockflow_sf_user" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stockflow_sf_stock_adjustment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "businessId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "userId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "stockflow_sf_stock_adjustment_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "stockflow_sf_business" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_stock_adjustment_productId_fkey" FOREIGN KEY ("productId") REFERENCES "stockflow_sf_product" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_stock_adjustment_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "stockflow_sf_location" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_stock_adjustment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "stockflow_sf_user" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stockflow_sf_stock_transfer" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "businessId" TEXT NOT NULL,
    "fromLocationId" TEXT NOT NULL,
    "toLocationId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "note" TEXT,
    "userId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" DATETIME,
    "cancelledAt" DATETIME,
    CONSTRAINT "stockflow_sf_stock_transfer_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "stockflow_sf_business" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_stock_transfer_fromLocationId_fkey" FOREIGN KEY ("fromLocationId") REFERENCES "stockflow_sf_location" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_stock_transfer_toLocationId_fkey" FOREIGN KEY ("toLocationId") REFERENCES "stockflow_sf_location" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_stock_transfer_userId_fkey" FOREIGN KEY ("userId") REFERENCES "stockflow_sf_user" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stockflow_sf_stock_transfer_line" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "transferId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "receivedQuantity" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "stockflow_sf_stock_transfer_line_transferId_fkey" FOREIGN KEY ("transferId") REFERENCES "stockflow_sf_stock_transfer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_stock_transfer_line_productId_fkey" FOREIGN KEY ("productId") REFERENCES "stockflow_sf_product" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stockflow_sf_customer" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "businessId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "mobile" TEXT,
    "email" TEXT,
    "address" TEXT,
    "gstin" TEXT,
    "type" TEXT NOT NULL DEFAULT 'retail',
    "creditLimit" INTEGER NOT NULL DEFAULT 0,
    "openingBalance" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "stockflow_sf_customer_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "stockflow_sf_business" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stockflow_sf_customer_ledger_entry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "customerId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "amountPaise" INTEGER NOT NULL,
    "balanceAfter" INTEGER NOT NULL,
    "referenceType" TEXT,
    "referenceId" TEXT,
    "referenceNumber" TEXT,
    "note" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "stockflow_sf_customer_ledger_entry_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "stockflow_sf_customer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stockflow_sf_supplier" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "businessId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "contactPerson" TEXT,
    "mobile" TEXT,
    "email" TEXT,
    "address" TEXT,
    "gstin" TEXT,
    "openingBalance" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "stockflow_sf_supplier_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "stockflow_sf_business" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stockflow_sf_supplier_ledger_entry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "supplierId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "amountPaise" INTEGER NOT NULL,
    "balanceAfter" INTEGER NOT NULL,
    "referenceType" TEXT,
    "referenceId" TEXT,
    "referenceNumber" TEXT,
    "note" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "stockflow_sf_supplier_ledger_entry_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "stockflow_sf_supplier" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stockflow_sf_sale" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "businessId" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "customerId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "subtotalPaise" INTEGER NOT NULL DEFAULT 0,
    "discountPaise" INTEGER NOT NULL DEFAULT 0,
    "taxPaise" INTEGER NOT NULL DEFAULT 0,
    "totalPaise" INTEGER NOT NULL DEFAULT 0,
    "amountPaidPaise" INTEGER NOT NULL DEFAULT 0,
    "amountDuePaise" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "idempotencyKey" TEXT,
    "cancelledReason" TEXT,
    "cancelledAt" DATETIME,
    "completedAt" DATETIME,
    "createdById" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "stockflow_sf_sale_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "stockflow_sf_business" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_sale_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "stockflow_sf_location" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_sale_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "stockflow_sf_customer" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_sale_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "stockflow_sf_user" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stockflow_sf_sale_line" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "saleId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitPricePaise" INTEGER NOT NULL,
    "discountPaise" INTEGER NOT NULL DEFAULT 0,
    "taxRatePercent" REAL NOT NULL DEFAULT 0,
    "taxPaise" INTEGER NOT NULL DEFAULT 0,
    "lineTotalPaise" INTEGER NOT NULL DEFAULT 0,
    "returnedQuantity" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "stockflow_sf_sale_line_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "stockflow_sf_sale" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_sale_line_productId_fkey" FOREIGN KEY ("productId") REFERENCES "stockflow_sf_product" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stockflow_sf_invoice" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "businessId" TEXT NOT NULL,
    "saleId" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "seriesId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "issuedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cancelledAt" DATETIME,
    CONSTRAINT "stockflow_sf_invoice_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "stockflow_sf_business" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_invoice_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "stockflow_sf_sale" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_invoice_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "stockflow_sf_invoice_series" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stockflow_sf_payment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "businessId" TEXT NOT NULL,
    "saleId" TEXT,
    "customerId" TEXT,
    "method" TEXT NOT NULL,
    "amountPaise" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'recorded',
    "reference" TEXT,
    "receivedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "stockflow_sf_payment_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "stockflow_sf_business" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_payment_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "stockflow_sf_sale" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_payment_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "stockflow_sf_customer" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_payment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "stockflow_sf_user" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stockflow_sf_payment_allocation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "paymentId" TEXT NOT NULL,
    "saleId" TEXT NOT NULL,
    "amountPaise" INTEGER NOT NULL,
    CONSTRAINT "stockflow_sf_payment_allocation_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "stockflow_sf_payment" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_payment_allocation_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "stockflow_sf_sale" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stockflow_sf_purchase" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "businessId" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "subtotalPaise" INTEGER NOT NULL DEFAULT 0,
    "discountPaise" INTEGER NOT NULL DEFAULT 0,
    "additionalChargesPaise" INTEGER NOT NULL DEFAULT 0,
    "taxPaise" INTEGER NOT NULL DEFAULT 0,
    "totalPaise" INTEGER NOT NULL DEFAULT 0,
    "amountPaidPaise" INTEGER NOT NULL DEFAULT 0,
    "amountDuePaise" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "idempotencyKey" TEXT,
    "cancelledReason" TEXT,
    "cancelledAt" DATETIME,
    "completedAt" DATETIME,
    "createdById" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "stockflow_sf_purchase_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "stockflow_sf_business" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_purchase_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "stockflow_sf_location" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_purchase_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "stockflow_sf_supplier" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_purchase_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "stockflow_sf_user" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stockflow_sf_purchase_line" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "purchaseId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitPricePaise" INTEGER NOT NULL,
    "discountPaise" INTEGER NOT NULL DEFAULT 0,
    "taxRatePercent" REAL NOT NULL DEFAULT 0,
    "taxPaise" INTEGER NOT NULL DEFAULT 0,
    "lineTotalPaise" INTEGER NOT NULL DEFAULT 0,
    "returnedQuantity" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "stockflow_sf_purchase_line_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "stockflow_sf_purchase" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_purchase_line_productId_fkey" FOREIGN KEY ("productId") REFERENCES "stockflow_sf_product" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stockflow_sf_purchase_payment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "businessId" TEXT NOT NULL,
    "purchaseId" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "amountPaise" INTEGER NOT NULL,
    "reference" TEXT,
    "paidAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "stockflow_sf_purchase_payment_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "stockflow_sf_business" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_purchase_payment_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "stockflow_sf_purchase" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_purchase_payment_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "stockflow_sf_supplier" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_purchase_payment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "stockflow_sf_user" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stockflow_sf_sales_return" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "businessId" TEXT NOT NULL,
    "saleId" TEXT NOT NULL,
    "invoiceId" TEXT,
    "customerId" TEXT,
    "reason" TEXT,
    "refundMethod" TEXT NOT NULL DEFAULT 'credit',
    "refundAmountPaise" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'completed',
    "userId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "stockflow_sf_sales_return_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "stockflow_sf_business" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_sales_return_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "stockflow_sf_sale" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_sales_return_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "stockflow_sf_customer" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_sales_return_userId_fkey" FOREIGN KEY ("userId") REFERENCES "stockflow_sf_user" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stockflow_sf_sales_return_line" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "returnId" TEXT NOT NULL,
    "saleLineId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "refundPaise" INTEGER NOT NULL,
    CONSTRAINT "stockflow_sf_sales_return_line_returnId_fkey" FOREIGN KEY ("returnId") REFERENCES "stockflow_sf_sales_return" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_sales_return_line_saleLineId_fkey" FOREIGN KEY ("saleLineId") REFERENCES "stockflow_sf_sale_line" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_sales_return_line_productId_fkey" FOREIGN KEY ("productId") REFERENCES "stockflow_sf_product" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stockflow_sf_purchase_return" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "businessId" TEXT NOT NULL,
    "purchaseId" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "reason" TEXT,
    "creditMethod" TEXT NOT NULL DEFAULT 'credit',
    "creditAmountPaise" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'completed',
    "userId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "stockflow_sf_purchase_return_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "stockflow_sf_business" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_purchase_return_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "stockflow_sf_purchase" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_purchase_return_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "stockflow_sf_supplier" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_purchase_return_userId_fkey" FOREIGN KEY ("userId") REFERENCES "stockflow_sf_user" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stockflow_sf_purchase_return_line" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "returnId" TEXT NOT NULL,
    "purchaseLineId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "creditPaise" INTEGER NOT NULL,
    CONSTRAINT "stockflow_sf_purchase_return_line_returnId_fkey" FOREIGN KEY ("returnId") REFERENCES "stockflow_sf_purchase_return" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_purchase_return_line_purchaseLineId_fkey" FOREIGN KEY ("purchaseLineId") REFERENCES "stockflow_sf_purchase_line" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_purchase_return_line_productId_fkey" FOREIGN KEY ("productId") REFERENCES "stockflow_sf_product" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stockflow_sf_business_settings" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "businessId" TEXT NOT NULL,
    "invoicePrefix" TEXT NOT NULL DEFAULT 'INV',
    "invoiceFooter" TEXT,
    "invoiceTerms" TEXT,
    "defaultMinimumStock" INTEGER NOT NULL DEFAULT 0,
    "allowNegativeStock" BOOLEAN NOT NULL DEFAULT false,
    "taxInclusivePricing" BOOLEAN NOT NULL DEFAULT true,
    "defaultPaymentMethods" TEXT NOT NULL DEFAULT '["cash","card","upi"]',
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "stockflow_sf_business_settings_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "stockflow_sf_business" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stockflow_sf_invoice_series" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "businessId" TEXT NOT NULL,
    "locationId" TEXT,
    "name" TEXT NOT NULL,
    "prefix" TEXT NOT NULL,
    "nextNumber" INTEGER NOT NULL DEFAULT 1,
    "padding" INTEGER NOT NULL DEFAULT 5,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "stockflow_sf_invoice_series_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "stockflow_sf_business" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stockflow_sf_notification" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "businessId" TEXT NOT NULL,
    "userId" TEXT,
    "type" TEXT NOT NULL,
    "level" TEXT NOT NULL DEFAULT 'info',
    "title" TEXT NOT NULL,
    "message" TEXT,
    "entityType" TEXT,
    "entityId" TEXT,
    "readAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "stockflow_sf_notification_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "stockflow_sf_business" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "stockflow_sf_user" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stockflow_sf_audit_event" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "businessId" TEXT,
    "userId" TEXT,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT,
    "entityLabel" TEXT,
    "before" JSONB,
    "after" JSONB,
    "correlationId" TEXT,
    "ip" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "stockflow_sf_audit_event_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "stockflow_sf_business" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "stockflow_sf_audit_event_userId_fkey" FOREIGN KEY ("userId") REFERENCES "stockflow_sf_user" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stockflow_sf_file_asset" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "businessId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "stockflow_sf_file_asset_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "stockflow_sf_business" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stockflow_sf_system_setting" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "stockflow_sf_feature_flag" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "businessId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "stockflow_sf_feature_flag_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "stockflow_sf_business" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stockflow_sf_email_notification_setting" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "businessId" TEXT NOT NULL,
    "feature" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "email" TEXT,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "stockflow_sf_email_notification_setting_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "stockflow_sf_business" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stockflow_sf_note" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "businessId" TEXT,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "pinned" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "stockflow_sf_note_userId_fkey" FOREIGN KEY ("userId") REFERENCES "stockflow_sf_user" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "stockflow_sf_user_email_key" ON "stockflow_sf_user"("email");

-- CreateIndex
CREATE UNIQUE INDEX "stockflow_sf_role_permission_roleId_permission_key" ON "stockflow_sf_role_permission"("roleId", "permission");

-- CreateIndex
CREATE UNIQUE INDEX "stockflow_sf_session_refreshToken_key" ON "stockflow_sf_session"("refreshToken");

-- CreateIndex
CREATE INDEX "stockflow_sf_location_businessId_idx" ON "stockflow_sf_location"("businessId");

-- CreateIndex
CREATE INDEX "stockflow_sf_category_businessId_idx" ON "stockflow_sf_category"("businessId");

-- CreateIndex
CREATE UNIQUE INDEX "stockflow_sf_category_businessId_name_key" ON "stockflow_sf_category"("businessId", "name");

-- CreateIndex
CREATE INDEX "stockflow_sf_brand_businessId_idx" ON "stockflow_sf_brand"("businessId");

-- CreateIndex
CREATE UNIQUE INDEX "stockflow_sf_brand_businessId_name_key" ON "stockflow_sf_brand"("businessId", "name");

-- CreateIndex
CREATE INDEX "stockflow_sf_unit_businessId_idx" ON "stockflow_sf_unit"("businessId");

-- CreateIndex
CREATE UNIQUE INDEX "stockflow_sf_unit_businessId_name_key" ON "stockflow_sf_unit"("businessId", "name");

-- CreateIndex
CREATE INDEX "stockflow_sf_tax_rate_businessId_idx" ON "stockflow_sf_tax_rate"("businessId");

-- CreateIndex
CREATE INDEX "stockflow_sf_product_businessId_barcode_idx" ON "stockflow_sf_product"("businessId", "barcode");

-- CreateIndex
CREATE INDEX "stockflow_sf_product_businessId_name_idx" ON "stockflow_sf_product"("businessId", "name");

-- CreateIndex
CREATE INDEX "stockflow_sf_product_businessId_categoryId_idx" ON "stockflow_sf_product"("businessId", "categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "stockflow_sf_product_businessId_sku_key" ON "stockflow_sf_product"("businessId", "sku");

-- CreateIndex
CREATE INDEX "stockflow_sf_product_image_productId_idx" ON "stockflow_sf_product_image"("productId");

-- CreateIndex
CREATE INDEX "stockflow_sf_inventory_balance_locationId_idx" ON "stockflow_sf_inventory_balance"("locationId");

-- CreateIndex
CREATE UNIQUE INDEX "stockflow_sf_inventory_balance_productId_locationId_key" ON "stockflow_sf_inventory_balance"("productId", "locationId");

-- CreateIndex
CREATE INDEX "stockflow_sf_inventory_movement_productId_locationId_idx" ON "stockflow_sf_inventory_movement"("productId", "locationId");

-- CreateIndex
CREATE INDEX "stockflow_sf_inventory_movement_referenceType_referenceId_idx" ON "stockflow_sf_inventory_movement"("referenceType", "referenceId");

-- CreateIndex
CREATE INDEX "stockflow_sf_inventory_movement_createdAt_idx" ON "stockflow_sf_inventory_movement"("createdAt");

-- CreateIndex
CREATE INDEX "stockflow_sf_stock_adjustment_businessId_createdAt_idx" ON "stockflow_sf_stock_adjustment"("businessId", "createdAt");

-- CreateIndex
CREATE INDEX "stockflow_sf_stock_transfer_businessId_status_idx" ON "stockflow_sf_stock_transfer"("businessId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "stockflow_sf_stock_transfer_line_transferId_productId_key" ON "stockflow_sf_stock_transfer_line"("transferId", "productId");

-- CreateIndex
CREATE INDEX "stockflow_sf_customer_businessId_name_idx" ON "stockflow_sf_customer"("businessId", "name");

-- CreateIndex
CREATE INDEX "stockflow_sf_customer_businessId_mobile_idx" ON "stockflow_sf_customer"("businessId", "mobile");

-- CreateIndex
CREATE INDEX "stockflow_sf_customer_ledger_entry_customerId_createdAt_idx" ON "stockflow_sf_customer_ledger_entry"("customerId", "createdAt");

-- CreateIndex
CREATE INDEX "stockflow_sf_supplier_businessId_name_idx" ON "stockflow_sf_supplier"("businessId", "name");

-- CreateIndex
CREATE INDEX "stockflow_sf_supplier_businessId_mobile_idx" ON "stockflow_sf_supplier"("businessId", "mobile");

-- CreateIndex
CREATE INDEX "stockflow_sf_supplier_ledger_entry_supplierId_createdAt_idx" ON "stockflow_sf_supplier_ledger_entry"("supplierId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "stockflow_sf_sale_idempotencyKey_key" ON "stockflow_sf_sale"("idempotencyKey");

-- CreateIndex
CREATE INDEX "stockflow_sf_sale_businessId_createdAt_idx" ON "stockflow_sf_sale"("businessId", "createdAt");

-- CreateIndex
CREATE INDEX "stockflow_sf_sale_customerId_idx" ON "stockflow_sf_sale"("customerId");

-- CreateIndex
CREATE INDEX "stockflow_sf_sale_status_idx" ON "stockflow_sf_sale"("status");

-- CreateIndex
CREATE INDEX "stockflow_sf_sale_line_saleId_idx" ON "stockflow_sf_sale_line"("saleId");

-- CreateIndex
CREATE INDEX "stockflow_sf_sale_line_productId_idx" ON "stockflow_sf_sale_line"("productId");

-- CreateIndex
CREATE UNIQUE INDEX "stockflow_sf_invoice_saleId_key" ON "stockflow_sf_invoice"("saleId");

-- CreateIndex
CREATE INDEX "stockflow_sf_invoice_businessId_issuedAt_idx" ON "stockflow_sf_invoice"("businessId", "issuedAt");

-- CreateIndex
CREATE UNIQUE INDEX "stockflow_sf_invoice_businessId_number_key" ON "stockflow_sf_invoice"("businessId", "number");

-- CreateIndex
CREATE INDEX "stockflow_sf_payment_businessId_receivedAt_idx" ON "stockflow_sf_payment"("businessId", "receivedAt");

-- CreateIndex
CREATE INDEX "stockflow_sf_payment_customerId_idx" ON "stockflow_sf_payment"("customerId");

-- CreateIndex
CREATE UNIQUE INDEX "stockflow_sf_payment_allocation_paymentId_saleId_key" ON "stockflow_sf_payment_allocation"("paymentId", "saleId");

-- CreateIndex
CREATE UNIQUE INDEX "stockflow_sf_purchase_idempotencyKey_key" ON "stockflow_sf_purchase"("idempotencyKey");

-- CreateIndex
CREATE INDEX "stockflow_sf_purchase_businessId_createdAt_idx" ON "stockflow_sf_purchase"("businessId", "createdAt");

-- CreateIndex
CREATE INDEX "stockflow_sf_purchase_supplierId_idx" ON "stockflow_sf_purchase"("supplierId");

-- CreateIndex
CREATE INDEX "stockflow_sf_purchase_status_idx" ON "stockflow_sf_purchase"("status");

-- CreateIndex
CREATE INDEX "stockflow_sf_purchase_line_purchaseId_idx" ON "stockflow_sf_purchase_line"("purchaseId");

-- CreateIndex
CREATE INDEX "stockflow_sf_purchase_line_productId_idx" ON "stockflow_sf_purchase_line"("productId");

-- CreateIndex
CREATE INDEX "stockflow_sf_purchase_payment_businessId_paidAt_idx" ON "stockflow_sf_purchase_payment"("businessId", "paidAt");

-- CreateIndex
CREATE INDEX "stockflow_sf_purchase_payment_purchaseId_idx" ON "stockflow_sf_purchase_payment"("purchaseId");

-- CreateIndex
CREATE INDEX "stockflow_sf_sales_return_businessId_createdAt_idx" ON "stockflow_sf_sales_return"("businessId", "createdAt");

-- CreateIndex
CREATE INDEX "stockflow_sf_sales_return_saleId_idx" ON "stockflow_sf_sales_return"("saleId");

-- CreateIndex
CREATE UNIQUE INDEX "stockflow_sf_sales_return_line_returnId_saleLineId_key" ON "stockflow_sf_sales_return_line"("returnId", "saleLineId");

-- CreateIndex
CREATE INDEX "stockflow_sf_purchase_return_businessId_createdAt_idx" ON "stockflow_sf_purchase_return"("businessId", "createdAt");

-- CreateIndex
CREATE INDEX "stockflow_sf_purchase_return_purchaseId_idx" ON "stockflow_sf_purchase_return"("purchaseId");

-- CreateIndex
CREATE UNIQUE INDEX "stockflow_sf_purchase_return_line_returnId_purchaseLineId_key" ON "stockflow_sf_purchase_return_line"("returnId", "purchaseLineId");

-- CreateIndex
CREATE UNIQUE INDEX "stockflow_sf_business_settings_businessId_key" ON "stockflow_sf_business_settings"("businessId");

-- CreateIndex
CREATE UNIQUE INDEX "stockflow_sf_invoice_series_businessId_name_key" ON "stockflow_sf_invoice_series"("businessId", "name");

-- CreateIndex
CREATE INDEX "stockflow_sf_notification_businessId_readAt_idx" ON "stockflow_sf_notification"("businessId", "readAt");

-- CreateIndex
CREATE INDEX "stockflow_sf_notification_userId_readAt_idx" ON "stockflow_sf_notification"("userId", "readAt");

-- CreateIndex
CREATE INDEX "stockflow_sf_audit_event_businessId_createdAt_idx" ON "stockflow_sf_audit_event"("businessId", "createdAt");

-- CreateIndex
CREATE INDEX "stockflow_sf_audit_event_entityType_entityId_idx" ON "stockflow_sf_audit_event"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "stockflow_sf_audit_event_userId_idx" ON "stockflow_sf_audit_event"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "stockflow_sf_system_setting_key_key" ON "stockflow_sf_system_setting"("key");

-- CreateIndex
CREATE UNIQUE INDEX "stockflow_sf_feature_flag_businessId_key_key" ON "stockflow_sf_feature_flag"("businessId", "key");

-- CreateIndex
CREATE UNIQUE INDEX "stockflow_sf_email_notification_setting_businessId_feature_key" ON "stockflow_sf_email_notification_setting"("businessId", "feature");

-- CreateIndex
CREATE INDEX "stockflow_sf_note_userId_idx" ON "stockflow_sf_note"("userId");

-- CreateIndex
CREATE INDEX "stockflow_sf_note_businessId_idx" ON "stockflow_sf_note"("businessId");

