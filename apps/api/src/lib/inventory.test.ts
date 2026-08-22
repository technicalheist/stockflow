import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "./prisma.js";
import { resetDb, createBusinessFixture, createProduct, qty, type Fixture } from "../test/helpers.js";
import { applyMovement, getBalance } from "./inventory.js";
import { InsufficientStockError } from "./errors.js";

describe("applyMovement (inventory ledger)", () => {
  let fixture: Fixture;
  let productId: string;

  beforeAll(async () => {
    await resetDb();
    fixture = await createBusinessFixture();
    productId = (await createProduct({ businessId: fixture.businessId, unitId: fixture.unitId })).id;
  });

  beforeEach(async () => {
    await prisma.inventoryBalance.deleteMany();
    await prisma.inventoryMovement.deleteMany();
  });

  it("creates a balance on first inbound movement", async () => {
    await prisma.$transaction(async (tx) => {
      await applyMovement(tx, fixture.businessId, {
        productId,
        locationId: fixture.locationId,
        type: "opening_stock",
        quantityDelta: qty(10)
      });
    });
    expect(await getBalance(prisma, productId, fixture.locationId)).toBe(qty(10));
  });

  it("records immutable before/after balances on every movement", async () => {
    await prisma.$transaction(async (tx) => {
      await applyMovement(tx, fixture.businessId, {
        productId,
        locationId: fixture.locationId,
        type: "opening_stock",
        quantityDelta: qty(10)
      });
      await applyMovement(tx, fixture.businessId, {
        productId,
        locationId: fixture.locationId,
        type: "sale",
        quantityDelta: -qty(4)
      });
      await applyMovement(tx, fixture.businessId, {
        productId,
        locationId: fixture.locationId,
        type: "sales_return",
        quantityDelta: qty(1)
      });
    });

    const movements = await prisma.inventoryMovement.findMany({
      where: { productId, locationId: fixture.locationId },
      orderBy: { createdAt: "asc" }
    });
    expect(movements).toHaveLength(3);
    expect(movements[0]).toMatchObject({ balanceBefore: 0, balanceAfter: qty(10) });
    expect(movements[1]).toMatchObject({ balanceBefore: qty(10), balanceAfter: qty(6) });
    expect(movements[2]).toMatchObject({ balanceBefore: qty(6), balanceAfter: qty(7) });
    expect(await getBalance(prisma, productId, fixture.locationId)).toBe(qty(7));
  });

  it("rejects negative stock by default", async () => {
    await prisma.$transaction(async (tx) => {
      await applyMovement(tx, fixture.businessId, {
        productId,
        locationId: fixture.locationId,
        type: "opening_stock",
        quantityDelta: qty(2)
      });
      await expect(
        applyMovement(tx, fixture.businessId, {
          productId,
          locationId: fixture.locationId,
          type: "sale",
          quantityDelta: -qty(5)
        })
      ).rejects.toThrow(InsufficientStockError);
    });
    expect(await getBalance(prisma, productId, fixture.locationId)).toBe(qty(2));
  });

  it("cannot move stock out when no balance exists", async () => {
    await expect(
      prisma.$transaction(async (tx) => {
        await applyMovement(tx, fixture.businessId, {
          productId,
          locationId: fixture.locationId,
          type: "sale",
          quantityDelta: -qty(1)
        });
      })
    ).rejects.toThrow(InsufficientStockError);
  });

  it("allows negative stock when explicitly permitted", async () => {
    await prisma.$transaction(async (tx) => {
      await applyMovement(
        tx,
        fixture.businessId,
        {
          productId,
          locationId: fixture.locationId,
          type: "opening_stock",
          quantityDelta: qty(1)
        },
        { allowNegativeStock: true }
      );
      await applyMovement(
        tx,
        fixture.businessId,
        {
          productId,
          locationId: fixture.locationId,
          type: "sale",
          quantityDelta: -qty(3)
        },
        { allowNegativeStock: true }
      );
    });
    expect(await getBalance(prisma, productId, fixture.locationId)).toBe(-qty(2));
  });

  it("records reference documents on movements", async () => {
    await prisma.$transaction(async (tx) => {
      await applyMovement(tx, fixture.businessId, {
        productId,
        locationId: fixture.locationId,
        type: "purchase",
        quantityDelta: qty(5),
        referenceType: "purchase",
        referenceId: "pur-1",
        referenceNumber: "PO-1",
        userId: fixture.adminUserId
      });
    });
    const movement = await prisma.inventoryMovement.findFirst({ where: { productId } });
    expect(movement).toMatchObject({
      type: "purchase",
      referenceType: "purchase",
      referenceId: "pur-1",
      referenceNumber: "PO-1",
      userId: fixture.adminUserId
    });
  });
});