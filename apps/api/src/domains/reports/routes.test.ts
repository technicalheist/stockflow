import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import type { Express } from "express";
import { createApp } from "../../index.js";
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
import { completeSale } from "../sales/service.js";
import { completePurchase } from "../purchases/service.js";

describe("reports API", () => {
  let app: Express;
  let fixture: Fixture;
  let cookies: string;
  let product: { id: string };
  let customerId: string;
  let supplierId: string;

  beforeAll(async () => {
    await resetDb();
    app = createApp();
    fixture = await createBusinessFixture();
    const { hashPassword } = await import("../../lib/auth.js");
    await prisma.user.update({
      where: { id: fixture.adminUserId },
      data: { passwordHash: await hashPassword("password123") }
    });
    const login = await request(app).post("/api/auth/login").send({
      email: (await prisma.user.findUnique({ where: { id: fixture.adminUserId } }))!.email,
      password: "password123"
    });
    cookies = (login.headers["set-cookie"] as unknown as string[]).join("; ");
  });

  beforeEach(async () => {
    await prisma.sale.deleteMany();
    await prisma.purchase.deleteMany();
    await prisma.invoice.deleteMany();
    await prisma.inventoryMovement.deleteMany();
    await prisma.inventoryBalance.deleteMany();
    await prisma.customerLedgerEntry.deleteMany();
    await prisma.supplierLedgerEntry.deleteMany();
    await prisma.invoiceSeries.updateMany({ data: { nextNumber: 1 } });
  });

  it("reports sales summary matching recorded transactions", async () => {
    customerId = (await createCustomer({ businessId: fixture.businessId, name: "Report Cust" })).id;
    product = await createProduct({
      businessId: fixture.businessId,
      unitId: fixture.unitId,
      taxRateId: fixture.tax18Id,
      sellingPrice: paise(100),
      purchasePrice: paise(60),
      name: "Widget"
    });
    await openStock(product.id, fixture.locationId, qty(100), fixture.adminUserId);

    await completeSale({
      businessId: fixture.businessId,
      locationId: fixture.locationId,
      customerId,
      lines: [{ productId: product.id, quantity: qty(2) }],
      payments: [{ method: "cash", amountPaise: paise(200) }],
      userId: fixture.adminUserId
    });
    await completeSale({
      businessId: fixture.businessId,
      locationId: fixture.locationId,
      customerId,
      lines: [{ productId: product.id, quantity: qty(3) }],
      payments: [{ method: "upi", amountPaise: paise(300) }],
      userId: fixture.adminUserId
    });

    const res = await request(app).get("/api/reports/sales/summary").set("Cookie", cookies);
    expect(res.status).toBe(200);
    expect(res.body.data.totalSales).toBe(paise(500));
    expect(res.body.data.invoiceCount).toBe(2);
    expect(res.body.data.amountPaid).toBe(paise(500));
    expect(res.body.data.byPaymentMethod).toHaveLength(2);

    const products = await request(app).get("/api/reports/sales/products").set("Cookie", cookies);
    expect(products.body.data[0]).toMatchObject({
      name: "Widget",
      quantity: qty(5),
      amountPaise: paise(500)
    });

    const customers = await request(app).get("/api/reports/sales/customers").set("Cookie", cookies);
    expect(customers.body.data[0]).toMatchObject({ name: "Report Cust", totalPaise: paise(500), count: 2 });
  });

  it("reports profit from cost of goods", async () => {
    product = await createProduct({
      businessId: fixture.businessId,
      unitId: fixture.unitId,
      sellingPrice: paise(100),
      purchasePrice: paise(60)
    });
    await openStock(product.id, fixture.locationId, qty(100), fixture.adminUserId);
    await completeSale({
      businessId: fixture.businessId,
      locationId: fixture.locationId,
      lines: [{ productId: product.id, quantity: qty(10) }],
      userId: fixture.adminUserId
    });
    const res = await request(app).get("/api/reports/business/profit").set("Cookie", cookies);
    expect(res.body.data.revenue).toBe(paise(1000));
    expect(res.body.data.costOfGoods).toBe(paise(600));
    expect(res.body.data.grossProfit).toBe(paise(400));
    expect(res.body.data.grossMargin).toBe(40);
  });

  it("reports purchase summary and supplier dues", async () => {
    supplierId = (await createSupplierForTest()).id;
    product = await createProduct({
      businessId: fixture.businessId,
      unitId: fixture.unitId,
      purchasePrice: paise(60)
    });
    await completePurchase({
      businessId: fixture.businessId,
      locationId: fixture.locationId,
      supplierId,
      lines: [{ productId: product.id, quantity: qty(20) }],
      userId: fixture.adminUserId
    });

    const res = await request(app).get("/api/reports/purchases/summary").set("Cookie", cookies);
    expect(res.body.data.totalPurchases).toBe(paise(1200));
    expect(res.body.data.purchaseCount).toBe(1);

    const dues = await request(app).get("/api/reports/dues/suppliers").set("Cookie", cookies);
    expect(dues.body.data).toHaveLength(1);
    expect(dues.body.data[0].balance).toBe(paise(1200));
    expect(dues.body.totalDue).toBe(paise(1200));
  });

  it("reports tax summary from document snapshots", async () => {
    product = await createProduct({
      businessId: fixture.businessId,
      unitId: fixture.unitId,
      taxRateId: fixture.tax18Id,
      sellingPrice: paise(100)
    });
    await openStock(product.id, fixture.locationId, qty(100), fixture.adminUserId);
    await completeSale({
      businessId: fixture.businessId,
      locationId: fixture.locationId,
      lines: [{ productId: product.id, quantity: qty(10) }],
      userId: fixture.adminUserId
    });
    const res = await request(app).get("/api/reports/business/tax").set("Cookie", cookies);
    const expectedTax = Math.round((paise(1000) * 18) / 118);
    expect(res.body.data.outputTaxPaise).toBe(expectedTax);
    expect(res.body.data.netPayablePaise).toBe(expectedTax);
  });

  it("reports inventory stock and low-stock status", async () => {
    product = await createProduct({
      businessId: fixture.businessId,
      unitId: fixture.unitId,
      minimumStock: qty(5),
      purchasePrice: paise(50)
    });
    await openStock(product.id, fixture.locationId, qty(2), fixture.adminUserId);
    const res = await request(app)
      .get(`/api/reports/inventory/stock?productId=${product.id}`)
      .set("Cookie", cookies);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0]).toMatchObject({ status: "low", quantity: qty(2) });
    expect(res.body.summary.totalValue).toBe(Math.round((qty(2) * paise(50)) / 10000));
  });

  async function createSupplierForTest() {
    return prisma.supplier.create({
      data: { businessId: fixture.businessId, name: "Report Supplier" }
    });
  }
});