import { z } from "zod";
export declare const paginationSchema: z.ZodObject<{
    page: z.ZodDefault<z.ZodNumber>;
    pageSize: z.ZodDefault<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    page: number;
    pageSize: number;
}, {
    page?: number | undefined;
    pageSize?: number | undefined;
}>;
export declare const dateRangeSchema: z.ZodObject<{
    from: z.ZodOptional<z.ZodDate>;
    to: z.ZodOptional<z.ZodDate>;
}, "strip", z.ZodTypeAny, {
    from?: Date | undefined;
    to?: Date | undefined;
}, {
    from?: Date | undefined;
    to?: Date | undefined;
}>;
export declare const idParamSchema: z.ZodObject<{
    id: z.ZodString;
}, "strip", z.ZodTypeAny, {
    id: string;
}, {
    id: string;
}>;
export declare const moneySchema: z.ZodNumber;
export declare const signedMoneySchema: z.ZodNumber;
export declare const quantitySchema: z.ZodNumber;
export declare const loginSchema: z.ZodObject<{
    email: z.ZodString;
    password: z.ZodString;
}, "strip", z.ZodTypeAny, {
    email: string;
    password: string;
}, {
    email: string;
    password: string;
}>;
export declare const refreshSchema: z.ZodObject<{}, "strip", z.ZodTypeAny, {}, {}>;
export declare const changePasswordSchema: z.ZodObject<{
    currentPassword: z.ZodString;
    newPassword: z.ZodString;
}, "strip", z.ZodTypeAny, {
    currentPassword: string;
    newPassword: string;
}, {
    currentPassword: string;
    newPassword: string;
}>;
export declare const businessCreateSchema: z.ZodObject<{
    name: z.ZodString;
    address: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>;
    phone: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>;
    email: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>;
    gstin: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>;
    currency: z.ZodDefault<z.ZodString>;
    timezone: z.ZodDefault<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    currency: string;
    name: string;
    timezone: string;
    email?: string | undefined;
    address?: string | undefined;
    phone?: string | undefined;
    gstin?: string | undefined;
}, {
    name: string;
    currency?: string | undefined;
    email?: string | undefined;
    address?: string | undefined;
    phone?: string | undefined;
    gstin?: string | undefined;
    timezone?: string | undefined;
}>;
export declare const businessUpdateSchema: z.ZodObject<{
    name: z.ZodOptional<z.ZodString>;
    address: z.ZodOptional<z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>>;
    phone: z.ZodOptional<z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>>;
    email: z.ZodOptional<z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>>;
    gstin: z.ZodOptional<z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>>;
    currency: z.ZodOptional<z.ZodDefault<z.ZodString>>;
    timezone: z.ZodOptional<z.ZodDefault<z.ZodString>>;
}, "strip", z.ZodTypeAny, {
    currency?: string | undefined;
    email?: string | undefined;
    name?: string | undefined;
    address?: string | undefined;
    phone?: string | undefined;
    gstin?: string | undefined;
    timezone?: string | undefined;
}, {
    currency?: string | undefined;
    email?: string | undefined;
    name?: string | undefined;
    address?: string | undefined;
    phone?: string | undefined;
    gstin?: string | undefined;
    timezone?: string | undefined;
}>;
export declare const settingsUpdateSchema: z.ZodObject<{
    invoicePrefix: z.ZodOptional<z.ZodString>;
    invoiceFooter: z.ZodOptional<z.ZodString>;
    invoiceTerms: z.ZodOptional<z.ZodString>;
    defaultMinimumStock: z.ZodOptional<z.ZodNumber>;
    allowNegativeStock: z.ZodOptional<z.ZodBoolean>;
    taxInclusivePricing: z.ZodOptional<z.ZodBoolean>;
    defaultPaymentMethods: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
}, "strip", z.ZodTypeAny, {
    invoicePrefix?: string | undefined;
    invoiceFooter?: string | undefined;
    invoiceTerms?: string | undefined;
    defaultMinimumStock?: number | undefined;
    allowNegativeStock?: boolean | undefined;
    taxInclusivePricing?: boolean | undefined;
    defaultPaymentMethods?: string[] | undefined;
}, {
    invoicePrefix?: string | undefined;
    invoiceFooter?: string | undefined;
    invoiceTerms?: string | undefined;
    defaultMinimumStock?: number | undefined;
    allowNegativeStock?: boolean | undefined;
    taxInclusivePricing?: boolean | undefined;
    defaultPaymentMethods?: string[] | undefined;
}>;
export declare const locationCreateSchema: z.ZodObject<{
    name: z.ZodString;
    type: z.ZodEnum<["store", "warehouse"]>;
    address: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>;
    isDefault: z.ZodDefault<z.ZodBoolean>;
}, "strip", z.ZodTypeAny, {
    type: "store" | "warehouse";
    name: string;
    isDefault: boolean;
    address?: string | undefined;
}, {
    type: "store" | "warehouse";
    name: string;
    address?: string | undefined;
    isDefault?: boolean | undefined;
}>;
export declare const locationUpdateSchema: z.ZodObject<{
    name: z.ZodOptional<z.ZodString>;
    type: z.ZodOptional<z.ZodEnum<["store", "warehouse"]>>;
    address: z.ZodOptional<z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>>;
    isDefault: z.ZodOptional<z.ZodDefault<z.ZodBoolean>>;
}, "strip", z.ZodTypeAny, {
    type?: "store" | "warehouse" | undefined;
    name?: string | undefined;
    address?: string | undefined;
    isDefault?: boolean | undefined;
}, {
    type?: "store" | "warehouse" | undefined;
    name?: string | undefined;
    address?: string | undefined;
    isDefault?: boolean | undefined;
}>;
export declare const userCreateSchema: z.ZodObject<{
    name: z.ZodString;
    email: z.ZodString;
    password: z.ZodString;
    roleId: z.ZodString;
}, "strip", z.ZodTypeAny, {
    email: string;
    password: string;
    name: string;
    roleId: string;
}, {
    email: string;
    password: string;
    name: string;
    roleId: string;
}>;
export declare const userUpdateSchema: z.ZodObject<{
    name: z.ZodOptional<z.ZodString>;
    roleId: z.ZodOptional<z.ZodString>;
    active: z.ZodOptional<z.ZodBoolean>;
}, "strip", z.ZodTypeAny, {
    active?: boolean | undefined;
    name?: string | undefined;
    roleId?: string | undefined;
}, {
    active?: boolean | undefined;
    name?: string | undefined;
    roleId?: string | undefined;
}>;
export declare const roleCreateSchema: z.ZodObject<{
    name: z.ZodString;
    description: z.ZodOptional<z.ZodString>;
    permissions: z.ZodArray<z.ZodString, "many">;
}, "strip", z.ZodTypeAny, {
    name: string;
    permissions: string[];
    description?: string | undefined;
}, {
    name: string;
    permissions: string[];
    description?: string | undefined;
}>;
export declare const categorySchema: z.ZodObject<{
    name: z.ZodString;
    parentId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
}, "strip", z.ZodTypeAny, {
    name: string;
    parentId?: string | null | undefined;
}, {
    name: string;
    parentId?: string | null | undefined;
}>;
export declare const brandSchema: z.ZodObject<{
    name: z.ZodString;
}, "strip", z.ZodTypeAny, {
    name: string;
}, {
    name: string;
}>;
export declare const unitSchema: z.ZodObject<{
    name: z.ZodString;
    shortName: z.ZodString;
}, "strip", z.ZodTypeAny, {
    name: string;
    shortName: string;
}, {
    name: string;
    shortName: string;
}>;
export declare const taxRateSchema: z.ZodObject<{
    name: z.ZodString;
    rate: z.ZodNumber;
    type: z.ZodDefault<z.ZodEnum<["cgst_sgst", "igst", "none"]>>;
    isDefault: z.ZodDefault<z.ZodBoolean>;
}, "strip", z.ZodTypeAny, {
    type: "cgst_sgst" | "igst" | "none";
    name: string;
    isDefault: boolean;
    rate: number;
}, {
    name: string;
    rate: number;
    type?: "cgst_sgst" | "igst" | "none" | undefined;
    isDefault?: boolean | undefined;
}>;
export declare const productCreateSchema: z.ZodObject<{
    name: z.ZodString;
    sku: z.ZodString;
    productCode: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>;
    barcode: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>;
    categoryId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    brandId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    unitId: z.ZodString;
    purchasePrice: z.ZodDefault<z.ZodNumber>;
    sellingPrice: z.ZodDefault<z.ZodNumber>;
    mrp: z.ZodDefault<z.ZodNumber>;
    taxRateId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    hsnCode: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>;
    minimumStock: z.ZodDefault<z.ZodNumber>;
    openingStock: z.ZodDefault<z.ZodNumber>;
    description: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>;
    active: z.ZodDefault<z.ZodBoolean>;
}, "strip", z.ZodTypeAny, {
    active: boolean;
    name: string;
    sku: string;
    unitId: string;
    purchasePrice: number;
    sellingPrice: number;
    mrp: number;
    minimumStock: number;
    openingStock: number;
    description?: string | undefined;
    productCode?: string | undefined;
    barcode?: string | undefined;
    categoryId?: string | null | undefined;
    brandId?: string | null | undefined;
    taxRateId?: string | null | undefined;
    hsnCode?: string | undefined;
}, {
    name: string;
    sku: string;
    unitId: string;
    active?: boolean | undefined;
    description?: string | undefined;
    productCode?: string | undefined;
    barcode?: string | undefined;
    categoryId?: string | null | undefined;
    brandId?: string | null | undefined;
    purchasePrice?: number | undefined;
    sellingPrice?: number | undefined;
    mrp?: number | undefined;
    taxRateId?: string | null | undefined;
    hsnCode?: string | undefined;
    minimumStock?: number | undefined;
    openingStock?: number | undefined;
}>;
export declare const productUpdateSchema: z.ZodObject<{
    name: z.ZodOptional<z.ZodString>;
    sku: z.ZodOptional<z.ZodString>;
    productCode: z.ZodOptional<z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>>;
    barcode: z.ZodOptional<z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>>;
    categoryId: z.ZodOptional<z.ZodOptional<z.ZodNullable<z.ZodString>>>;
    brandId: z.ZodOptional<z.ZodOptional<z.ZodNullable<z.ZodString>>>;
    unitId: z.ZodOptional<z.ZodString>;
    purchasePrice: z.ZodOptional<z.ZodDefault<z.ZodNumber>>;
    sellingPrice: z.ZodOptional<z.ZodDefault<z.ZodNumber>>;
    mrp: z.ZodOptional<z.ZodDefault<z.ZodNumber>>;
    taxRateId: z.ZodOptional<z.ZodOptional<z.ZodNullable<z.ZodString>>>;
    hsnCode: z.ZodOptional<z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>>;
    minimumStock: z.ZodOptional<z.ZodDefault<z.ZodNumber>>;
    openingStock: z.ZodOptional<z.ZodDefault<z.ZodNumber>>;
    description: z.ZodOptional<z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>>;
    active: z.ZodOptional<z.ZodDefault<z.ZodBoolean>>;
}, "strip", z.ZodTypeAny, {
    active?: boolean | undefined;
    name?: string | undefined;
    description?: string | undefined;
    sku?: string | undefined;
    productCode?: string | undefined;
    barcode?: string | undefined;
    categoryId?: string | null | undefined;
    brandId?: string | null | undefined;
    unitId?: string | undefined;
    purchasePrice?: number | undefined;
    sellingPrice?: number | undefined;
    mrp?: number | undefined;
    taxRateId?: string | null | undefined;
    hsnCode?: string | undefined;
    minimumStock?: number | undefined;
    openingStock?: number | undefined;
}, {
    active?: boolean | undefined;
    name?: string | undefined;
    description?: string | undefined;
    sku?: string | undefined;
    productCode?: string | undefined;
    barcode?: string | undefined;
    categoryId?: string | null | undefined;
    brandId?: string | null | undefined;
    unitId?: string | undefined;
    purchasePrice?: number | undefined;
    sellingPrice?: number | undefined;
    mrp?: number | undefined;
    taxRateId?: string | null | undefined;
    hsnCode?: string | undefined;
    minimumStock?: number | undefined;
    openingStock?: number | undefined;
}>;
export declare const productBulkPriceSchema: z.ZodObject<{
    productIds: z.ZodArray<z.ZodString, "many">;
    sellingPrice: z.ZodOptional<z.ZodNumber>;
    purchasePrice: z.ZodOptional<z.ZodNumber>;
    mrp: z.ZodOptional<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    productIds: string[];
    purchasePrice?: number | undefined;
    sellingPrice?: number | undefined;
    mrp?: number | undefined;
}, {
    productIds: string[];
    purchasePrice?: number | undefined;
    sellingPrice?: number | undefined;
    mrp?: number | undefined;
}>;
export declare const customerCreateSchema: z.ZodObject<{
    name: z.ZodString;
    mobile: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>;
    email: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>;
    address: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>;
    gstin: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>;
    type: z.ZodDefault<z.ZodEnum<["retail", "wholesale", "distributor", "walk_in"]>>;
    creditLimit: z.ZodDefault<z.ZodNumber>;
    openingBalance: z.ZodDefault<z.ZodNumber>;
    active: z.ZodDefault<z.ZodBoolean>;
}, "strip", z.ZodTypeAny, {
    active: boolean;
    type: "retail" | "wholesale" | "distributor" | "walk_in";
    name: string;
    creditLimit: number;
    openingBalance: number;
    email?: string | undefined;
    address?: string | undefined;
    gstin?: string | undefined;
    mobile?: string | undefined;
}, {
    name: string;
    active?: boolean | undefined;
    type?: "retail" | "wholesale" | "distributor" | "walk_in" | undefined;
    email?: string | undefined;
    address?: string | undefined;
    gstin?: string | undefined;
    mobile?: string | undefined;
    creditLimit?: number | undefined;
    openingBalance?: number | undefined;
}>;
export declare const customerUpdateSchema: z.ZodObject<{
    name: z.ZodOptional<z.ZodString>;
    mobile: z.ZodOptional<z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>>;
    email: z.ZodOptional<z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>>;
    address: z.ZodOptional<z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>>;
    gstin: z.ZodOptional<z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>>;
    type: z.ZodOptional<z.ZodDefault<z.ZodEnum<["retail", "wholesale", "distributor", "walk_in"]>>>;
    creditLimit: z.ZodOptional<z.ZodDefault<z.ZodNumber>>;
    openingBalance: z.ZodOptional<z.ZodDefault<z.ZodNumber>>;
    active: z.ZodOptional<z.ZodDefault<z.ZodBoolean>>;
}, "strip", z.ZodTypeAny, {
    active?: boolean | undefined;
    type?: "retail" | "wholesale" | "distributor" | "walk_in" | undefined;
    email?: string | undefined;
    name?: string | undefined;
    address?: string | undefined;
    gstin?: string | undefined;
    mobile?: string | undefined;
    creditLimit?: number | undefined;
    openingBalance?: number | undefined;
}, {
    active?: boolean | undefined;
    type?: "retail" | "wholesale" | "distributor" | "walk_in" | undefined;
    email?: string | undefined;
    name?: string | undefined;
    address?: string | undefined;
    gstin?: string | undefined;
    mobile?: string | undefined;
    creditLimit?: number | undefined;
    openingBalance?: number | undefined;
}>;
export declare const supplierCreateSchema: z.ZodObject<{
    name: z.ZodString;
    contactPerson: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>;
    mobile: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>;
    email: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>;
    address: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>;
    gstin: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>;
    openingBalance: z.ZodDefault<z.ZodNumber>;
    active: z.ZodDefault<z.ZodBoolean>;
}, "strip", z.ZodTypeAny, {
    active: boolean;
    name: string;
    openingBalance: number;
    email?: string | undefined;
    address?: string | undefined;
    gstin?: string | undefined;
    mobile?: string | undefined;
    contactPerson?: string | undefined;
}, {
    name: string;
    active?: boolean | undefined;
    email?: string | undefined;
    address?: string | undefined;
    gstin?: string | undefined;
    mobile?: string | undefined;
    openingBalance?: number | undefined;
    contactPerson?: string | undefined;
}>;
export declare const supplierUpdateSchema: z.ZodObject<{
    name: z.ZodOptional<z.ZodString>;
    contactPerson: z.ZodOptional<z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>>;
    mobile: z.ZodOptional<z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>>;
    email: z.ZodOptional<z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>>;
    address: z.ZodOptional<z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>>;
    gstin: z.ZodOptional<z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>>;
    openingBalance: z.ZodOptional<z.ZodDefault<z.ZodNumber>>;
    active: z.ZodOptional<z.ZodDefault<z.ZodBoolean>>;
}, "strip", z.ZodTypeAny, {
    active?: boolean | undefined;
    email?: string | undefined;
    name?: string | undefined;
    address?: string | undefined;
    gstin?: string | undefined;
    mobile?: string | undefined;
    openingBalance?: number | undefined;
    contactPerson?: string | undefined;
}, {
    active?: boolean | undefined;
    email?: string | undefined;
    name?: string | undefined;
    address?: string | undefined;
    gstin?: string | undefined;
    mobile?: string | undefined;
    openingBalance?: number | undefined;
    contactPerson?: string | undefined;
}>;
export declare const stockAdjustmentSchema: z.ZodObject<{
    productId: z.ZodString;
    locationId: z.ZodString;
    type: z.ZodEnum<["adjustment", "damage", "expiry"]>;
    quantity: z.ZodNumber;
    direction: z.ZodEnum<["in", "out"]>;
    reason: z.ZodString;
}, "strip", z.ZodTypeAny, {
    type: "adjustment" | "damage" | "expiry";
    productId: string;
    locationId: string;
    quantity: number;
    direction: "in" | "out";
    reason: string;
}, {
    type: "adjustment" | "damage" | "expiry";
    productId: string;
    locationId: string;
    quantity: number;
    direction: "in" | "out";
    reason: string;
}>;
export declare const openingStockSchema: z.ZodObject<{
    productId: z.ZodString;
    locationId: z.ZodString;
    quantity: z.ZodNumber;
    unitCost: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
    reason: z.ZodDefault<z.ZodOptional<z.ZodString>>;
}, "strip", z.ZodTypeAny, {
    productId: string;
    locationId: string;
    quantity: number;
    reason: string;
    unitCost: number;
}, {
    productId: string;
    locationId: string;
    quantity: number;
    reason?: string | undefined;
    unitCost?: number | undefined;
}>;
export declare const stockTransferCreateSchema: z.ZodObject<{
    fromLocationId: z.ZodString;
    toLocationId: z.ZodString;
    lines: z.ZodArray<z.ZodObject<{
        productId: z.ZodString;
        quantity: z.ZodNumber;
    }, "strip", z.ZodTypeAny, {
        productId: string;
        quantity: number;
    }, {
        productId: string;
        quantity: number;
    }>, "many">;
    note: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>;
}, "strip", z.ZodTypeAny, {
    fromLocationId: string;
    toLocationId: string;
    lines: {
        productId: string;
        quantity: number;
    }[];
    note?: string | undefined;
}, {
    fromLocationId: string;
    toLocationId: string;
    lines: {
        productId: string;
        quantity: number;
    }[];
    note?: string | undefined;
}>;
export declare const saleLineInputSchema: z.ZodObject<{
    productId: z.ZodString;
    quantity: z.ZodNumber;
    sellingPrice: z.ZodOptional<z.ZodNumber>;
    discountPaise: z.ZodOptional<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    productId: string;
    quantity: number;
    sellingPrice?: number | undefined;
    discountPaise?: number | undefined;
}, {
    productId: string;
    quantity: number;
    sellingPrice?: number | undefined;
    discountPaise?: number | undefined;
}>;
export declare const saleCreateSchema: z.ZodObject<{
    customerId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    locationId: z.ZodString;
    lines: z.ZodArray<z.ZodObject<{
        productId: z.ZodString;
        quantity: z.ZodNumber;
        sellingPrice: z.ZodOptional<z.ZodNumber>;
        discountPaise: z.ZodOptional<z.ZodNumber>;
    }, "strip", z.ZodTypeAny, {
        productId: string;
        quantity: number;
        sellingPrice?: number | undefined;
        discountPaise?: number | undefined;
    }, {
        productId: string;
        quantity: number;
        sellingPrice?: number | undefined;
        discountPaise?: number | undefined;
    }>, "many">;
    discountPaise: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
    notes: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>;
    payments: z.ZodOptional<z.ZodArray<z.ZodObject<{
        method: z.ZodEnum<["cash", "card", "upi", "credit", "bank_transfer"]>;
        amountPaise: z.ZodNumber;
        reference: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>;
    }, "strip", z.ZodTypeAny, {
        method: "cash" | "card" | "upi" | "credit" | "bank_transfer";
        amountPaise: number;
        reference?: string | undefined;
    }, {
        method: "cash" | "card" | "upi" | "credit" | "bank_transfer";
        amountPaise: number;
        reference?: string | undefined;
    }>, "many">>;
}, "strip", z.ZodTypeAny, {
    locationId: string;
    lines: {
        productId: string;
        quantity: number;
        sellingPrice?: number | undefined;
        discountPaise?: number | undefined;
    }[];
    discountPaise: number;
    customerId?: string | null | undefined;
    notes?: string | undefined;
    payments?: {
        method: "cash" | "card" | "upi" | "credit" | "bank_transfer";
        amountPaise: number;
        reference?: string | undefined;
    }[] | undefined;
}, {
    locationId: string;
    lines: {
        productId: string;
        quantity: number;
        sellingPrice?: number | undefined;
        discountPaise?: number | undefined;
    }[];
    discountPaise?: number | undefined;
    customerId?: string | null | undefined;
    notes?: string | undefined;
    payments?: {
        method: "cash" | "card" | "upi" | "credit" | "bank_transfer";
        amountPaise: number;
        reference?: string | undefined;
    }[] | undefined;
}>;
export declare const saleCompleteSchema: z.ZodObject<{
    idempotencyKey: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    idempotencyKey?: string | undefined;
}, {
    idempotencyKey?: string | undefined;
}>;
export declare const saleCancelSchema: z.ZodObject<{
    reason: z.ZodString;
}, "strip", z.ZodTypeAny, {
    reason: string;
}, {
    reason: string;
}>;
export declare const paymentCreateSchema: z.ZodObject<{
    saleId: z.ZodOptional<z.ZodString>;
    customerId: z.ZodOptional<z.ZodString>;
    method: z.ZodEnum<["cash", "card", "upi", "credit", "bank_transfer"]>;
    amountPaise: z.ZodNumber;
    reference: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>;
}, "strip", z.ZodTypeAny, {
    method: "cash" | "card" | "upi" | "credit" | "bank_transfer";
    amountPaise: number;
    customerId?: string | undefined;
    reference?: string | undefined;
    saleId?: string | undefined;
}, {
    method: "cash" | "card" | "upi" | "credit" | "bank_transfer";
    amountPaise: number;
    customerId?: string | undefined;
    reference?: string | undefined;
    saleId?: string | undefined;
}>;
export declare const purchaseLineInputSchema: z.ZodObject<{
    productId: z.ZodString;
    quantity: z.ZodNumber;
    purchasePrice: z.ZodOptional<z.ZodNumber>;
    discountPaise: z.ZodOptional<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    productId: string;
    quantity: number;
    purchasePrice?: number | undefined;
    discountPaise?: number | undefined;
}, {
    productId: string;
    quantity: number;
    purchasePrice?: number | undefined;
    discountPaise?: number | undefined;
}>;
export declare const purchaseCreateSchema: z.ZodObject<{
    supplierId: z.ZodString;
    locationId: z.ZodString;
    lines: z.ZodArray<z.ZodObject<{
        productId: z.ZodString;
        quantity: z.ZodNumber;
        purchasePrice: z.ZodOptional<z.ZodNumber>;
        discountPaise: z.ZodOptional<z.ZodNumber>;
    }, "strip", z.ZodTypeAny, {
        productId: string;
        quantity: number;
        purchasePrice?: number | undefined;
        discountPaise?: number | undefined;
    }, {
        productId: string;
        quantity: number;
        purchasePrice?: number | undefined;
        discountPaise?: number | undefined;
    }>, "many">;
    discountPaise: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
    additionalChargesPaise: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
    notes: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>;
    payments: z.ZodOptional<z.ZodArray<z.ZodObject<{
        method: z.ZodEnum<["cash", "card", "upi", "credit", "bank_transfer"]>;
        amountPaise: z.ZodNumber;
        reference: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>;
    }, "strip", z.ZodTypeAny, {
        method: "cash" | "card" | "upi" | "credit" | "bank_transfer";
        amountPaise: number;
        reference?: string | undefined;
    }, {
        method: "cash" | "card" | "upi" | "credit" | "bank_transfer";
        amountPaise: number;
        reference?: string | undefined;
    }>, "many">>;
}, "strip", z.ZodTypeAny, {
    locationId: string;
    lines: {
        productId: string;
        quantity: number;
        purchasePrice?: number | undefined;
        discountPaise?: number | undefined;
    }[];
    discountPaise: number;
    supplierId: string;
    additionalChargesPaise: number;
    notes?: string | undefined;
    payments?: {
        method: "cash" | "card" | "upi" | "credit" | "bank_transfer";
        amountPaise: number;
        reference?: string | undefined;
    }[] | undefined;
}, {
    locationId: string;
    lines: {
        productId: string;
        quantity: number;
        purchasePrice?: number | undefined;
        discountPaise?: number | undefined;
    }[];
    supplierId: string;
    discountPaise?: number | undefined;
    notes?: string | undefined;
    payments?: {
        method: "cash" | "card" | "upi" | "credit" | "bank_transfer";
        amountPaise: number;
        reference?: string | undefined;
    }[] | undefined;
    additionalChargesPaise?: number | undefined;
}>;
export declare const purchaseCancelSchema: z.ZodObject<{
    reason: z.ZodString;
}, "strip", z.ZodTypeAny, {
    reason: string;
}, {
    reason: string;
}>;
export declare const salesReturnCreateSchema: z.ZodObject<{
    invoiceId: z.ZodString;
    lines: z.ZodArray<z.ZodObject<{
        saleLineId: z.ZodString;
        quantity: z.ZodNumber;
    }, "strip", z.ZodTypeAny, {
        quantity: number;
        saleLineId: string;
    }, {
        quantity: number;
        saleLineId: string;
    }>, "many">;
    refundMethod: z.ZodDefault<z.ZodEnum<["cash", "card", "upi", "credit", "bank_transfer"]>>;
    reason: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>;
}, "strip", z.ZodTypeAny, {
    lines: {
        quantity: number;
        saleLineId: string;
    }[];
    invoiceId: string;
    refundMethod: "cash" | "card" | "upi" | "credit" | "bank_transfer";
    reason?: string | undefined;
}, {
    lines: {
        quantity: number;
        saleLineId: string;
    }[];
    invoiceId: string;
    reason?: string | undefined;
    refundMethod?: "cash" | "card" | "upi" | "credit" | "bank_transfer" | undefined;
}>;
export declare const purchaseReturnCreateSchema: z.ZodObject<{
    purchaseId: z.ZodString;
    lines: z.ZodArray<z.ZodObject<{
        purchaseLineId: z.ZodString;
        quantity: z.ZodNumber;
    }, "strip", z.ZodTypeAny, {
        quantity: number;
        purchaseLineId: string;
    }, {
        quantity: number;
        purchaseLineId: string;
    }>, "many">;
    creditMethod: z.ZodDefault<z.ZodEnum<["cash", "card", "upi", "credit", "bank_transfer"]>>;
    reason: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>;
}, "strip", z.ZodTypeAny, {
    lines: {
        quantity: number;
        purchaseLineId: string;
    }[];
    purchaseId: string;
    creditMethod: "cash" | "card" | "upi" | "credit" | "bank_transfer";
    reason?: string | undefined;
}, {
    lines: {
        quantity: number;
        purchaseLineId: string;
    }[];
    purchaseId: string;
    reason?: string | undefined;
    creditMethod?: "cash" | "card" | "upi" | "credit" | "bank_transfer" | undefined;
}>;
export declare const reportQuerySchema: z.ZodObject<{
    from: z.ZodOptional<z.ZodDate>;
    to: z.ZodOptional<z.ZodDate>;
    productId: z.ZodOptional<z.ZodString>;
    categoryId: z.ZodOptional<z.ZodString>;
    customerId: z.ZodOptional<z.ZodString>;
    supplierId: z.ZodOptional<z.ZodString>;
    locationId: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    from?: Date | undefined;
    to?: Date | undefined;
    categoryId?: string | undefined;
    productId?: string | undefined;
    locationId?: string | undefined;
    customerId?: string | undefined;
    supplierId?: string | undefined;
}, {
    from?: Date | undefined;
    to?: Date | undefined;
    categoryId?: string | undefined;
    productId?: string | undefined;
    locationId?: string | undefined;
    customerId?: string | undefined;
    supplierId?: string | undefined;
}>;
export declare const inventoryReportQuerySchema: z.ZodObject<{
    status: z.ZodDefault<z.ZodEnum<["healthy", "low", "out_of_stock", "all"]>>;
    locationId: z.ZodOptional<z.ZodString>;
    categoryId: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    status: "healthy" | "low" | "out_of_stock" | "all";
    categoryId?: string | undefined;
    locationId?: string | undefined;
}, {
    status?: "healthy" | "low" | "out_of_stock" | "all" | undefined;
    categoryId?: string | undefined;
    locationId?: string | undefined;
}>;
export declare const auditQuerySchema: z.ZodObject<{
    from: z.ZodOptional<z.ZodDate>;
    to: z.ZodOptional<z.ZodDate>;
    userId: z.ZodOptional<z.ZodString>;
    entityType: z.ZodOptional<z.ZodString>;
    action: z.ZodOptional<z.ZodString>;
    page: z.ZodDefault<z.ZodNumber>;
    pageSize: z.ZodDefault<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    page: number;
    pageSize: number;
    from?: Date | undefined;
    to?: Date | undefined;
    userId?: string | undefined;
    entityType?: string | undefined;
    action?: string | undefined;
}, {
    page?: number | undefined;
    pageSize?: number | undefined;
    from?: Date | undefined;
    to?: Date | undefined;
    userId?: string | undefined;
    entityType?: string | undefined;
    action?: string | undefined;
}>;
//# sourceMappingURL=schemas.d.ts.map