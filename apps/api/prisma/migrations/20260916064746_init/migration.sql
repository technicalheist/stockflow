-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "sf_business" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "gstin" TEXT,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    "logoUrl" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "sf_business_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sf_user" (
    "id" TEXT NOT NULL,
    "businessId" TEXT,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "roleId" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,
    "lastLoginAt" TIMESTAMPTZ,

    CONSTRAINT "sf_user_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sf_role" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "sf_role_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sf_role_permission" (
    "id" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,
    "permission" TEXT NOT NULL,

    CONSTRAINT "sf_role_permission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sf_session" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "refreshToken" TEXT NOT NULL,
    "userAgent" TEXT,
    "ip" TEXT,
    "expiresAt" TIMESTAMPTZ NOT NULL,
    "revokedAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sf_session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sf_location" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'store',
    "address" TEXT,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "sf_location_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sf_category" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "parentId" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "sf_category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sf_brand" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "sf_brand_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sf_unit" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "shortName" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "sf_unit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sf_tax_rate" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "rate" DOUBLE PRECISION NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'cgst_sgst',
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "sf_tax_rate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sf_product" (
    "id" TEXT NOT NULL,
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
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "sf_product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sf_product_image" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sf_product_image_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sf_inventory_balance" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "sf_inventory_balance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sf_inventory_movement" (
    "id" TEXT NOT NULL,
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
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sf_inventory_movement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sf_stock_adjustment" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "userId" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sf_stock_adjustment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sf_stock_transfer" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "fromLocationId" TEXT NOT NULL,
    "toLocationId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "note" TEXT,
    "userId" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMPTZ,
    "cancelledAt" TIMESTAMPTZ,

    CONSTRAINT "sf_stock_transfer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sf_stock_transfer_line" (
    "id" TEXT NOT NULL,
    "transferId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "receivedQuantity" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "sf_stock_transfer_line_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sf_customer" (
    "id" TEXT NOT NULL,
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
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "sf_customer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sf_customer_ledger_entry" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "amountPaise" INTEGER NOT NULL,
    "balanceAfter" INTEGER NOT NULL,
    "referenceType" TEXT,
    "referenceId" TEXT,
    "referenceNumber" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sf_customer_ledger_entry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sf_supplier" (
    "id" TEXT NOT NULL,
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
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "sf_supplier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sf_supplier_ledger_entry" (
    "id" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "amountPaise" INTEGER NOT NULL,
    "balanceAfter" INTEGER NOT NULL,
    "referenceType" TEXT,
    "referenceId" TEXT,
    "referenceNumber" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sf_supplier_ledger_entry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sf_sale" (
    "id" TEXT NOT NULL,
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
    "cancelledAt" TIMESTAMPTZ,
    "completedAt" TIMESTAMPTZ,
    "createdById" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "sf_sale_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sf_sale_line" (
    "id" TEXT NOT NULL,
    "saleId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitPricePaise" INTEGER NOT NULL,
    "discountPaise" INTEGER NOT NULL DEFAULT 0,
    "taxRatePercent" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "taxPaise" INTEGER NOT NULL DEFAULT 0,
    "lineTotalPaise" INTEGER NOT NULL DEFAULT 0,
    "returnedQuantity" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "sf_sale_line_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sf_invoice" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "saleId" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "seriesId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "issuedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cancelledAt" TIMESTAMPTZ,

    CONSTRAINT "sf_invoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sf_payment" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "saleId" TEXT,
    "customerId" TEXT,
    "method" TEXT NOT NULL,
    "amountPaise" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'recorded',
    "reference" TEXT,
    "receivedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sf_payment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sf_payment_allocation" (
    "id" TEXT NOT NULL,
    "paymentId" TEXT NOT NULL,
    "saleId" TEXT NOT NULL,
    "amountPaise" INTEGER NOT NULL,

    CONSTRAINT "sf_payment_allocation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sf_purchase" (
    "id" TEXT NOT NULL,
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
    "cancelledAt" TIMESTAMPTZ,
    "completedAt" TIMESTAMPTZ,
    "createdById" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "sf_purchase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sf_purchase_line" (
    "id" TEXT NOT NULL,
    "purchaseId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitPricePaise" INTEGER NOT NULL,
    "discountPaise" INTEGER NOT NULL DEFAULT 0,
    "taxRatePercent" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "taxPaise" INTEGER NOT NULL DEFAULT 0,
    "lineTotalPaise" INTEGER NOT NULL DEFAULT 0,
    "returnedQuantity" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "sf_purchase_line_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sf_purchase_payment" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "purchaseId" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "amountPaise" INTEGER NOT NULL,
    "reference" TEXT,
    "paidAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sf_purchase_payment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sf_sales_return" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "saleId" TEXT NOT NULL,
    "invoiceId" TEXT,
    "customerId" TEXT,
    "reason" TEXT,
    "refundMethod" TEXT NOT NULL DEFAULT 'credit',
    "refundAmountPaise" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'completed',
    "userId" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sf_sales_return_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sf_sales_return_line" (
    "id" TEXT NOT NULL,
    "returnId" TEXT NOT NULL,
    "saleLineId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "refundPaise" INTEGER NOT NULL,

    CONSTRAINT "sf_sales_return_line_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sf_purchase_return" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "purchaseId" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "reason" TEXT,
    "creditMethod" TEXT NOT NULL DEFAULT 'credit',
    "creditAmountPaise" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'completed',
    "userId" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sf_purchase_return_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sf_purchase_return_line" (
    "id" TEXT NOT NULL,
    "returnId" TEXT NOT NULL,
    "purchaseLineId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "creditPaise" INTEGER NOT NULL,

    CONSTRAINT "sf_purchase_return_line_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sf_business_settings" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "invoicePrefix" TEXT NOT NULL DEFAULT 'INV',
    "invoiceFooter" TEXT,
    "invoiceTerms" TEXT,
    "defaultMinimumStock" INTEGER NOT NULL DEFAULT 0,
    "allowNegativeStock" BOOLEAN NOT NULL DEFAULT false,
    "taxInclusivePricing" BOOLEAN NOT NULL DEFAULT true,
    "defaultPaymentMethods" TEXT NOT NULL DEFAULT '["cash","card","upi"]',
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "sf_business_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sf_invoice_series" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "locationId" TEXT,
    "name" TEXT NOT NULL,
    "prefix" TEXT NOT NULL,
    "nextNumber" INTEGER NOT NULL DEFAULT 1,
    "padding" INTEGER NOT NULL DEFAULT 5,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sf_invoice_series_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sf_notification" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "userId" TEXT,
    "type" TEXT NOT NULL,
    "level" TEXT NOT NULL DEFAULT 'info',
    "title" TEXT NOT NULL,
    "message" TEXT,
    "entityType" TEXT,
    "entityId" TEXT,
    "readAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sf_notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sf_audit_event" (
    "id" TEXT NOT NULL,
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
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sf_audit_event_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sf_file_asset" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sf_file_asset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sf_system_setting" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "sf_system_setting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sf_feature_flag" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "sf_feature_flag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sf_email_notification_setting" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "feature" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "email" TEXT,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "sf_email_notification_setting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sf_note" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "businessId" TEXT,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "pinned" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "sf_note_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "sf_user_email_key" ON "sf_user"("email");

-- CreateIndex
CREATE UNIQUE INDEX "sf_role_permission_roleId_permission_key" ON "sf_role_permission"("roleId", "permission");

-- CreateIndex
CREATE UNIQUE INDEX "sf_session_refreshToken_key" ON "sf_session"("refreshToken");

-- CreateIndex
CREATE INDEX "sf_location_businessId_idx" ON "sf_location"("businessId");

-- CreateIndex
CREATE INDEX "sf_category_businessId_idx" ON "sf_category"("businessId");

-- CreateIndex
CREATE UNIQUE INDEX "sf_category_businessId_name_key" ON "sf_category"("businessId", "name");

-- CreateIndex
CREATE INDEX "sf_brand_businessId_idx" ON "sf_brand"("businessId");

-- CreateIndex
CREATE UNIQUE INDEX "sf_brand_businessId_name_key" ON "sf_brand"("businessId", "name");

-- CreateIndex
CREATE INDEX "sf_unit_businessId_idx" ON "sf_unit"("businessId");

-- CreateIndex
CREATE UNIQUE INDEX "sf_unit_businessId_name_key" ON "sf_unit"("businessId", "name");

-- CreateIndex
CREATE INDEX "sf_tax_rate_businessId_idx" ON "sf_tax_rate"("businessId");

-- CreateIndex
CREATE INDEX "sf_product_businessId_barcode_idx" ON "sf_product"("businessId", "barcode");

-- CreateIndex
CREATE INDEX "sf_product_businessId_name_idx" ON "sf_product"("businessId", "name");

-- CreateIndex
CREATE INDEX "sf_product_businessId_categoryId_idx" ON "sf_product"("businessId", "categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "sf_product_businessId_sku_key" ON "sf_product"("businessId", "sku");

-- CreateIndex
CREATE INDEX "sf_product_image_productId_idx" ON "sf_product_image"("productId");

-- CreateIndex
CREATE INDEX "sf_inventory_balance_locationId_idx" ON "sf_inventory_balance"("locationId");

-- CreateIndex
CREATE UNIQUE INDEX "sf_inventory_balance_productId_locationId_key" ON "sf_inventory_balance"("productId", "locationId");

-- CreateIndex
CREATE INDEX "sf_inventory_movement_productId_locationId_idx" ON "sf_inventory_movement"("productId", "locationId");

-- CreateIndex
CREATE INDEX "sf_inventory_movement_referenceType_referenceId_idx" ON "sf_inventory_movement"("referenceType", "referenceId");

-- CreateIndex
CREATE INDEX "sf_inventory_movement_createdAt_idx" ON "sf_inventory_movement"("createdAt");

-- CreateIndex
CREATE INDEX "sf_stock_adjustment_businessId_createdAt_idx" ON "sf_stock_adjustment"("businessId", "createdAt");

-- CreateIndex
CREATE INDEX "sf_stock_transfer_businessId_status_idx" ON "sf_stock_transfer"("businessId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "sf_stock_transfer_line_transferId_productId_key" ON "sf_stock_transfer_line"("transferId", "productId");

-- CreateIndex
CREATE INDEX "sf_customer_businessId_name_idx" ON "sf_customer"("businessId", "name");

-- CreateIndex
CREATE INDEX "sf_customer_businessId_mobile_idx" ON "sf_customer"("businessId", "mobile");

-- CreateIndex
CREATE INDEX "sf_customer_ledger_entry_customerId_createdAt_idx" ON "sf_customer_ledger_entry"("customerId", "createdAt");

-- CreateIndex
CREATE INDEX "sf_supplier_businessId_name_idx" ON "sf_supplier"("businessId", "name");

-- CreateIndex
CREATE INDEX "sf_supplier_businessId_mobile_idx" ON "sf_supplier"("businessId", "mobile");

-- CreateIndex
CREATE INDEX "sf_supplier_ledger_entry_supplierId_createdAt_idx" ON "sf_supplier_ledger_entry"("supplierId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "sf_sale_idempotencyKey_key" ON "sf_sale"("idempotencyKey");

-- CreateIndex
CREATE INDEX "sf_sale_businessId_createdAt_idx" ON "sf_sale"("businessId", "createdAt");

-- CreateIndex
CREATE INDEX "sf_sale_customerId_idx" ON "sf_sale"("customerId");

-- CreateIndex
CREATE INDEX "sf_sale_status_idx" ON "sf_sale"("status");

-- CreateIndex
CREATE INDEX "sf_sale_line_saleId_idx" ON "sf_sale_line"("saleId");

-- CreateIndex
CREATE INDEX "sf_sale_line_productId_idx" ON "sf_sale_line"("productId");

-- CreateIndex
CREATE UNIQUE INDEX "sf_invoice_saleId_key" ON "sf_invoice"("saleId");

-- CreateIndex
CREATE UNIQUE INDEX "sf_invoice_number_key" ON "sf_invoice"("number");

-- CreateIndex
CREATE INDEX "sf_invoice_businessId_issuedAt_idx" ON "sf_invoice"("businessId", "issuedAt");

-- CreateIndex
CREATE INDEX "sf_payment_businessId_receivedAt_idx" ON "sf_payment"("businessId", "receivedAt");

-- CreateIndex
CREATE INDEX "sf_payment_customerId_idx" ON "sf_payment"("customerId");

-- CreateIndex
CREATE UNIQUE INDEX "sf_payment_allocation_paymentId_saleId_key" ON "sf_payment_allocation"("paymentId", "saleId");

-- CreateIndex
CREATE UNIQUE INDEX "sf_purchase_idempotencyKey_key" ON "sf_purchase"("idempotencyKey");

-- CreateIndex
CREATE INDEX "sf_purchase_businessId_createdAt_idx" ON "sf_purchase"("businessId", "createdAt");

-- CreateIndex
CREATE INDEX "sf_purchase_supplierId_idx" ON "sf_purchase"("supplierId");

-- CreateIndex
CREATE INDEX "sf_purchase_status_idx" ON "sf_purchase"("status");

-- CreateIndex
CREATE INDEX "sf_purchase_line_purchaseId_idx" ON "sf_purchase_line"("purchaseId");

-- CreateIndex
CREATE INDEX "sf_purchase_line_productId_idx" ON "sf_purchase_line"("productId");

-- CreateIndex
CREATE INDEX "sf_purchase_payment_businessId_paidAt_idx" ON "sf_purchase_payment"("businessId", "paidAt");

-- CreateIndex
CREATE INDEX "sf_purchase_payment_purchaseId_idx" ON "sf_purchase_payment"("purchaseId");

-- CreateIndex
CREATE INDEX "sf_sales_return_businessId_createdAt_idx" ON "sf_sales_return"("businessId", "createdAt");

-- CreateIndex
CREATE INDEX "sf_sales_return_saleId_idx" ON "sf_sales_return"("saleId");

-- CreateIndex
CREATE UNIQUE INDEX "sf_sales_return_line_returnId_saleLineId_key" ON "sf_sales_return_line"("returnId", "saleLineId");

-- CreateIndex
CREATE INDEX "sf_purchase_return_businessId_createdAt_idx" ON "sf_purchase_return"("businessId", "createdAt");

-- CreateIndex
CREATE INDEX "sf_purchase_return_purchaseId_idx" ON "sf_purchase_return"("purchaseId");

-- CreateIndex
CREATE UNIQUE INDEX "sf_purchase_return_line_returnId_purchaseLineId_key" ON "sf_purchase_return_line"("returnId", "purchaseLineId");

-- CreateIndex
CREATE UNIQUE INDEX "sf_business_settings_businessId_key" ON "sf_business_settings"("businessId");

-- CreateIndex
CREATE UNIQUE INDEX "sf_invoice_series_businessId_name_key" ON "sf_invoice_series"("businessId", "name");

-- CreateIndex
CREATE INDEX "sf_notification_businessId_readAt_idx" ON "sf_notification"("businessId", "readAt");

-- CreateIndex
CREATE INDEX "sf_notification_userId_readAt_idx" ON "sf_notification"("userId", "readAt");

-- CreateIndex
CREATE INDEX "sf_audit_event_businessId_createdAt_idx" ON "sf_audit_event"("businessId", "createdAt");

-- CreateIndex
CREATE INDEX "sf_audit_event_entityType_entityId_idx" ON "sf_audit_event"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "sf_audit_event_userId_idx" ON "sf_audit_event"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "sf_system_setting_key_key" ON "sf_system_setting"("key");

-- CreateIndex
CREATE UNIQUE INDEX "sf_feature_flag_businessId_key_key" ON "sf_feature_flag"("businessId", "key");

-- CreateIndex
CREATE UNIQUE INDEX "sf_email_notification_setting_businessId_feature_key" ON "sf_email_notification_setting"("businessId", "feature");

-- CreateIndex
CREATE INDEX "sf_note_userId_idx" ON "sf_note"("userId");

-- CreateIndex
CREATE INDEX "sf_note_businessId_idx" ON "sf_note"("businessId");

-- AddForeignKey
ALTER TABLE "sf_user" ADD CONSTRAINT "sf_user_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "sf_business"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_user" ADD CONSTRAINT "sf_user_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "sf_role"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_role_permission" ADD CONSTRAINT "sf_role_permission_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "sf_role"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_session" ADD CONSTRAINT "sf_session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "sf_user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_location" ADD CONSTRAINT "sf_location_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "sf_business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_category" ADD CONSTRAINT "sf_category_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "sf_business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_category" ADD CONSTRAINT "sf_category_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "sf_category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_brand" ADD CONSTRAINT "sf_brand_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "sf_business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_unit" ADD CONSTRAINT "sf_unit_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "sf_business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_tax_rate" ADD CONSTRAINT "sf_tax_rate_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "sf_business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_product" ADD CONSTRAINT "sf_product_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "sf_business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_product" ADD CONSTRAINT "sf_product_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "sf_category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_product" ADD CONSTRAINT "sf_product_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "sf_brand"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_product" ADD CONSTRAINT "sf_product_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "sf_unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_product" ADD CONSTRAINT "sf_product_taxRateId_fkey" FOREIGN KEY ("taxRateId") REFERENCES "sf_tax_rate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_product_image" ADD CONSTRAINT "sf_product_image_productId_fkey" FOREIGN KEY ("productId") REFERENCES "sf_product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_inventory_balance" ADD CONSTRAINT "sf_inventory_balance_productId_fkey" FOREIGN KEY ("productId") REFERENCES "sf_product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_inventory_balance" ADD CONSTRAINT "sf_inventory_balance_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "sf_location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_inventory_movement" ADD CONSTRAINT "sf_inventory_movement_productId_fkey" FOREIGN KEY ("productId") REFERENCES "sf_product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_inventory_movement" ADD CONSTRAINT "sf_inventory_movement_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "sf_location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_inventory_movement" ADD CONSTRAINT "sf_inventory_movement_userId_fkey" FOREIGN KEY ("userId") REFERENCES "sf_user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_stock_adjustment" ADD CONSTRAINT "sf_stock_adjustment_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "sf_business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_stock_adjustment" ADD CONSTRAINT "sf_stock_adjustment_productId_fkey" FOREIGN KEY ("productId") REFERENCES "sf_product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_stock_adjustment" ADD CONSTRAINT "sf_stock_adjustment_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "sf_location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_stock_adjustment" ADD CONSTRAINT "sf_stock_adjustment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "sf_user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_stock_transfer" ADD CONSTRAINT "sf_stock_transfer_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "sf_business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_stock_transfer" ADD CONSTRAINT "sf_stock_transfer_fromLocationId_fkey" FOREIGN KEY ("fromLocationId") REFERENCES "sf_location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_stock_transfer" ADD CONSTRAINT "sf_stock_transfer_toLocationId_fkey" FOREIGN KEY ("toLocationId") REFERENCES "sf_location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_stock_transfer" ADD CONSTRAINT "sf_stock_transfer_userId_fkey" FOREIGN KEY ("userId") REFERENCES "sf_user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_stock_transfer_line" ADD CONSTRAINT "sf_stock_transfer_line_transferId_fkey" FOREIGN KEY ("transferId") REFERENCES "sf_stock_transfer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_stock_transfer_line" ADD CONSTRAINT "sf_stock_transfer_line_productId_fkey" FOREIGN KEY ("productId") REFERENCES "sf_product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_customer" ADD CONSTRAINT "sf_customer_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "sf_business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_customer_ledger_entry" ADD CONSTRAINT "sf_customer_ledger_entry_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "sf_customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_supplier" ADD CONSTRAINT "sf_supplier_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "sf_business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_supplier_ledger_entry" ADD CONSTRAINT "sf_supplier_ledger_entry_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "sf_supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_sale" ADD CONSTRAINT "sf_sale_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "sf_business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_sale" ADD CONSTRAINT "sf_sale_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "sf_location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_sale" ADD CONSTRAINT "sf_sale_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "sf_customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_sale" ADD CONSTRAINT "sf_sale_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "sf_user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_sale_line" ADD CONSTRAINT "sf_sale_line_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "sf_sale"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_sale_line" ADD CONSTRAINT "sf_sale_line_productId_fkey" FOREIGN KEY ("productId") REFERENCES "sf_product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_invoice" ADD CONSTRAINT "sf_invoice_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "sf_business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_invoice" ADD CONSTRAINT "sf_invoice_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "sf_sale"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_invoice" ADD CONSTRAINT "sf_invoice_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "sf_invoice_series"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_payment" ADD CONSTRAINT "sf_payment_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "sf_business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_payment" ADD CONSTRAINT "sf_payment_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "sf_sale"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_payment" ADD CONSTRAINT "sf_payment_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "sf_customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_payment" ADD CONSTRAINT "sf_payment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "sf_user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_payment_allocation" ADD CONSTRAINT "sf_payment_allocation_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "sf_payment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_payment_allocation" ADD CONSTRAINT "sf_payment_allocation_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "sf_sale"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_purchase" ADD CONSTRAINT "sf_purchase_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "sf_business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_purchase" ADD CONSTRAINT "sf_purchase_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "sf_location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_purchase" ADD CONSTRAINT "sf_purchase_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "sf_supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_purchase" ADD CONSTRAINT "sf_purchase_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "sf_user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_purchase_line" ADD CONSTRAINT "sf_purchase_line_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "sf_purchase"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_purchase_line" ADD CONSTRAINT "sf_purchase_line_productId_fkey" FOREIGN KEY ("productId") REFERENCES "sf_product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_purchase_payment" ADD CONSTRAINT "sf_purchase_payment_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "sf_business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_purchase_payment" ADD CONSTRAINT "sf_purchase_payment_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "sf_purchase"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_purchase_payment" ADD CONSTRAINT "sf_purchase_payment_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "sf_supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_purchase_payment" ADD CONSTRAINT "sf_purchase_payment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "sf_user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_sales_return" ADD CONSTRAINT "sf_sales_return_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "sf_business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_sales_return" ADD CONSTRAINT "sf_sales_return_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "sf_sale"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_sales_return" ADD CONSTRAINT "sf_sales_return_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "sf_customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_sales_return" ADD CONSTRAINT "sf_sales_return_userId_fkey" FOREIGN KEY ("userId") REFERENCES "sf_user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_sales_return_line" ADD CONSTRAINT "sf_sales_return_line_returnId_fkey" FOREIGN KEY ("returnId") REFERENCES "sf_sales_return"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_sales_return_line" ADD CONSTRAINT "sf_sales_return_line_saleLineId_fkey" FOREIGN KEY ("saleLineId") REFERENCES "sf_sale_line"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_sales_return_line" ADD CONSTRAINT "sf_sales_return_line_productId_fkey" FOREIGN KEY ("productId") REFERENCES "sf_product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_purchase_return" ADD CONSTRAINT "sf_purchase_return_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "sf_business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_purchase_return" ADD CONSTRAINT "sf_purchase_return_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "sf_purchase"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_purchase_return" ADD CONSTRAINT "sf_purchase_return_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "sf_supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_purchase_return" ADD CONSTRAINT "sf_purchase_return_userId_fkey" FOREIGN KEY ("userId") REFERENCES "sf_user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_purchase_return_line" ADD CONSTRAINT "sf_purchase_return_line_returnId_fkey" FOREIGN KEY ("returnId") REFERENCES "sf_purchase_return"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_purchase_return_line" ADD CONSTRAINT "sf_purchase_return_line_purchaseLineId_fkey" FOREIGN KEY ("purchaseLineId") REFERENCES "sf_purchase_line"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_purchase_return_line" ADD CONSTRAINT "sf_purchase_return_line_productId_fkey" FOREIGN KEY ("productId") REFERENCES "sf_product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_business_settings" ADD CONSTRAINT "sf_business_settings_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "sf_business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_invoice_series" ADD CONSTRAINT "sf_invoice_series_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "sf_business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_notification" ADD CONSTRAINT "sf_notification_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "sf_business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_notification" ADD CONSTRAINT "sf_notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "sf_user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_audit_event" ADD CONSTRAINT "sf_audit_event_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "sf_business"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_audit_event" ADD CONSTRAINT "sf_audit_event_userId_fkey" FOREIGN KEY ("userId") REFERENCES "sf_user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_file_asset" ADD CONSTRAINT "sf_file_asset_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "sf_business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_feature_flag" ADD CONSTRAINT "sf_feature_flag_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "sf_business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_email_notification_setting" ADD CONSTRAINT "sf_email_notification_setting_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "sf_business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sf_note" ADD CONSTRAINT "sf_note_userId_fkey" FOREIGN KEY ("userId") REFERENCES "sf_user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

