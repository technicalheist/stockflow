import { prisma } from "../lib/prisma.js";

const TABLES = [
  "AuditEvent",
  "Notification",
  "PaymentAllocation",
  "Payment",
  "Invoice",
  "SalesReturnLine",
  "SalesReturn",
  "PurchaseReturnLine",
  "PurchaseReturn",
  "PurchasePayment",
  "SaleLine",
  "Sale",
  "PurchaseLine",
  "Purchase",
  "StockTransferLine",
  "StockTransfer",
  "StockAdjustment",
  "InventoryMovement",
  "InventoryBalance",
  "CustomerLedgerEntry",
  "SupplierLedgerEntry",
  "Customer",
  "Supplier",
  "ProductImage",
  "Product",
  "TaxRate",
  "Unit",
  "Brand",
  "Category",
  "InvoiceSeries",
  "BusinessSettings",
  "Location",
  "Session",
  "RolePermission",
  "User",
  "Role",
  "Business"
];

export async function resetDb(): Promise<void> {
  const tableList = TABLES.map((t) => `"${t}"`).join(", ");
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${tableList} CASCADE`);
}

export interface Fixture {
  businessId: string;
  locationId: string;
  adminUserId: string;
  billingUserId: string;
  inventoryUserId: string;
  tax18Id: string;
  tax5Id: string;
  unitId: string;
}

/** Full business fixture with roles, users, location, master data. */
export async function createBusinessFixture(): Promise<Fixture> {
  const business = await prisma.business.create({
    data: {
      name: "Test Business",
      gstin: "29TEST1234F1Z5"
    }
  });
  const location = await prisma.location.create({
    data: { businessId: business.id, name: "Main Store", type: "store", isDefault: true }
  });
  await prisma.businessSettings.create({
    data: { businessId: business.id, invoicePrefix: "INV" }
  });
  const series = await prisma.invoiceSeries.create({
    data: { businessId: business.id, name: "default", prefix: "INV", nextNumber: 1, padding: 5 }
  });
  void series;

  const roles = await Promise.all([
    createRole("Administrator", ["dashboard:view", "products:view", "products:create", "products:update", "products:price", "products:delete", "products:import", "products:export", "inventory:view", "inventory:adjust", "inventory:receive", "inventory:transfer", "customers:view", "customers:create", "customers:update", "suppliers:view", "suppliers:create", "suppliers:update", "sales:view", "sales:create", "sales:cancel", "sales:returns", "invoices:view", "invoices:print", "invoices:cancel", "purchases:view", "purchases:create", "purchases:cancel", "purchases:returns", "payments:create", "payments:view", "reports:view", "reports:export", "users:view", "users:manage", "roles:view", "roles:manage", "business:settings", "business:manage", "locations:view", "locations:manage", "audit:view", "notifications:view", "tax:manage", "data:export"]),
    createRole("Billing Staff", ["dashboard:view", "products:view", "customers:view", "customers:create", "sales:view", "sales:create", "invoices:view", "invoices:print", "payments:create", "payments:view", "notifications:view", "data:export"]),
    createRole("Inventory Staff", ["dashboard:view", "products:view", "inventory:view", "inventory:adjust", "inventory:receive", "inventory:transfer", "inventory:movements:view", "locations:view", "notifications:view"])
  ]);

  const adminUserId = await createUser(business.id, "Admin", "admin@test.local", roles[0]!.id);
  const billingUserId = await createUser(business.id, "Billing", "billing@test.local", roles[1]!.id);
  const inventoryUserId = await createUser(business.id, "Inventory", "inventory@test.local", roles[2]!.id);

  const unit = await prisma.unit.create({
    data: { businessId: business.id, name: "piece", shortName: "pc" }
  });
  const tax18 = await prisma.taxRate.create({
    data: { businessId: business.id, name: "GST 18%", rate: 18, type: "cgst_sgst", isDefault: true }
  });
  const tax5 = await prisma.taxRate.create({
    data: { businessId: business.id, name: "GST 5%", rate: 5, type: "cgst_sgst" }
  });

  return {
    businessId: business.id,
    locationId: location.id,
    adminUserId,
    billingUserId,
    inventoryUserId,
    tax18Id: tax18.id,
    tax5Id: tax5.id,
    unitId: unit.id
  };
}

async function createRole(name: string, permissions: string[]) {
  return prisma.role.create({
    data: {
      name,
      isSystem: false,
      permissions: { create: permissions.map((p) => ({ permission: p })) }
    }
  });
}

async function createUser(businessId: string, name: string, email: string, roleId: string) {
  const user = await prisma.user.create({
    data: {
      businessId,
      name,
      email,
      passwordHash: "unused",
      roleId
    }
  });
  return user.id;
}

export async function createProduct(input: {
  businessId: string;
  unitId: string;
  taxRateId?: string | null;
  brandId?: string | null;
  categoryId?: string | null;
  name?: string;
  sku?: string;
  sellingPrice?: number;
  purchasePrice?: number;
  minimumStock?: number;
  active?: boolean;
}) {
  return prisma.product.create({
    data: {
      businessId: input.businessId,
      name: input.name ?? "Product " + Math.random().toString(36).slice(2, 8),
      sku: input.sku ?? "SKU" + Math.random().toString(36).slice(2, 10),
      unitId: input.unitId,
      taxRateId: input.taxRateId ?? null,
      brandId: input.brandId ?? null,
      categoryId: input.categoryId ?? null,
      sellingPrice: input.sellingPrice ?? 10000,
      purchasePrice: input.purchasePrice ?? 7000,
      minimumStock: input.minimumStock ?? 0,
      active: input.active ?? true
    }
  });
}

/** Open stock for a product at a location (direct DB, used by tests). */
export async function openStock(
  productId: string,
  locationId: string,
  quantity: number,
  userId?: string | null
) {
  await prisma.inventoryBalance.create({
    data: { productId, locationId, quantity }
  });
  await prisma.inventoryMovement.create({
    data: {
      productId,
      locationId,
      type: "opening_stock",
      quantityDelta: quantity,
      balanceBefore: 0,
      balanceAfter: quantity,
      userId: userId ?? null,
      reason: "test opening"
    }
  });
}

export async function createCustomer(input: { businessId: string; name?: string; mobile?: string; openingBalance?: number }) {
  const customer = await prisma.customer.create({
    data: {
      businessId: input.businessId,
      name: input.name ?? "Customer " + Math.random().toString(36).slice(2, 8),
      mobile: input.mobile ?? null,
      openingBalance: input.openingBalance ?? 0
    }
  });
  if (input.openingBalance) {
    await prisma.customerLedgerEntry.create({
      data: {
        customerId: customer.id,
        type: "opening_balance",
        amountPaise: input.openingBalance,
        balanceAfter: input.openingBalance,
        note: "opening"
      }
    });
  }
  return customer;
}

export async function createSupplier(input: { businessId: string; name?: string; openingBalance?: number }) {
  const supplier = await prisma.supplier.create({
    data: {
      businessId: input.businessId,
      name: input.name ?? "Supplier " + Math.random().toString(36).slice(2, 8),
      openingBalance: input.openingBalance ?? 0
    }
  });
  if (input.openingBalance) {
    await prisma.supplierLedgerEntry.create({
      data: {
        supplierId: supplier.id,
        type: "opening_balance",
        amountPaise: input.openingBalance,
        balanceAfter: input.openingBalance,
        note: "opening"
      }
    });
  }
  return supplier;
}

export function paise(rupees: number): number {
  return Math.round(rupees * 100);
}

export function qty(units: number): number {
  return Math.round(units * 10000);
}