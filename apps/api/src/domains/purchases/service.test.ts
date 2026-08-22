import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../lib/prisma.js";
import {
  createBusinessFixture,
  createProduct,
  createSupplier,
  paise,
  qty,
  resetDb,
  type Fixture
} from "../../test/helpers.js";
import { completePurchase, cancelPurchase, addPaymentToPurchase } from "./service.js";
import { ValidationError } from "../../lib/errors.js";

describe("completePurchase (inbound stock)", () => {
  let fixture: Fixture;
  let supplierId: string;
  let product: { id: string };

  beforeAll(async () => {
    await resetDb();
    fixture = await createBusinessFixture();
    supplierId = (await createSupplier({ businessId: fixture.businessId, name: "Wholesale Co" })).id;
    product = await createProduct({
      businessId: fixture.businessId,
      unitId: fixture.unitId,
      taxRateId: fixture.tax18Id,
      sellingPrice: paise(100),
      purchasePrice: paise(60)
    });
  });

  beforeEach(async () => {
    await prisma.purchasePayment.deleteMany();
    await prisma.purchaseLine.deleteMany();
    await prisma.purchasePayment.deleteMany();
    await prisma.purchaseLine.deleteMany();
    await prisma.purchase.deleteMany();
    await prisma.inventoryMovement.deleteMany();
    await prisma.inventoryBalance.deleteMany();
    await prisma.supplierLedgerEntry.deleteMany();
    await prisma.auditEvent.deleteMany();
    await prisma.notification.deleteMany();
  });

  it("increases stock, records supplier ledger, payment and audit once", async () => {
    const purchase = await completePurchase({
      businessId: fixture.businessId,
      locationId: fixture.locationId,
      supplierId,
      lines: [{ productId: product.id, quantity: qty(10) }],
      payments: [{ method: "bank_transfer", amountPaise: paise(600) }],
      userId: fixture.adminUserId
    });

    expect(purchase!.status).toBe("completed");
    expect(purchase!.totalPaise).toBe(paise(600));
    expect(purchase!.amountPaidPaise).toBe(paise(600));
    expect(purchase!.amountDuePaise).toBe(0);

    const balance = await prisma.inventoryBalance.findUnique({
      where: { productId_locationId: { productId: product.id, locationId: fixture.locationId } }
    });
    expect(balance!.quantity).toBe(qty(10));

    const movements = await prisma.inventoryMovement.findMany({
      where: { referenceType: "purchase", referenceId: purchase!.id }
    });
    expect(movements).toHaveLength(1);
    expect(movements[0]).toMatchObject({ type: "purchase", quantityDelta: qty(10), unitCostPaise: paise(60) });

    const ledger = await prisma.supplierLedgerEntry.findMany({
      where: { supplierId },
      orderBy: { createdAt: "asc" }
    });
    expect(ledger.map((e) => e.amountPaise)).toEqual([paise(600), -paise(600)]);
    expect(ledger[ledger.length - 1]!.balanceAfter).toBe(0);

    const payment = await prisma.purchasePayment.findFirst({ where: { purchaseId: purchase!.id } });
    expect(payment).toMatchObject({ method: "bank_transfer", amountPaise: paise(600) });

    const audit = await prisma.auditEvent.findFirst({ where: { entityType: "purchase", entityId: purchase!.id } });
    expect(audit!.action).toBe("complete");
  });

  it("records due amount for partial payments", async () => {
    const purchase = await completePurchase({
      businessId: fixture.businessId,
      locationId: fixture.locationId,
      supplierId,
      lines: [{ productId: product.id, quantity: qty(10) }],
      payments: [{ method: "cash", amountPaise: paise(200) }],
      userId: fixture.adminUserId
    });
    expect(purchase!.amountDuePaise).toBe(paise(400));
  });

  it("is idempotent for duplicate submissions", async () => {
    const input = {
      businessId: fixture.businessId,
      locationId: fixture.locationId,
      supplierId,
      lines: [{ productId: product.id, quantity: qty(5) }],
      idempotencyKey: "purchase-dup-1",
      userId: fixture.adminUserId
    };
    const first = await completePurchase(input);
    const second = await completePurchase(input);
    expect(second!.id).toBe(first!.id);
    expect(await prisma.purchase.count()).toBe(1);
    expect(await prisma.inventoryMovement.count({ where: { type: "purchase" } })).toBe(1);
  });

  it("rejects payments exceeding purchase total", async () => {
    await expect(
      completePurchase({
        businessId: fixture.businessId,
        locationId: fixture.locationId,
        supplierId,
        lines: [{ productId: product.id, quantity: qty(10) }],
        payments: [{ method: "cash", amountPaise: paise(9999) }],
        userId: fixture.adminUserId
      })
    ).rejects.toThrow(ValidationError);
  });
});

describe("cancelPurchase", () => {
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
    await prisma.purchasePayment.deleteMany();
    await prisma.purchaseLine.deleteMany();
    await prisma.purchase.deleteMany();
    await prisma.inventoryMovement.deleteMany();
    await prisma.inventoryBalance.deleteMany();
    await prisma.supplierLedgerEntry.deleteMany();
    await prisma.auditEvent.deleteMany();
  });

  it("removes stock, reverses supplier balance, writes audit", async () => {
    const purchase = await completePurchase({
      businessId: fixture.businessId,
      locationId: fixture.locationId,
      supplierId,
      lines: [{ productId: product.id, quantity: qty(10) }],
      userId: fixture.adminUserId
    });
    const result = await cancelPurchase(purchase!.id, fixture.businessId, "Wrong goods", fixture.adminUserId);
    expect(result.cancelled).toBe(true);

    const balance = await prisma.inventoryBalance.findUnique({
      where: { productId_locationId: { productId: product.id, locationId: fixture.locationId } }
    });
    expect(balance!.quantity).toBe(0);

    const ledger = await prisma.supplierLedgerEntry.findMany({
      where: { supplierId },
      orderBy: { createdAt: "asc" }
    });
    expect(ledger[ledger.length - 1]!.balanceAfter).toBe(0);

    const audit = await prisma.auditEvent.findFirst({
      where: { entityType: "purchase", entityId: purchase!.id, action: "cancel" }
    });
    expect(audit).not.toBeNull();
  });

  it("rejects double cancellation", async () => {
    const purchase = await completePurchase({
      businessId: fixture.businessId,
      locationId: fixture.locationId,
      supplierId,
      lines: [{ productId: product.id, quantity: qty(1) }],
      userId: fixture.adminUserId
    });
    await cancelPurchase(purchase!.id, fixture.businessId, "reason", fixture.adminUserId);
    await expect(
      cancelPurchase(purchase!.id, fixture.businessId, "again", fixture.adminUserId)
    ).rejects.toThrow();
  });
});

describe("addPaymentToPurchase", () => {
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
    await prisma.purchase.deleteMany();
    await prisma.inventoryMovement.deleteMany();
    await prisma.inventoryBalance.deleteMany();
    await prisma.supplierLedgerEntry.deleteMany();
  });

  it("records a payment and reduces payable", async () => {
    const purchase = await completePurchase({
      businessId: fixture.businessId,
      locationId: fixture.locationId,
      supplierId,
      lines: [{ productId: product.id, quantity: qty(10) }],
      userId: fixture.adminUserId
    });
    expect(purchase!.amountDuePaise).toBe(paise(600));
    await addPaymentToPurchase(purchase!.id, fixture.businessId, { method: "upi", amountPaise: paise(600) }, fixture.adminUserId);
    const updated = await prisma.purchase.findUnique({ where: { id: purchase!.id } });
    expect(updated!.amountDuePaise).toBe(0);
  });
});