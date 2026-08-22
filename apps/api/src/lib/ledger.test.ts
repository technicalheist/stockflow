import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "./prisma.js";
import { resetDb, createBusinessFixture, createCustomer, createSupplier, type Fixture } from "../test/helpers.js";
import { appendCustomerLedger, appendSupplierLedger, getCustomerBalance, getSupplierBalance } from "./ledger.js";

describe("customer ledger", () => {
  let fixture: Fixture;
  let customerId: string;

  beforeAll(async () => {
    await resetDb();
    fixture = await createBusinessFixture();
    customerId = (await createCustomer({ businessId: fixture.businessId })).id;
  });

  beforeEach(async () => {
    await prisma.customerLedgerEntry.deleteMany();
    await prisma.customer.update({ where: { id: customerId }, data: { openingBalance: 0 } });
  });

  it("computes running balance across entries", async () => {
    await prisma.$transaction(async (tx) => {
      await appendCustomerLedger(tx, customerId, { type: "sale", amountPaise: 50000 });
      await appendCustomerLedger(tx, customerId, { type: "payment_in", amountPaise: -30000 });
      await appendCustomerLedger(tx, customerId, { type: "credit_note", amountPaise: -5000 });
    });
    const entries = await prisma.customerLedgerEntry.findMany({
      where: { customerId },
      orderBy: { createdAt: "asc" }
    });
    expect(entries.map((e) => e.balanceAfter)).toEqual([50000, 20000, 15000]);
    expect(await getCustomerBalance(prisma, customerId)).toBe(15000);
  });

  it("returns zero balance when no entries exist", async () => {
    expect(await getCustomerBalance(prisma, customerId)).toBe(0);
  });

  it("stores references to source documents", async () => {
    await prisma.$transaction(async (tx) => {
      await appendCustomerLedger(tx, customerId, {
        type: "sale",
        amountPaise: 10000,
        referenceType: "sale",
        referenceId: "sale-1",
        referenceNumber: "INV-00001"
      });
    });
    const entry = await prisma.customerLedgerEntry.findFirst({ where: { customerId } });
    expect(entry).toMatchObject({ referenceType: "sale", referenceId: "sale-1", referenceNumber: "INV-00001" });
  });
});

describe("supplier ledger", () => {
  let fixture: Fixture;
  let supplierId: string;

  beforeAll(async () => {
    await resetDb();
    fixture = await createBusinessFixture();
    supplierId = (await createSupplier({ businessId: fixture.businessId })).id;
  });

  beforeEach(async () => {
    await prisma.supplierLedgerEntry.deleteMany();
  });

  it("computes running balance across entries", async () => {
    await prisma.$transaction(async (tx) => {
      await appendSupplierLedger(tx, supplierId, { type: "purchase", amountPaise: 80000 });
      await appendSupplierLedger(tx, supplierId, { type: "payment_out", amountPaise: -50000 });
      await appendSupplierLedger(tx, supplierId, { type: "debit_note", amountPaise: -10000 });
    });
    const entries = await prisma.supplierLedgerEntry.findMany({
      where: { supplierId },
      orderBy: { createdAt: "asc" }
    });
    expect(entries.map((e) => e.balanceAfter)).toEqual([80000, 30000, 20000]);
    expect(await getSupplierBalance(prisma, supplierId)).toBe(20000);
  });

  it("returns zero balance when no entries exist", async () => {
    expect(await getSupplierBalance(prisma, supplierId)).toBe(0);
  });
});