import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../lib/prisma.js";
import {
  createBusinessFixture,
  createProduct,
  openStock,
  paise,
  qty,
  resetDb,
  type Fixture
} from "../../test/helpers.js";
import {
  adjustStock,
  dispatchTransfer,
  receiveTransfer,
  cancelTransfer,
  recordOpeningStock,
  stockStatus
} from "./service.js";
import { ConflictError, ValidationError } from "../../lib/errors.js";

describe("stockStatus", () => {
  it("classifies healthy, low and out-of-stock", () => {
    expect(stockStatus(qty(10), qty(5))).toBe("healthy");
    expect(stockStatus(qty(5), qty(5))).toBe("low");
    expect(stockStatus(qty(4), qty(5))).toBe("low");
    expect(stockStatus(0, qty(5))).toBe("out_of_stock");
    expect(stockStatus(0, 0)).toBe("out_of_stock");
  });
});

describe("adjustStock", () => {
  let fixture: Fixture;
  let product: { id: string };

  beforeAll(async () => {
    await resetDb();
    fixture = await createBusinessFixture();
    product = await createProduct({ businessId: fixture.businessId, unitId: fixture.unitId });
  });

  beforeEach(async () => {
    await prisma.inventoryBalance.deleteMany();
    await prisma.inventoryMovement.deleteMany();
    await prisma.stockAdjustment.deleteMany();
    await prisma.auditEvent.deleteMany();
    await prisma.notification.deleteMany();
  });

  it("increases stock with reason and audit", async () => {
    await adjustStock({
      businessId: fixture.businessId,
      productId: product.id,
      locationId: fixture.locationId,
      type: "adjustment",
      direction: "in",
      quantity: qty(10),
      reason: "Cycle count correction",
      userId: fixture.adminUserId
    });
    const balance = await prisma.inventoryBalance.findUnique({
      where: { productId_locationId: { productId: product.id, locationId: fixture.locationId } }
    });
    expect(balance!.quantity).toBe(qty(10));
    const movement = await prisma.inventoryMovement.findFirst({ where: { productId: product.id } });
    expect(movement!.type).toBe("adjustment");
    expect(movement!.reason).toBe("Cycle count correction");
    const audit = await prisma.auditEvent.findFirst({ where: { entityType: "inventory" } });
    expect(audit).not.toBeNull();
  });

  it("records damage as an outgoing movement", async () => {
    await openStock(product.id, fixture.locationId, qty(10), fixture.adminUserId);
    await adjustStock({
      businessId: fixture.businessId,
      productId: product.id,
      locationId: fixture.locationId,
      type: "damage",
      direction: "out",
      quantity: qty(2),
      reason: "Broken in storage",
      userId: fixture.adminUserId
    });
    const balance = await prisma.inventoryBalance.findUnique({
      where: { productId_locationId: { productId: product.id, locationId: fixture.locationId } }
    });
    expect(balance!.quantity).toBe(qty(8));
    const adjustment = await prisma.stockAdjustment.findFirst({ where: { productId: product.id } });
    expect(adjustment).toMatchObject({ type: "damage", direction: "out", quantity: qty(2) });
  });

  it("rejects adjustments that would go negative", async () => {
    await openStock(product.id, fixture.locationId, qty(1), fixture.adminUserId);
    await expect(
      adjustStock({
        businessId: fixture.businessId,
        productId: product.id,
        locationId: fixture.locationId,
        type: "adjustment",
        direction: "out",
        quantity: qty(99),
        reason: "over-adjust",
        userId: fixture.adminUserId
      })
    ).rejects.toThrow();
  });
});

describe("recordOpeningStock", () => {
  let fixture: Fixture;
  let product: { id: string };

  beforeAll(async () => {
    await resetDb();
    fixture = await createBusinessFixture();
    product = await createProduct({ businessId: fixture.businessId, unitId: fixture.unitId });
  });

  beforeEach(async () => {
    await prisma.inventoryBalance.deleteMany();
    await prisma.inventoryMovement.deleteMany();
  });

  it("records opening stock with unit cost", async () => {
    await recordOpeningStock({
      businessId: fixture.businessId,
      productId: product.id,
      locationId: fixture.locationId,
      quantity: qty(25),
      unitCost: paise(50),
      userId: fixture.adminUserId
    });
    const movement = await prisma.inventoryMovement.findFirst({ where: { productId: product.id } });
    expect(movement).toMatchObject({ type: "opening_stock", quantityDelta: qty(25), unitCostPaise: paise(50) });
  });

  it("rejects opening stock when balance already exists", async () => {
    await openStock(product.id, fixture.locationId, qty(5), fixture.adminUserId);
    await expect(
      recordOpeningStock({
        businessId: fixture.businessId,
        productId: product.id,
        locationId: fixture.locationId,
        quantity: qty(5),
        userId: fixture.adminUserId
      })
    ).rejects.toThrow(ConflictError);
  });
});

describe("stock transfers", () => {
  let fixture: Fixture;
  let warehouseId: string;
  let product: { id: string };

  beforeAll(async () => {
    await resetDb();
    fixture = await createBusinessFixture();
    const warehouse = await prisma.location.create({
      data: {
        businessId: fixture.businessId,
        name: "Warehouse",
        type: "warehouse"
      }
    });
    warehouseId = warehouse.id;
    product = await createProduct({ businessId: fixture.businessId, unitId: fixture.unitId });
  });

  beforeEach(async () => {
    await prisma.stockTransfer.deleteMany();
    await prisma.inventoryBalance.deleteMany();
    await prisma.inventoryMovement.deleteMany();
  });

  it("dispatches stock out and receives it in, preserving total", async () => {
    await openStock(product.id, fixture.locationId, qty(50), fixture.adminUserId);

    const transfer = await dispatchTransfer({
      businessId: fixture.businessId,
      fromLocationId: fixture.locationId,
      toLocationId: warehouseId,
      lines: [{ productId: product.id, quantity: qty(20) }],
      userId: fixture.adminUserId
    });
    expect(transfer.status).toBe("dispatched");

    const fromBalance = await prisma.inventoryBalance.findUnique({
      where: { productId_locationId: { productId: product.id, locationId: fixture.locationId } }
    });
    expect(fromBalance!.quantity).toBe(qty(30));

    await receiveTransfer(transfer.id, fixture.businessId, fixture.adminUserId);
    const toBalance = await prisma.inventoryBalance.findUnique({
      where: { productId_locationId: { productId: product.id, locationId: warehouseId } }
    });
    expect(toBalance!.quantity).toBe(qty(20));

    // Total preserved: 30 + 20 = 50
    const movements = await prisma.inventoryMovement.findMany({
      where: { referenceType: "stock_transfer", referenceId: transfer.id }
    });
    expect(movements).toHaveLength(2);
    expect(movements.find((m) => m.type === "transfer_out")!.quantityDelta).toBe(-qty(20));
    expect(movements.find((m) => m.type === "transfer_in")!.quantityDelta).toBe(qty(20));
  });

  it("rejects transfers without stock", async () => {
    await expect(
      dispatchTransfer({
        businessId: fixture.businessId,
        fromLocationId: fixture.locationId,
        toLocationId: warehouseId,
        lines: [{ productId: product.id, quantity: qty(5) }],
        userId: fixture.adminUserId
      })
    ).rejects.toThrow();
  });

  it("rejects same-location transfers", async () => {
    await expect(
      dispatchTransfer({
        businessId: fixture.businessId,
        fromLocationId: fixture.locationId,
        toLocationId: fixture.locationId,
        lines: [{ productId: product.id, quantity: qty(5) }],
        userId: fixture.adminUserId
      })
    ).rejects.toThrow(ValidationError);
  });

  it("cancels a dispatched transfer and restores stock", async () => {
    await openStock(product.id, fixture.locationId, qty(50), fixture.adminUserId);
    const transfer = await dispatchTransfer({
      businessId: fixture.businessId,
      fromLocationId: fixture.locationId,
      toLocationId: warehouseId,
      lines: [{ productId: product.id, quantity: qty(10) }],
      userId: fixture.adminUserId
    });
    await cancelTransfer(transfer.id, fixture.businessId, "Changed mind", fixture.adminUserId);
    const balance = await prisma.inventoryBalance.findUnique({
      where: { productId_locationId: { productId: product.id, locationId: fixture.locationId } }
    });
    expect(balance!.quantity).toBe(qty(50));
  });
});