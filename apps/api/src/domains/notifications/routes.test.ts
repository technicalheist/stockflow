import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import type { Express } from "express";
import { createApp } from "../../index.js";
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
import { completeSale } from "../sales/service.js";

describe("notification visibility", () => {
  let app: Express;
  let fixture: Fixture;
  let billingCookies: string;
  let inventoryCookies: string;

  beforeAll(async () => {
    await resetDb();
    app = createApp();
    fixture = await createBusinessFixture();
    const { hashPassword } = await import("../../lib/auth.js");
    await prisma.user.update({
      where: { id: fixture.billingUserId },
      data: { passwordHash: await hashPassword("password123") }
    });
    await prisma.user.update({
      where: { id: fixture.inventoryUserId },
      data: { passwordHash: await hashPassword("password123") }
    });

    const billingLogin = await request(app).post("/api/auth/login").send({
      email: (await prisma.user.findUnique({ where: { id: fixture.billingUserId } }))!.email,
      password: "password123"
    });
    billingCookies = (billingLogin.headers["set-cookie"] as unknown as string[]).join("; ");

    const inventoryLogin = await request(app).post("/api/auth/login").send({
      email: (await prisma.user.findUnique({ where: { id: fixture.inventoryUserId } }))!.email,
      password: "password123"
    });
    inventoryCookies = (inventoryLogin.headers["set-cookie"] as unknown as string[]).join("; ");
  });

  beforeEach(async () => {
    await prisma.notification.deleteMany();
    await prisma.inventoryMovement.deleteMany();
    await prisma.inventoryBalance.deleteMany();
    await prisma.invoice.deleteMany();
    await prisma.saleLine.deleteMany();
    await prisma.sale.deleteMany();
    await prisma.invoiceSeries.updateMany({ data: { nextNumber: 1 } });
  });

  it("operation events are visible only to the acting user", async () => {
    const product = await createProduct({
      businessId: fixture.businessId,
      unitId: fixture.unitId,
      sellingPrice: paise(100)
    });
    await openStock(product.id, fixture.locationId, qty(10), fixture.adminUserId);

    await completeSale({
      businessId: fixture.businessId,
      locationId: fixture.locationId,
      lines: [{ productId: product.id, quantity: qty(1) }],
      userId: fixture.billingUserId
    });

    const asBilling = await request(app).get("/api/notifications").set("Cookie", billingCookies);
    expect(asBilling.body.data.some((n: { type: string }) => n.type === "sale_completed")).toBe(true);

    const asInventory = await request(app).get("/api/notifications").set("Cookie", inventoryCookies);
    expect(asInventory.body.data.some((n: { type: string }) => n.type === "sale_completed")).toBe(false);
  });

  it("business-wide alerts are visible to every user", async () => {
    await prisma.notification.create({
      data: {
        businessId: fixture.businessId,
        type: "low_stock",
        level: "warning",
        title: "Low stock",
        message: "Widget running low",
        entityType: "product",
        entityId: "p1"
      }
    });

    const asBilling = await request(app).get("/api/notifications").set("Cookie", billingCookies);
    expect(asBilling.body.data.some((n: { type: string }) => n.type === "low_stock")).toBe(true);

    const asInventory = await request(app).get("/api/notifications").set("Cookie", inventoryCookies);
    expect(asInventory.body.data.some((n: { type: string }) => n.type === "low_stock")).toBe(true);
  });

  it("read-all only clears notifications visible to the caller", async () => {
    // Billing's own event
    const product = await createProduct({
      businessId: fixture.businessId,
      unitId: fixture.unitId,
      sellingPrice: paise(100)
    });
    await openStock(product.id, fixture.locationId, qty(10), fixture.adminUserId);
    await completeSale({
      businessId: fixture.businessId,
      locationId: fixture.locationId,
      lines: [{ productId: product.id, quantity: qty(1) }],
      userId: fixture.billingUserId
    });
    // Another user's event (inventory user triggered an adjustment notification)
    await prisma.notification.create({
      data: {
        businessId: fixture.businessId,
        userId: fixture.inventoryUserId,
        type: "stock_adjustment",
        level: "info",
        title: "Stock adjusted",
        message: "By inventory staff"
      }
    });
    // Business alert
    await prisma.notification.create({
      data: {
        businessId: fixture.businessId,
        type: "out_of_stock",
        level: "critical",
        title: "Out of stock",
        entityType: "product",
        entityId: "p2"
      }
    });

    const readAll = await request(app).post("/api/notifications/read-all").set("Cookie", billingCookies);
    expect(readAll.status).toBe(200);

    const billingVisible = await prisma.notification.findMany({
      where: { OR: [{ businessId: fixture.businessId, userId: null }, { userId: fixture.billingUserId }] }
    });
    expect(billingVisible.length).toBeGreaterThan(0);
    expect(billingVisible.every((n) => n.readAt !== null)).toBe(true);

    // The inventory user's own event must still be unread
    const inventoryEvent = await prisma.notification.findFirst({
      where: { userId: fixture.inventoryUserId, type: "stock_adjustment" }
    });
    expect(inventoryEvent!.readAt).toBeNull();
  });
});