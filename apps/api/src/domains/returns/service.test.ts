import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../lib/prisma.js";
import {
  createBusinessFixture,
  createCustomer,
  createProduct,
  createSupplier,
  openStock,
  paise,
  qty,
  resetDb,
  type Fixture
} from "../../test/helpers.js";
import { completeSale } from "./../sales/service.js";
import { completePurchase } from "./../purchases/service.js";
import { createSalesReturn, createPurchaseReturn } from "./service.js";
import { ValidationError } from "../../lib/errors.js";

describe("createSalesReturn", () => {
  let fixture: Fixture;
  let customerId: string;
  let product: { id: string };

  beforeAll(async () => {
    await resetDb();
    fixture = await createBusinessFixture();
    customerId = (await createCustomer({ businessId: fixture.businessId })).id;
    product = await createProduct({
      businessId: fixture.businessId,
      unitId: fixture.unitId,
      taxRateId: fixture.tax18Id,
      sellingPrice: paise(100)
    });
  });

  beforeEach(async () => {
    await prisma.salesReturnLine.deleteMany();
    await prisma.salesReturn.deleteMany();
    await prisma.payment.deleteMany();
    await prisma.saleLine.deleteMany();
    await prisma.sale.deleteMany();
    await prisma.invoice.deleteMany();
    await prisma.inventoryMovement.deleteMany();
    await prisma.inventoryBalance.deleteMany();
    await prisma.customerLedgerEntry.deleteMany();
    await prisma.auditEvent.deleteMany();
    await prisma.invoiceSeries.updateMany({ data: { nextNumber: 1 } });
  });

  it("increases inventory, refunds customer balance, marks sale returned", async () => {
    await openStock(product.id, fixture.locationId, qty(20), fixture.adminUserId);
    const sale = await completeSale({
      businessId: fixture.businessId,
      locationId: fixture.locationId,
      customerId,
      lines: [{ productId: product.id, quantity: qty(4) }],
      payments: [{ method: "cash", amountPaise: paise(400) }],
      userId: fixture.adminUserId
    });
    const saleLine = sale!.lines[0]!;

    const result = await createSalesReturn({
      businessId: fixture.businessId,
      invoiceId: sale!.invoice!.id,
      lines: [{ saleLineId: saleLine.id, quantity: qty(1) }],
      refundMethod: "credit",
      reason: "Damaged item",
      userId: fixture.adminUserId
    });
    expect(result.status).toBe("completed");
    expect(result.refundAmountPaise).toBe(paise(100));

    // Inventory increased
    const balance = await prisma.inventoryBalance.findUnique({
      where: { productId_locationId: { productId: product.id, locationId: fixture.locationId } }
    });
    expect(balance!.quantity).toBe(qty(17));

    // Sale partially returned
    const updated = await prisma.sale.findUnique({ where: { id: sale!.id } });
    expect(updated!.status).toBe("partially_returned");
    const line = await prisma.saleLine.findUnique({ where: { id: saleLine.id } });
    expect(line!.returnedQuantity).toBe(qty(1));

    // Customer balance reduced by refund
    const ledger = await prisma.customerLedgerEntry.findMany({
      where: { customerId },
      orderBy: { createdAt: "asc" }
    });
    expect(ledger[ledger.length - 1]!.amountPaise).toBe(-paise(100));

    // Movement recorded
    const movement = await prisma.inventoryMovement.findFirst({
      where: { referenceType: "sales_return", referenceId: result.id }
    });
    expect(movement).toMatchObject({ type: "sales_return", quantityDelta: qty(1) });

    // Audit
    const audit = await prisma.auditEvent.findFirst({
      where: { entityType: "sales_return", entityId: result.id }
    });
    expect(audit!.action).toBe("return");
  });

  it("enforces return quantity eligibility (cannot exceed net quantity)", async () => {
    await openStock(product.id, fixture.locationId, qty(20), fixture.adminUserId);
    const sale = await completeSale({
      businessId: fixture.businessId,
      locationId: fixture.locationId,
      customerId,
      lines: [{ productId: product.id, quantity: qty(3) }],
      userId: fixture.adminUserId
    });
    const saleLine = sale!.lines[0]!;

    await createSalesReturn({
      businessId: fixture.businessId,
      invoiceId: sale!.invoice!.id,
      lines: [{ saleLineId: saleLine.id, quantity: qty(3) }],
      userId: fixture.adminUserId
    });
    await expect(
      createSalesReturn({
        businessId: fixture.businessId,
        invoiceId: sale!.invoice!.id,
        lines: [{ saleLineId: saleLine.id, quantity: qty(1) }],
        userId: fixture.adminUserId
      })
    ).rejects.toThrow(ValidationError);
  });

  it("rejects returns for unknown invoices", async () => {
    await expect(
      createSalesReturn({
        businessId: fixture.businessId,
        invoiceId: "nope",
        lines: [{ saleLineId: "x", quantity: qty(1) }],
        userId: fixture.adminUserId
      })
    ).rejects.toThrow();
  });
});

describe("createPurchaseReturn", () => {
  let fixture: Fixture;
  let supplierId: string;
  let product: { id: string };

  beforeAll(async () => {
    await resetDb();
    fixture = await createBusinessFixture();
    supplierId = (await createSupplier({ businessId: fixture.businessId })).id;
    product = await createProduct({
      businessId: fixture.businessId,
      unitId: fixture.unitId,
      purchasePrice: paise(60)
    });
  });

  beforeEach(async () => {
    await prisma.purchaseReturnLine.deleteMany();
    await prisma.purchaseReturn.deleteMany();
    await prisma.purchasePayment.deleteMany();
    await prisma.purchaseLine.deleteMany();
    await prisma.purchase.deleteMany();
    await prisma.inventoryMovement.deleteMany();
    await prisma.inventoryBalance.deleteMany();
    await prisma.supplierLedgerEntry.deleteMany();
    await prisma.auditEvent.deleteMany();
  });

  it("reduces inventory, credits supplier, marks purchase returned", async () => {
    const purchase = await completePurchase({
      businessId: fixture.businessId,
      locationId: fixture.locationId,
      supplierId,
      lines: [{ productId: product.id, quantity: qty(10) }],
      userId: fixture.adminUserId
    });
    const purchaseLine = purchase!.lines[0]!;

    const result = await createPurchaseReturn({
      businessId: fixture.businessId,
      purchaseId: purchase!.id,
      lines: [{ purchaseLineId: purchaseLine.id, quantity: qty(2) }],
      reason: "Defective",
      userId: fixture.adminUserId
    });
    expect(result.creditAmountPaise).toBe(paise(120));

    const balance = await prisma.inventoryBalance.findUnique({
      where: { productId_locationId: { productId: product.id, locationId: fixture.locationId } }
    });
    expect(balance!.quantity).toBe(qty(8));

    const updated = await prisma.purchase.findUnique({ where: { id: purchase!.id } });
    expect(updated!.status).toBe("partially_returned");

    const ledger = await prisma.supplierLedgerEntry.findMany({
      where: { supplierId },
      orderBy: { createdAt: "asc" }
    });
    expect(ledger[ledger.length - 1]!.amountPaise).toBe(-paise(120));
    expect(ledger[ledger.length - 1]!.balanceAfter).toBe(paise(480));

    const movement = await prisma.inventoryMovement.findFirst({
      where: { referenceType: "purchase_return", referenceId: result.id }
    });
    expect(movement!.quantityDelta).toBe(-qty(2));
  });

  it("enforces return quantity eligibility", async () => {
    const purchase = await completePurchase({
      businessId: fixture.businessId,
      locationId: fixture.locationId,
      supplierId,
      lines: [{ productId: product.id, quantity: qty(5) }],
      userId: fixture.adminUserId
    });
    const purchaseLine = purchase!.lines[0]!;
    await expect(
      createPurchaseReturn({
        businessId: fixture.businessId,
        purchaseId: purchase!.id,
        lines: [{ purchaseLineId: purchaseLine.id, quantity: qty(6) }],
        userId: fixture.adminUserId
      })
    ).rejects.toThrow(ValidationError);
  });
});