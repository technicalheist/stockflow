import { z } from "zod";
// ---------------------------------------------------------------------------
// Shared API contract schemas. The API validates requests with these; the web
// app reuses them for form validation. Client sends intent, never totals.
// ---------------------------------------------------------------------------
export const paginationSchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20)
});
export const dateRangeSchema = z.object({
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional()
});
export const idParamSchema = z.object({ id: z.string().min(1) });
export const moneySchema = z.coerce.number().int().min(0);
export const signedMoneySchema = z.coerce.number().int();
export const quantitySchema = z.coerce.number().int().min(1);
// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------
export const loginSchema = z.object({
    email: z.string().trim().email(),
    password: z.string().min(1)
});
export const refreshSchema = z.object({});
export const changePasswordSchema = z.object({
    currentPassword: z.string().min(1),
    newPassword: z.string().min(8, "Password must be at least 8 characters")
});
// ---------------------------------------------------------------------------
// Business & settings
// ---------------------------------------------------------------------------
export const businessCreateSchema = z.object({
    name: z.string().trim().min(1).max(200),
    address: z.string().trim().max(500).optional().or(z.literal("")),
    phone: z.string().trim().max(30).optional().or(z.literal("")),
    email: z.string().trim().email().optional().or(z.literal("")),
    gstin: z.string().trim().max(20).optional().or(z.literal("")),
    currency: z.string().trim().max(10).default("INR"),
    timezone: z.string().trim().max(50).default("Asia/Kolkata")
});
export const businessUpdateSchema = businessCreateSchema.partial();
export const settingsUpdateSchema = z.object({
    invoicePrefix: z.string().trim().max(20).optional(),
    invoiceFooter: z.string().trim().max(500).optional(),
    invoiceTerms: z.string().trim().max(1000).optional(),
    defaultMinimumStock: z.coerce.number().min(0).optional(),
    allowNegativeStock: z.boolean().optional(),
    taxInclusivePricing: z.boolean().optional(),
    defaultPaymentMethods: z.array(z.string()).optional()
});
export const locationCreateSchema = z.object({
    name: z.string().trim().min(1).max(200),
    type: z.enum(["store", "warehouse"]),
    address: z.string().trim().max(500).optional().or(z.literal("")),
    isDefault: z.boolean().default(false)
});
export const locationUpdateSchema = locationCreateSchema.partial();
// ---------------------------------------------------------------------------
// Users & roles
// ---------------------------------------------------------------------------
export const userCreateSchema = z.object({
    name: z.string().trim().min(1).max(200),
    email: z.string().trim().email(),
    password: z.string().min(8, "Password must be at least 8 characters"),
    roleId: z.string().min(1)
});
export const userUpdateSchema = z.object({
    name: z.string().trim().min(1).max(200).optional(),
    roleId: z.string().min(1).optional(),
    active: z.boolean().optional()
});
export const roleCreateSchema = z.object({
    name: z.string().trim().min(1).max(100),
    description: z.string().trim().max(500).optional(),
    permissions: z.array(z.string())
});
// ---------------------------------------------------------------------------
// Catalog
// ---------------------------------------------------------------------------
export const categorySchema = z.object({
    name: z.string().trim().min(1).max(200),
    parentId: z.string().min(1).nullable().optional()
});
export const brandSchema = z.object({
    name: z.string().trim().min(1).max(200)
});
export const unitSchema = z.object({
    name: z.string().trim().min(1).max(50),
    shortName: z.string().trim().min(1).max(10)
});
export const taxRateSchema = z.object({
    name: z.string().trim().min(1).max(100),
    rate: z.coerce.number().min(0).max(100),
    type: z.enum(["cgst_sgst", "igst", "none"]).default("cgst_sgst"),
    isDefault: z.boolean().default(false)
});
export const productCreateSchema = z.object({
    name: z.string().trim().min(1).max(300),
    sku: z.string().trim().min(1).max(100),
    productCode: z.string().trim().max(100).optional().or(z.literal("")),
    barcode: z.string().trim().max(100).optional().or(z.literal("")),
    categoryId: z.string().min(1).nullable().optional(),
    brandId: z.string().min(1).nullable().optional(),
    unitId: z.string().min(1),
    purchasePrice: moneySchema.default(0),
    sellingPrice: moneySchema.default(0),
    mrp: moneySchema.default(0),
    taxRateId: z.string().min(1).nullable().optional(),
    hsnCode: z.string().trim().max(20).optional().or(z.literal("")),
    minimumStock: z.coerce.number().min(0).default(0),
    openingStock: z.coerce.number().min(0).default(0),
    description: z.string().trim().max(2000).optional().or(z.literal("")),
    active: z.boolean().default(true)
});
export const productUpdateSchema = productCreateSchema.partial();
export const productBulkPriceSchema = z.object({
    productIds: z.array(z.string().min(1)).min(1),
    sellingPrice: moneySchema.optional(),
    purchasePrice: moneySchema.optional(),
    mrp: moneySchema.optional()
});
// ---------------------------------------------------------------------------
// Contacts
// ---------------------------------------------------------------------------
export const customerCreateSchema = z.object({
    name: z.string().trim().min(1).max(200),
    mobile: z.string().trim().max(20).optional().or(z.literal("")),
    email: z.string().trim().email().optional().or(z.literal("")),
    address: z.string().trim().max(500).optional().or(z.literal("")),
    gstin: z.string().trim().max(20).optional().or(z.literal("")),
    type: z.enum(["retail", "wholesale", "distributor", "walk_in"]).default("retail"),
    creditLimit: moneySchema.default(0),
    openingBalance: signedMoneySchema.default(0),
    active: z.boolean().default(true)
});
export const customerUpdateSchema = customerCreateSchema.partial();
export const supplierCreateSchema = z.object({
    name: z.string().trim().min(1).max(200),
    contactPerson: z.string().trim().max(200).optional().or(z.literal("")),
    mobile: z.string().trim().max(20).optional().or(z.literal("")),
    email: z.string().trim().email().optional().or(z.literal("")),
    address: z.string().trim().max(500).optional().or(z.literal("")),
    gstin: z.string().trim().max(20).optional().or(z.literal("")),
    openingBalance: signedMoneySchema.default(0),
    active: z.boolean().default(true)
});
export const supplierUpdateSchema = supplierCreateSchema.partial();
// ---------------------------------------------------------------------------
// Inventory
// ---------------------------------------------------------------------------
export const stockAdjustmentSchema = z.object({
    productId: z.string().min(1),
    locationId: z.string().min(1),
    type: z.enum(["adjustment", "damage", "expiry"]),
    quantity: z.coerce.number().min(1),
    direction: z.enum(["in", "out"]),
    reason: z.string().trim().min(1).max(500)
});
export const openingStockSchema = z.object({
    productId: z.string().min(1),
    locationId: z.string().min(1),
    quantity: z.coerce.number().min(1),
    unitCost: moneySchema.optional().default(0),
    reason: z.string().trim().max(500).optional().default("Opening stock")
});
export const stockTransferCreateSchema = z.object({
    fromLocationId: z.string().min(1),
    toLocationId: z.string().min(1),
    lines: z
        .array(z.object({
        productId: z.string().min(1),
        quantity: z.coerce.number().min(1)
    }))
        .min(1),
    note: z.string().trim().max(500).optional().or(z.literal(""))
});
// ---------------------------------------------------------------------------
// Sales
// ---------------------------------------------------------------------------
export const saleLineInputSchema = z.object({
    productId: z.string().min(1),
    quantity: z.coerce.number().min(1),
    sellingPrice: moneySchema.optional(),
    discountPaise: moneySchema.optional()
});
export const saleCreateSchema = z.object({
    customerId: z.string().min(1).nullable().optional(),
    locationId: z.string().min(1),
    lines: z.array(saleLineInputSchema).min(1),
    discountPaise: moneySchema.optional().default(0),
    notes: z.string().trim().max(1000).optional().or(z.literal("")),
    payments: z
        .array(z.object({
        method: z.enum(["cash", "card", "upi", "credit", "bank_transfer"]),
        amountPaise: z.coerce.number().int().min(0),
        reference: z.string().trim().max(100).optional().or(z.literal(""))
    }))
        .optional()
});
export const saleCompleteSchema = z.object({
    idempotencyKey: z.string().trim().min(1).max(100).optional()
});
export const saleCancelSchema = z.object({
    reason: z.string().trim().min(1).max(500)
});
export const paymentCreateSchema = z.object({
    saleId: z.string().min(1).optional(),
    customerId: z.string().min(1).optional(),
    method: z.enum(["cash", "card", "upi", "credit", "bank_transfer"]),
    amountPaise: z.coerce.number().int().min(1),
    reference: z.string().trim().max(100).optional().or(z.literal(""))
});
// ---------------------------------------------------------------------------
// Purchases
// ---------------------------------------------------------------------------
export const purchaseLineInputSchema = z.object({
    productId: z.string().min(1),
    quantity: z.coerce.number().min(1),
    purchasePrice: moneySchema.optional(),
    discountPaise: moneySchema.optional()
});
export const purchaseCreateSchema = z.object({
    supplierId: z.string().min(1),
    locationId: z.string().min(1),
    lines: z.array(purchaseLineInputSchema).min(1),
    discountPaise: moneySchema.optional().default(0),
    additionalChargesPaise: moneySchema.optional().default(0),
    notes: z.string().trim().max(1000).optional().or(z.literal("")),
    payments: z
        .array(z.object({
        method: z.enum(["cash", "card", "upi", "credit", "bank_transfer"]),
        amountPaise: z.coerce.number().int().min(0),
        reference: z.string().trim().max(100).optional().or(z.literal(""))
    }))
        .optional()
});
export const purchaseCancelSchema = z.object({
    reason: z.string().trim().min(1).max(500)
});
// ---------------------------------------------------------------------------
// Returns
// ---------------------------------------------------------------------------
export const salesReturnCreateSchema = z.object({
    invoiceId: z.string().min(1),
    lines: z
        .array(z.object({
        saleLineId: z.string().min(1),
        quantity: z.coerce.number().min(1)
    }))
        .min(1),
    refundMethod: z.enum(["cash", "card", "upi", "credit", "bank_transfer"]).default("credit"),
    reason: z.string().trim().max(500).optional().or(z.literal(""))
});
export const purchaseReturnCreateSchema = z.object({
    purchaseId: z.string().min(1),
    lines: z
        .array(z.object({
        purchaseLineId: z.string().min(1),
        quantity: z.coerce.number().min(1)
    }))
        .min(1),
    creditMethod: z.enum(["cash", "card", "upi", "credit", "bank_transfer"]).default("credit"),
    reason: z.string().trim().max(500).optional().or(z.literal(""))
});
// ---------------------------------------------------------------------------
// Reports & dashboard
// ---------------------------------------------------------------------------
export const reportQuerySchema = z.object({
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
    productId: z.string().optional(),
    categoryId: z.string().optional(),
    customerId: z.string().optional(),
    supplierId: z.string().optional(),
    locationId: z.string().optional()
});
export const inventoryReportQuerySchema = z.object({
    status: z.enum(["healthy", "low", "out_of_stock", "all"]).default("all"),
    locationId: z.string().optional(),
    categoryId: z.string().optional()
});
// ---------------------------------------------------------------------------
// Audit & notifications
// ---------------------------------------------------------------------------
export const auditQuerySchema = z.object({
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
    userId: z.string().optional(),
    entityType: z.string().optional(),
    action: z.string().optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20)
});
//# sourceMappingURL=schemas.js.map