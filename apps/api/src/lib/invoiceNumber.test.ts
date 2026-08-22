import { describe, expect, it, beforeAll, beforeEach } from "vitest";
import { prisma } from "./prisma.js";
import { resetDb, createBusinessFixture } from "../test/helpers.js";
import { nextInvoiceNumber } from "./invoiceNumber.js";

describe("nextInvoiceNumber", () => {
  let businessId: string;

  beforeAll(async () => {
    await resetDb();
    const fixture = await createBusinessFixture();
    businessId = fixture.businessId;
  });

  beforeEach(async () => {
    await prisma.invoiceSeries.updateMany({
      where: { businessId },
      data: { nextNumber: 1 }
    });
  });

  it("generates padded sequential numbers", async () => {
    const numbers = await prisma.$transaction(async (tx) => {
      const results = [];
      for (let i = 0; i < 3; i++) {
        results.push(await nextInvoiceNumber(tx, businessId, "INV"));
      }
      return results;
    });
    expect(numbers.map((r) => r.number)).toEqual(["INV-00001", "INV-00002", "INV-00003"]);
  });

  it("uses the configured prefix", async () => {
    const { number } = await prisma.$transaction(async (tx) =>
      nextInvoiceNumber(tx, businessId, "SALE")
    );
    expect(number.startsWith("SALE-")).toBe(true);
  });

  it("never duplicates under concurrent calls (atomic increment)", async () => {
    const results = await prisma.$transaction(async (tx) => {
      const batch = await Promise.all(
        Array.from({ length: 10 }, () => nextInvoiceNumber(tx, businessId, "INV"))
      );
      return batch;
    });
    const numbers = results.map((r) => r.number);
    expect(new Set(numbers).size).toBe(10);
    expect(numbers).toEqual(Array.from({ length: 10 }, (_, i) => `INV-${String(i + 1).padStart(5, "0")}`));
  });
});