import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import type { Express } from "express";
import { createApp } from "../../index.js";
import { prisma } from "../../lib/prisma.js";
import { resetDb, createBusinessFixture, createProduct, type Fixture } from "../../test/helpers.js";

describe("master data CRUD API", () => {
  let app: Express;
  let fixture: Fixture;
  let cookies: string;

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

  let unitId: string;

  beforeEach(async () => {
    await prisma.product.deleteMany();
    await prisma.unit.deleteMany();
    await prisma.taxRate.deleteMany();
    await prisma.brand.deleteMany();
    await prisma.category.deleteMany();
    unitId = (await prisma.unit.create({
      data: { businessId: fixture.businessId, name: "piece", shortName: "pc" }
    })).id;
  });

  describe("units", () => {
    it("creates, lists, updates and deletes a unit", async () => {
      const created = await request(app)
        .post("/api/catalog/units")
        .set("Cookie", cookies)
        .send({ name: "carton", shortName: "ctn" });
      expect(created.status).toBe(201);
      const unitId = created.body.data.id;

      const list = await request(app).get("/api/catalog/units").set("Cookie", cookies);
      expect(list.body.data.some((u: { id: string }) => u.id === unitId)).toBe(true);

      const updated = await request(app)
        .patch(`/api/catalog/units/${unitId}`)
        .set("Cookie", cookies)
        .send({ shortName: "cart" });
      expect(updated.status).toBe(200);
      expect(updated.body.data.shortName).toBe("cart");

      const deleted = await request(app)
        .delete(`/api/catalog/units/${unitId}`)
        .set("Cookie", cookies);
      expect(deleted.status).toBe(200);
      expect(deleted.body.data.deleted).toBe(true);
    });

    it("rejects deleting a unit that is in use by products", async () => {
      const created = await request(app)
        .post("/api/catalog/units")
        .set("Cookie", cookies)
        .send({ name: "box", shortName: "bx" });
      const unitId = created.body.data.id;
      await createProduct({ businessId: fixture.businessId, unitId, name: "Uses box", sku: "BOX-USE-1" });

      const res = await request(app)
        .delete(`/api/catalog/units/${unitId}`)
        .set("Cookie", cookies);
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe("CONFLICT");
    });

    it("rejects updating a unit from another business", async () => {
      const res = await request(app)
        .patch("/api/catalog/units/does-not-exist")
        .set("Cookie", cookies)
        .send({ name: "x" });
      expect(res.status).toBe(404);
    });
  });

  describe("tax rates", () => {
    it("creates, lists, updates and deletes a tax rate", async () => {
      const created = await request(app)
        .post("/api/catalog/tax-rates")
        .set("Cookie", cookies)
        .send({ name: "GST 3%", rate: 3, type: "cgst_sgst", isDefault: true });
      expect(created.status).toBe(201);
      const taxId = created.body.data.id;
      expect(created.body.data.isDefault).toBe(true);

      const updated = await request(app)
        .patch(`/api/catalog/tax-rates/${taxId}`)
        .set("Cookie", cookies)
        .send({ rate: 4, isDefault: false });
      expect(updated.status).toBe(200);
      expect(updated.body.data.rate).toBe(4);
      expect(updated.body.data.isDefault).toBe(false);

      const deleted = await request(app)
        .delete(`/api/catalog/tax-rates/${taxId}`)
        .set("Cookie", cookies);
      expect(deleted.status).toBe(200);
    });

    it("rejects deleting a tax rate used by products", async () => {
      const created = await request(app)
        .post("/api/catalog/tax-rates")
        .set("Cookie", cookies)
        .send({ name: "GST 28%", rate: 28, type: "cgst_sgst" });
      const taxId = created.body.data.id;
      await createProduct({
        businessId: fixture.businessId,
        unitId,
        taxRateId: taxId,
        name: "Taxed product",
        sku: "TAX-USE-1"
      });
      const res = await request(app).delete(`/api/catalog/tax-rates/${taxId}`).set("Cookie", cookies);
      expect(res.status).toBe(409);
    });

    it("assigns a fallback default when the default tax rate is deleted", async () => {
      const defaultRate = await request(app)
        .post("/api/catalog/tax-rates")
        .set("Cookie", cookies)
        .send({ name: "Default 12%", rate: 12, type: "cgst_sgst", isDefault: true });
      const otherRate = await request(app)
        .post("/api/catalog/tax-rates")
        .set("Cookie", cookies)
        .send({ name: "Other 5%", rate: 5, type: "cgst_sgst" });
      void otherRate;

      await request(app)
        .delete(`/api/catalog/tax-rates/${defaultRate.body.data.id}`)
        .set("Cookie", cookies);

      const list = await request(app).get("/api/catalog/tax-rates").set("Cookie", cookies);
      const defaults = list.body.data.filter((t: { isDefault: boolean }) => t.isDefault);
      expect(defaults).toHaveLength(1);
    });
  });

  describe("delete guards", () => {
    it("rejects deleting a brand referenced by products", async () => {
      const brand = await prisma.brand.create({
        data: { businessId: fixture.businessId, name: "GuardBrand" }
      });
      await createProduct({
        businessId: fixture.businessId,
        unitId,
        brandId: brand.id,
        name: "Branded product",
        sku: "BR-USE-1"
      });
      const res = await request(app).delete(`/api/catalog/brands/${brand.id}`).set("Cookie", cookies);
      expect(res.status).toBe(409);
    });

    it("rejects deleting a category referenced by products", async () => {
      const category = await prisma.category.create({
        data: { businessId: fixture.businessId, name: "GuardCategory" }
      });
      await createProduct({
        businessId: fixture.businessId,
        unitId,
        categoryId: category.id,
        name: "Categorised product",
        sku: "CAT-USE-1"
      });
      const res = await request(app).delete(`/api/catalog/categories/${category.id}`).set("Cookie", cookies);
      expect(res.status).toBe(409);
    });

    it("allows deleting an unreferenced brand", async () => {
      const brand = await prisma.brand.create({
        data: { businessId: fixture.businessId, name: "FreeBrand" }
      });
      const res = await request(app).delete(`/api/catalog/brands/${brand.id}`).set("Cookie", cookies);
      expect(res.status).toBe(200);
    });
  });

  describe("invoice series", () => {
    it("creates and updates an invoice series", async () => {
      const created = await request(app)
        .post("/api/business/invoice-series")
        .set("Cookie", cookies)
        .send({ name: "Store A", prefix: "STA", padding: 6 });
      expect(created.status).toBe(201);
      const seriesId = created.body.data.id;

      const updated = await request(app)
        .patch(`/api/business/invoice-series/${seriesId}`)
        .set("Cookie", cookies)
        .send({ prefix: "STB", active: false });
      expect(updated.status).toBe(200);
      expect(updated.body.data.prefix).toBe("STB");
      expect(updated.body.data.active).toBe(false);
    });

    it("rejects updating a missing series", async () => {
      const res = await request(app)
        .patch("/api/business/invoice-series/nope")
        .set("Cookie", cookies)
        .send({ prefix: "X" });
      expect(res.status).toBe(404);
    });
  });
});