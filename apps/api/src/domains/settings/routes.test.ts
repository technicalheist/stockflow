import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import type { Express } from "express";
import { createApp } from "../../index.js";
import { prisma } from "../../lib/prisma.js";
import { resetDb, createBusinessFixture, createProduct, openStock, paise, qty, type Fixture } from "../../test/helpers.js";
import { SYSTEM_SETTING_KEYS } from "@stockflow/shared";

describe("feature flags", () => {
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

  beforeEach(async () => {
    await prisma.featureFlag.deleteMany();
  });

  it("returns empty flags list by default and upserts on toggle", async () => {
    const list = await request(app).get("/api/business/features").set("Cookie", cookies);
    expect(list.status).toBe(200);
    expect(list.body.data).toEqual([]);

    const on = await request(app)
      .patch("/api/business/features/sales")
      .set("Cookie", cookies)
      .send({ enabled: false });
    expect(on.status).toBe(200);
    expect(on.body.data.enabled).toBe(false);
  });

  it("blocks disabled features with 403", async () => {
    await prisma.featureFlag.create({
      data: { businessId: fixture.businessId, key: "sales", enabled: false }
    });

    const res = await request(app).get("/api/sales").set("Cookie", cookies);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("FORBIDDEN");

    // Other features still work
    const products = await request(app).get("/api/catalog/products").set("Cookie", cookies);
    expect(products.status).toBe(200);
  });

  it("blocks only the scoped master-data features", async () => {
    await prisma.featureFlag.create({
      data: { businessId: fixture.businessId, key: "master_data", enabled: false }
    });
    const res = await request(app).get("/api/catalog/brands").set("Cookie", cookies);
    expect(res.status).toBe(403);
    const products = await request(app).get("/api/catalog/products").set("Cookie", cookies);
    expect(products.status).toBe(200);
  });
});

describe("public registration toggle", () => {
  let app: Express;

  beforeAll(async () => {
    await resetDb();
    app = createApp();
  });

  it("allows registration by default", async () => {
    const res = await request(app).post("/api/auth/register").send({
      name: "Founder",
      email: "founder-a@biz.local",
      password: "strongpass123",
      businessName: "Biz A"
    });
    expect(res.status).toBe(201);
  });

  it("blocks registration when disabled", async () => {
    await prisma.systemSetting.upsert({
      where: { key: SYSTEM_SETTING_KEYS.PUBLIC_REGISTRATION },
      create: { key: SYSTEM_SETTING_KEYS.PUBLIC_REGISTRATION, value: "false" },
      update: { value: "false" }
    });
    const res = await request(app).post("/api/auth/register").send({
      name: "Founder",
      email: "founder-b@biz.local",
      password: "strongpass123",
      businessName: "Biz B"
    });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("FORBIDDEN");
  });

  it("allows registration again when re-enabled", async () => {
    await prisma.systemSetting.update({
      where: { key: SYSTEM_SETTING_KEYS.PUBLIC_REGISTRATION },
      data: { value: "true" }
    });
    const res = await request(app).post("/api/auth/register").send({
      name: "Founder",
      email: "founder-c@biz.local",
      password: "strongpass123",
      businessName: "Biz C"
    });
    expect(res.status).toBe(201);
  });
});

describe("data export", () => {
  let app: Express;
  let fixture: Fixture;
  let adminCookies: string;
  let billingCookies: string;

  beforeAll(async () => {
    await resetDb();
    app = createApp();
    fixture = await createBusinessFixture();
    const { hashPassword } = await import("../../lib/auth.js");
    await prisma.user.update({
      where: { id: fixture.adminUserId },
      data: { passwordHash: await hashPassword("password123") }
    });
    await prisma.user.update({
      where: { id: fixture.billingUserId },
      data: { passwordHash: await hashPassword("password123") }
    });
    const adminLogin = await request(app).post("/api/auth/login").send({
      email: (await prisma.user.findUnique({ where: { id: fixture.adminUserId } }))!.email,
      password: "password123"
    });
    adminCookies = (adminLogin.headers["set-cookie"] as unknown as string[]).join("; ");
    const billingLogin = await request(app).post("/api/auth/login").send({
      email: (await prisma.user.findUnique({ where: { id: fixture.billingUserId } }))!.email,
      password: "password123"
    });
    billingCookies = (billingLogin.headers["set-cookie"] as unknown as string[]).join("; ");
  });

  beforeEach(async () => {
    await prisma.customer.deleteMany();
    await prisma.product.deleteMany();
  });

  it("admin exports catalog and contacts", async () => {
    await createProduct({ businessId: fixture.businessId, unitId: fixture.unitId, name: "Exportable", sku: "EXP-1" });
    await prisma.customer.create({
      data: { businessId: fixture.businessId, name: "Export Customer" }
    });

    const res = await request(app).get("/api/business/export?scope=all").set("Cookie", adminCookies);
    expect(res.status).toBe(200);
    expect(res.body.data.catalog.products).toHaveLength(1);
    expect(res.body.data.customers).toHaveLength(1);
    expect(res.body.data.sales).toEqual([]);
  });

  it("billing staff cannot export sections they cannot view", async () => {
    await createProduct({ businessId: fixture.businessId, unitId: fixture.unitId, name: "Hidden", sku: "EXP-2" });

    const res = await request(app).get("/api/business/export?scope=all").set("Cookie", billingCookies);
    expect(res.status).toBe(200);
    // Billing can view products/customers/sales -> those included;
    // suppliers and purchases are outside its permissions and excluded
    expect(res.body.data.catalog.products).toHaveLength(1);
    expect(res.body.data.customers).toBeDefined();
    expect(res.body.data.suppliers).toBeUndefined();
    expect(res.body.data.purchases).toBeUndefined();
  });

  it("employees without data:export get 403", async () => {
    const inventory = await prisma.user.findUnique({ where: { id: fixture.inventoryUserId } });
    const { hashPassword } = await import("../../lib/auth.js");
    await prisma.user.update({
      where: { id: fixture.inventoryUserId },
      data: { passwordHash: await hashPassword("password123") }
    });
    const login = await request(app).post("/api/auth/login").send({
      email: inventory!.email,
      password: "password123"
    });
    const invCookies = (login.headers["set-cookie"] as unknown as string[]).join("; ");
    const res = await request(app).get("/api/business/export").set("Cookie", invCookies);
    expect(res.status).toBe(403);
  });
});

describe("email notification settings", () => {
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

  beforeEach(async () => {
    await prisma.emailNotificationSetting.deleteMany();
  });

  it("enables a feature and stores a recipient override", async () => {
    const res = await request(app)
      .patch("/api/business/email-notifications/low_stock")
      .set("Cookie", cookies)
      .send({ enabled: true, email: "ops@example.com" });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ feature: "low_stock", enabled: true, email: "ops@example.com" });

    const list = await request(app).get("/api/business/email-notifications").set("Cookie", cookies);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0].enabled).toBe(true);
  });

  it("rejects non-admins", async () => {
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
    const billingCookies = (login.headers["set-cookie"] as unknown as string[]).join("; ");
    const res = await request(app)
      .patch("/api/business/email-notifications/low_stock")
      .set("Cookie", billingCookies)
      .send({ enabled: true });
    expect(res.status).toBe(403);
  });
});

describe("personal notes", () => {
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

  beforeEach(async () => {
    await prisma.note.deleteMany();
  });

  it("creates, lists, updates, pins and deletes notes", async () => {
    const created = await request(app)
      .post("/api/notes")
      .set("Cookie", cookies)
      .send({ title: "Restock reminder", content: "Order more cables", pinned: true });
    expect(created.status).toBe(201);
    const noteId = created.body.data.id;
    expect(created.body.data.pinned).toBe(true);

    const list = await request(app).get("/api/notes").set("Cookie", cookies);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0].title).toBe("Restock reminder");

    const updated = await request(app)
      .patch(`/api/notes/${noteId}`)
      .set("Cookie", cookies)
      .send({ content: "Order more USB-C cables", pinned: false });
    expect(updated.body.data.content).toBe("Order more USB-C cables");
    expect(updated.body.data.pinned).toBe(false);

    const deleted = await request(app).delete(`/api/notes/${noteId}`).set("Cookie", cookies);
    expect(deleted.body.data.deleted).toBe(true);
    const after = await request(app).get("/api/notes").set("Cookie", cookies);
    expect(after.body.data).toHaveLength(0);
  });

  it("cannot modify another user's note", async () => {
    const created = await request(app)
      .post("/api/notes")
      .set("Cookie", cookies)
      .send({ title: "Private" });
    const noteId = created.body.data.id;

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
    const billingCookies = (login.headers["set-cookie"] as unknown as string[]).join("; ");
    const res = await request(app).patch(`/api/notes/${noteId}`).set("Cookie", billingCookies).send({ title: "Hack" });
    expect(res.status).toBe(404);
  });
});
describe("streaming exports (multi-chunk)", () => {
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

  beforeEach(async () => {
    await prisma.product.deleteMany();
    await prisma.inventoryMovement.deleteMany();
  });

  it("assembles valid JSON across many chunks", async () => {
    // 120 products -> 3 chunks at EXPORT_CHUNK_SIZE=50
    const unitId = fixture.unitId;
    await prisma.product.createMany({
      data: Array.from({ length: 120 }, (_, i) => ({
        businessId: fixture.businessId,
        name: `Chunk Product ${i}`,
        sku: `CHUNK-${i}`,
        unitId
      }))
    });

    const res = await request(app).get("/api/business/export/json?scope=catalog").set("Cookie", cookies);
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toContain("application/json");
    const parsed = JSON.parse(res.text);
    expect(parsed.data.catalog.products).toHaveLength(120);
  });

  it("streams CSV rows across chunks", async () => {
    const unitId = fixture.unitId;
    await prisma.product.createMany({
      data: Array.from({ length: 120 }, (_, i) => ({
        businessId: fixture.businessId,
        name: `Csv Product ${i}`,
        sku: `CSV-${i}`,
        unitId
      }))
    });

    const res = await request(app).get("/api/business/export/csv?scope=catalog").set("Cookie", cookies);
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toContain("text/csv");
    const lines = res.text.split("\n").filter((l) => l.length > 0);
    // 1 header + 120 rows (product lines have 13 columns)
    expect(lines).toHaveLength(1 + 120);
    expect(lines[1]!.startsWith("Csv Product")).toBe(true);
  });

  it("streams a valid xlsx workbook", async () => {
    const unitId = fixture.unitId;
    await prisma.product.createMany({
      data: Array.from({ length: 120 }, (_, i) => ({
        businessId: fixture.businessId,
        name: `Xlsx Product ${i}`,
        sku: `XLSX-${i}`,
        unitId
      }))
    });

    const res = await request(app).get("/api/business/export/xlsx?scope=catalog").set("Cookie", cookies);
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toContain("spreadsheetml");
    expect(res.headers["content-length"]).toBeUndefined(); // streamed, no fixed length

    // Capture the streamed binary in-process (supertest custom parser)
    const raw = await request(app)
      .get("/api/business/export/xlsx?scope=catalog")
      .set("Cookie", cookies)
      .buffer(true)
      .parse(((res: import("http").IncomingMessage, cb: (err: Error | null, body: Buffer) => void) => {
        const chunks: Buffer[] = [];
        res.on("data", (c: Buffer) => chunks.push(c));
        res.on("end", () => cb(null, Buffer.concat(chunks)));
      }) as never);
    expect(raw.status).toBe(200);
    const buf = raw.body as Buffer;
    // ZIP magic bytes (PK\x03\x04)
    expect(buf.subarray(0, 2).toString()).toBe("PK");
    expect(buf.length).toBeGreaterThan(2000);
  });
});
