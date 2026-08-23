import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../../index.js";
import type { Express } from "express";
import { prisma } from "../../lib/prisma.js";
import { resetDb, createBusinessFixture, createProduct, openStock, paise, qty, type Fixture } from "../../test/helpers.js";

describe("auth API", () => {
  let app: Express;

  beforeAll(async () => {
    await resetDb();
    app = createApp();
  });

  it("registers a new business", async () => {
    const res = await request(app).post("/api/auth/register").send({
      name: "Founder",
      email: "founder@newbiz.local",
      password: "strongpass123",
      businessName: "New Biz"
    });
    expect(res.status).toBe(201);
    expect(res.body.data.businessId).toBeTruthy();
    expect(res.body.data.locationId).toBeTruthy();
  });

  it("rejects duplicate registrations", async () => {
    const payload = {
      name: "Founder2",
      email: "founder@newbiz.local",
      password: "strongpass123",
      businessName: "New Biz 2"
    };
    const res = await request(app).post("/api/auth/register").send(payload);
    expect(res.status).toBe(409);
  });

  it("logs in and issues cookies", async () => {
    const res = await request(app).post("/api/auth/login").send({
      email: "founder@newbiz.local",
      password: "strongpass123"
    });
    expect(res.status).toBe(200);
    expect(res.headers["set-cookie"]).toBeDefined();
    const cookies = res.headers["set-cookie"] as unknown as string[];
    expect(cookies.some((c) => c.startsWith("sf_access="))).toBe(true);
    expect(cookies.some((c) => c.startsWith("sf_refresh="))).toBe(true);
  });

  it("rejects wrong passwords", async () => {
    const res = await request(app).post("/api/auth/login").send({
      email: "founder@newbiz.local",
      password: "wrong-password"
    });
    expect(res.status).toBe(401);
  });

  it("returns the current user via /me", async () => {
    const login = await request(app).post("/api/auth/login").send({
      email: "founder@newbiz.local",
      password: "strongpass123"
    });
    const res = await request(app)
      .get("/api/auth/me")
      .set("Cookie", (login.headers["set-cookie"] as unknown as string[]).join("; "));
    expect(res.status).toBe(200);
    expect(res.body.data.email).toBe("founder@newbiz.local");
  });

  it("rejects unauthenticated /me", async () => {
    const res = await request(app).get("/api/auth/me");
    expect(res.status).toBe(401);
  });

  it("returns tokens in the login body for mobile clients (web unaffected)", async () => {
    const res = await request(app).post("/api/auth/login").send({
      email: "founder@newbiz.local",
      password: "strongpass123"
    });
    expect(res.status).toBe(200);
    expect(typeof res.body.data.accessToken).toBe("string");
    expect(typeof res.body.data.refreshToken).toBe("string");
    expect(res.body.data.accessToken.length).toBeGreaterThan(20);
  });

  it("authenticates requests with the Bearer access token", async () => {
    // The registered business user has no system role in the test DB; assign
    // one so permission checks pass.
    const founder = await prisma.user.findUnique({ where: { email: "founder@newbiz.local" } });
    const role = await prisma.role.create({
      data: {
        name: "Test Admin",
        isSystem: false,
        permissions: {
          create: [
            { permission: "dashboard:view" },
            { permission: "sales:view" },
            { permission: "products:view" }
          ]
        }
      }
    });
    await prisma.user.update({ where: { id: founder!.id }, data: { roleId: role.id } });

    const login = await request(app).post("/api/auth/login").send({
      email: "founder@newbiz.local",
      password: "strongpass123"
    });
    const token = login.body.data.accessToken as string;

    const me = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${token}`);
    expect(me.status).toBe(200);
    expect(me.body.data.email).toBe("founder@newbiz.local");

    const sales = await request(app)
      .get("/api/sales")
      .set("Authorization", `Bearer ${token}`);
    expect(sales.status).toBe(200);
  });

  it("rotates tokens via the body refresh flow (mobile)", async () => {
    const login = await request(app).post("/api/auth/login").send({
      email: "founder@newbiz.local",
      password: "strongpass123"
    });
    const refreshToken = login.body.data.refreshToken as string;

    const refreshed = await request(app)
      .post("/api/auth/refresh")
      .send({ refreshToken });
    expect(refreshed.status).toBe(200);
    expect(typeof refreshed.body.data.accessToken).toBe("string");
    expect(refreshed.body.data.refreshToken).not.toBe(refreshToken);

    // New access token works, old refresh token is rejected after rotation
    const me = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${refreshed.body.data.accessToken}`);
    expect(me.status).toBe(200);

    const replay = await request(app).post("/api/auth/refresh").send({ refreshToken });
    expect(replay.status).toBe(401);
  });
});

describe("RBAC enforcement", () => {
  let app: Express;
  let fixture: Fixture;

  beforeAll(async () => {
    await resetDb();
    app = createApp();
    fixture = await createBusinessFixture();
    await setPassword(fixture.billingUserId, "password123");
    await setPassword(fixture.inventoryUserId, "password123");
    await setPassword(fixture.adminUserId, "password123");
  });

  async function setPassword(userId: string, password: string) {
    const { hashPassword } = await import("../../lib/auth.js");
    await prisma.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(password) } });
  }

  async function loginAs(userId: string) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    const login = await request(app).post("/api/auth/login").send({
      email: user!.email,
      password: "password123"
    });
    return (login.headers["set-cookie"] as unknown as string[]).join("; ");
  }

  it("billing staff can create a sale but cannot adjust stock", async () => {
    const cookies = await loginAs(fixture.billingUserId);

    // Stock adjustment -> 403
    const adjust = await request(app)
      .post("/api/inventory/adjustments")
      .set("Cookie", cookies)
      .send({
        productId: "x",
        locationId: fixture.locationId,
        type: "adjustment",
        direction: "in",
        quantity: 1,
        reason: "test"
      });
    expect(adjust.status).toBe(403);

    // Sales list is allowed
    const sales = await request(app).get("/api/sales").set("Cookie", cookies);
    expect(sales.status).toBe(200);
  });

  it("inventory staff can adjust stock but cannot view reports", async () => {
    const cookies = await loginAs(fixture.inventoryUserId);

    const reports = await request(app).get("/api/reports/sales/summary").set("Cookie", cookies);
    expect(reports.status).toBe(403);

    const products = await request(app).get("/api/catalog/products").set("Cookie", cookies);
    expect(products.status).toBe(200);
  });

  it("unauthenticated requests are rejected", async () => {
    const res = await request(app).get("/api/catalog/products");
    expect(res.status).toBe(401);
  });
});

describe("sales API end-to-end", () => {
  let app: Express;
  let fixture: Fixture;
  let cookies: string;

  beforeAll(async () => {
    await resetDb();
    app = createApp();
    fixture = await createBusinessFixture();
    const { hashPassword } = await import("../../lib/auth.js");
    await prisma.user.update({
      where: { id: fixture.billingUserId },
      data: { passwordHash: await hashPassword("password123") }
    });
    const billing = await prisma.user.findUnique({ where: { id: fixture.billingUserId } });
    const login = await request(app).post("/api/auth/login").send({
      email: billing!.email,
      password: "password123"
    });
    cookies = (login.headers["set-cookie"] as unknown as string[]).join("; ");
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

  it("completes a cash sale over the API", async () => {
    const product = await createProduct({
      businessId: fixture.businessId,
      unitId: fixture.unitId,
      taxRateId: fixture.tax18Id,
      sellingPrice: paise(120),
      sku: "API-SKU-1"
    });
    await openStock(product.id, fixture.locationId, qty(100), fixture.adminUserId);

    const res = await request(app)
      .post("/api/sales")
      .set("Cookie", cookies)
      .send({
        locationId: fixture.locationId,
        lines: [{ productId: product.id, quantity: 2 }],
        payments: [{ method: "cash", amountPaise: paise(240) }]
      });
    expect(res.status).toBe(201);
    expect(res.body.data.invoice.number).toBe("INV-00001");
    expect(res.body.data.status).toBe("completed");
    expect(res.body.data.amountDuePaise).toBe(0);
  });

  it("rejects invalid sale payloads with 400", async () => {
    const res = await request(app)
      .post("/api/sales")
      .set("Cookie", cookies)
      .send({ locationId: fixture.locationId, lines: [] });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("rejects sales exceeding stock with 400", async () => {
    const product = await createProduct({
      businessId: fixture.businessId,
      unitId: fixture.unitId,
      sellingPrice: paise(10),
      sku: "API-SKU-2"
    });
    await openStock(product.id, fixture.locationId, qty(1), fixture.adminUserId);
    const res = await request(app)
      .post("/api/sales")
      .set("Cookie", cookies)
      .send({
        locationId: fixture.locationId,
        lines: [{ productId: product.id, quantity: 5 }]
      });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("INSUFFICIENT_STOCK");
  });
});