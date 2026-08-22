import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../lib/prisma.js";
import {
  createBusinessFixture,
  createCustomer,
  createProduct,
  openStock,
  paise,
  qty,
  resetDb,
  type Fixture
} from "../../test/helpers.js";
import { completeSale, cancelSale, addPaymentToSale } from "./service.js";
import { InsufficientStockError, ValidationError } from "../../lib/errors.js";

describe("completeSale (atomic billing)", () => {
  let fixture: Fixture;
  let customerId: string;
  let productA: { id: string };
  let productB: { id: string };

  beforeAll(async () => {
    await resetDb();
    fixture = await createBusinessFixture();
    customerId = (await createCustomer({ businessId: fixture.businessId, name: "Retail Customer" })).id;
    productA = await createProduct({
      businessId: fixture.businessId,
      unitId: fixture.unitId,
      taxRateId: fixture.tax18Id,
      name: "Widget A",
      sellingPrice: paise(100),
      purchasePrice: paise(60)
    });
    productB = await createProduct({
      businessId: fixture.businessId,
      unitId: fixture.unitId,
      taxRateId: fixture.tax5Id,
      name: "Widget B",
      sellingPrice: paise(50),
      purchasePrice: paise(30)
    });
  });

  beforeEach(async () => {
    await prisma.payment.deleteMany();
    await prisma.saleLine.deleteMany();
    await prisma.payment.deleteMany();
    await prisma.saleLine.deleteMany();
    await prisma.sale.deleteMany();
    await prisma.invoice.deleteMany();
    await prisma.inventoryMovement.deleteMany();
    await prisma.inventoryBalance.deleteMany();
    await prisma.customerLedgerEntry.deleteMany();
    await prisma.auditEvent.deleteMany();
    await prisma.notification.deleteMany();
    await prisma.invoiceSeries.updateMany({ data: { nextNumber: 1 } });
  });

  it("creates invoice, reduces stock exactly once, records payment and ledger", async () => {
    await openStock(productA.id, fixture.locationId, qty(50), fixture.adminUserId);
    await openStock(productB.id, fixture.locationId, qty(50), fixture.adminUserId);

    const sale = await completeSale({
      businessId: fixture.businessId,
      locationId: fixture.locationId,
      customerId,
      lines: [
        { productId: productA.id, quantity: qty(2) },
        { productId: productB.id, quantity: qty(1) }
      ],
      payments: [{ method: "cash", amountPaise: paise(250) }],
      userId: fixture.adminUserId
    });

    expect(sale!.status).toBe("completed");
    expect(sale!.invoice).not.toBeNull();
    expect(sale!.invoice!.number).toBe("INV-00001");

    // Server-computed totals: 2×₹100 + 1×₹50 = ₹250 (tax-inclusive)
    expect(sale!.totalPaise).toBe(paise(250));
    // Inclusive GST: 18% of 20000 = 3051, 5% of 5000 = 238
    expect(sale!.taxPaise).toBe(3051 + 238);
    expect(sale!.amountPaidPaise).toBe(paise(250));
    expect(sale!.amountDuePaise).toBe(0);

    // Stock reduced exactly once per line
    expect((await prisma.inventoryBalance.findUnique({
      where: { productId_locationId: { productId: productA.id, locationId: fixture.locationId } }
    }))!.quantity).toBe(qty(48));
    expect((await prisma.inventoryBalance.findUnique({
      where: { productId_locationId: { productId: productB.id, locationId: fixture.locationId } }
    }))!.quantity).toBe(qty(49));

    // Immutable movements with reference
    const movements = await prisma.inventoryMovement.findMany({
      where: { referenceType: "sale", referenceId: sale!.id }
    });
    expect(movements).toHaveLength(2);
    expect(movements.every((m) => m.type === "sale" && m.quantityDelta < 0)).toBe(true);

    // Customer ledger: +total (receivable) then -payment
    const ledger = await prisma.customerLedgerEntry.findMany({
      where: { customerId },
      orderBy: { createdAt: "asc" }
    });
    expect(ledger.map((e) => e.amountPaise)).toEqual([paise(250), -paise(250)]);
    expect(ledger[0]!.balanceAfter).toBe(paise(250));
    expect(ledger[1]!.balanceAfter).toBe(0);

    // Payment + audit + notification
    const payment = await prisma.payment.findFirst({ where: { saleId: sale!.id } });
    expect(payment).toMatchObject({ method: "cash", amountPaise: paise(250) });
    const audit = await prisma.auditEvent.findFirst({ where: { entityType: "sale", entityId: sale!.id } });
    expect(audit).not.toBeNull();
    expect(audit!.action).toBe("complete");
    const notification = await prisma.notification.findFirst({ where: { entityId: sale!.id } });
    expect(notification!.type).toBe("sale_completed");
  });

  it("records due amount for partial payments", async () => {
    await openStock(productA.id, fixture.locationId, qty(10), fixture.adminUserId);
    const sale = await completeSale({
      businessId: fixture.businessId,
      locationId: fixture.locationId,
      customerId,
      lines: [{ productId: productA.id, quantity: qty(1) }],
      payments: [{ method: "cash", amountPaise: paise(40) }],
      userId: fixture.adminUserId
    });
    expect(sale!.amountPaidPaise).toBe(paise(40));
    expect(sale!.amountDuePaise).toBe(paise(60));
  });

  it("is idempotent for duplicate submissions", async () => {
    await openStock(productA.id, fixture.locationId, qty(10), fixture.adminUserId);
    const input = {
      businessId: fixture.businessId,
      locationId: fixture.locationId,
      customerId,
      lines: [{ productId: productA.id, quantity: qty(1) }],
      idempotencyKey: "sale-duplicate-key-1",
      userId: fixture.adminUserId
    };
    const first = await completeSale(input);
    const second = await completeSale(input);
    expect(second!.id).toBe(first!.id);
    expect(await prisma.sale.count()).toBe(1);
    expect(await prisma.inventoryMovement.count({ where: { type: "sale" } })).toBe(1);
  });

  it("rejects sales exceeding available stock", async () => {
    await openStock(productA.id, fixture.locationId, qty(3), fixture.adminUserId);
    await expect(
      completeSale({
        businessId: fixture.businessId,
        locationId: fixture.locationId,
        customerId,
        lines: [{ productId: productA.id, quantity: qty(5) }],
        userId: fixture.adminUserId
      })
    ).rejects.toThrow(InsufficientStockError);
    expect(await prisma.sale.count()).toBe(0);
  });

  it("rejects payments exceeding the invoice total", async () => {
    await openStock(productA.id, fixture.locationId, qty(10), fixture.adminUserId);
    await expect(
      completeSale({
        businessId: fixture.businessId,
        locationId: fixture.locationId,
        customerId,
        lines: [{ productId: productA.id, quantity: qty(1) }],
        payments: [{ method: "cash", amountPaise: paise(999) }],
        userId: fixture.adminUserId
      })
    ).rejects.toThrow(ValidationError);
  });

  it("handles walk-in sales without a customer", async () => {
    await openStock(productA.id, fixture.locationId, qty(10), fixture.adminUserId);
    const sale = await completeSale({
      businessId: fixture.businessId,
      locationId: fixture.locationId,
      lines: [{ productId: productA.id, quantity: qty(1) }],
      userId: fixture.adminUserId
    });
    expect(sale!.customerId).toBeNull();
    expect(sale!.invoice!.number).toBe("INV-00001");
  });

  it("rejects unknown products", async () => {
    await expect(
      completeSale({
        businessId: fixture.businessId,
        locationId: fixture.locationId,
        lines: [{ productId: "does-not-exist", quantity: qty(1) }],
        userId: fixture.adminUserId
      })
    ).rejects.toThrow();
  });
});

describe("cancelSale", () => {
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
    await prisma.payment.deleteMany();
    await prisma.saleLine.deleteMany();
    await prisma.sale.deleteMany();
    await prisma.invoice.deleteMany();
    await prisma.inventoryMovement.deleteMany();
    await prisma.inventoryBalance.deleteMany();
    await prisma.customerLedgerEntry.deleteMany();
    await prisma.auditEvent.deleteMany();
    await prisma.notification.deleteMany();
    await prisma.invoiceSeries.updateMany({ data: { nextNumber: 1 } });
  });

  it("restores stock, cancels invoice, reverses ledger, writes audit", async () => {
    await openStock(product.id, fixture.locationId, qty(20), fixture.adminUserId);
    const sale = await completeSale({
      businessId: fixture.businessId,
      locationId: fixture.locationId,
      customerId,
      lines: [{ productId: product.id, quantity: qty(5) }],
      payments: [{ method: "upi", amountPaise: paise(500) }],
      userId: fixture.adminUserId
    });

    const result = await cancelSale(sale!.id, fixture.businessId, "Customer returned item", fixture.adminUserId);
    expect(result.cancelled).toBe(true);

    // Stock restored
    const balance = await prisma.inventoryBalance.findUnique({
      where: { productId_locationId: { productId: product.id, locationId: fixture.locationId } }
    });
    expect(balance!.quantity).toBe(qty(20));

    // Invoice cancelled
    const invoice = await prisma.invoice.findUnique({ where: { id: sale!.invoice!.id } });
    expect(invoice!.status).toBe("cancelled");

    // Sale status
    const updated = await prisma.sale.findUnique({ where: { id: sale!.id } });
    expect(updated!.status).toBe("cancelled");
    expect(updated!.cancelledReason).toBe("Customer returned item");

    // Customer ledger fully reversed
    const ledger = await prisma.customerLedgerEntry.findMany({
      where: { customerId },
      orderBy: { createdAt: "asc" }
    });
    const finalBalance = ledger[ledger.length - 1]!.balanceAfter;
    expect(finalBalance).toBe(0);

    // Payment marked refunded
    const payment = await prisma.payment.findFirst({ where: { saleId: sale!.id } });
    expect(payment!.status).toBe("refunded");

    // Audit recorded
    const audit = await prisma.auditEvent.findFirst({
      where: { entityType: "sale", entityId: sale!.id, action: "cancel" }
    });
    expect(audit).not.toBeNull();
  });

  it("rejects cancelling an already-cancelled sale", async () => {
    await openStock(product.id, fixture.locationId, qty(20), fixture.adminUserId);
    const sale = await completeSale({
      businessId: fixture.businessId,
      locationId: fixture.locationId,
      lines: [{ productId: product.id, quantity: qty(1) }],
      userId: fixture.adminUserId
    });
    await cancelSale(sale!.id, fixture.businessId, "reason", fixture.adminUserId);
    await expect(cancelSale(sale!.id, fixture.businessId, "again", fixture.adminUserId)).rejects.toThrow();
  });
});

describe("addPaymentToSale", () => {
  let fixture: Fixture;
  let product: { id: string };

  beforeAll(async () => {
    await resetDb();
    fixture = await createBusinessFixture();
    product = await createProduct({
      businessId: fixture.businessId,
      unitId: fixture.unitId,
      sellingPrice: paise(100)
    });
  });

  beforeEach(async () => {
    await prisma.payment.deleteMany();
    await prisma.saleLine.deleteMany();
    await prisma.sale.deleteMany();
    await prisma.invoice.deleteMany();
    await prisma.inventoryMovement.deleteMany();
    await prisma.inventoryBalance.deleteMany();
    await prisma.invoiceSeries.updateMany({ data: { nextNumber: 1 } });
  });

  it("records an additional payment and reduces the due amount", async () => {
    await openStock(product.id, fixture.locationId, qty(10), fixture.adminUserId);
    const sale = await completeSale({
      businessId: fixture.businessId,
      locationId: fixture.locationId,
      lines: [{ productId: product.id, quantity: qty(2) }],
      payments: [{ method: "cash", amountPaise: paise(50) }],
      userId: fixture.adminUserId
    });
    expect(sale!.amountDuePaise).toBe(paise(150));

    await addPaymentToSale(sale!.id, fixture.businessId, { method: "card", amountPaise: paise(150) }, fixture.adminUserId);
    const updated = await prisma.sale.findUnique({ where: { id: sale!.id } });
    expect(updated!.amountDuePaise).toBe(0);
    expect(updated!.amountPaidPaise).toBe(paise(200));
    const payments = await prisma.payment.findMany({ where: { saleId: sale!.id } });
    expect(payments).toHaveLength(2);
  });

  it("rejects payments exceeding the due amount", async () => {
    await openStock(product.id, fixture.locationId, qty(10), fixture.adminUserId);
    const sale = await completeSale({
      businessId: fixture.businessId,
      locationId: fixture.locationId,
      lines: [{ productId: product.id, quantity: qty(1) }],
      payments: [{ method: "cash", amountPaise: paise(100) }],
      userId: fixture.adminUserId
    });
    await expect(
      addPaymentToSale(sale!.id, fixture.businessId, { method: "cash", amountPaise: paise(1) }, fixture.adminUserId)
    ).rejects.toThrow(ValidationError);
  });
});