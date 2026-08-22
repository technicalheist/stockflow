import { describe, expect, it } from "vitest";
import { TaxService, isValidGstRate, taxRateSchema } from "./tax.js";

describe("TaxService (exclusive pricing)", () => {
  const service = new TaxService("exclusive");

  it("computes tax on top of price", () => {
    const r = service.calculateLine({
      quantity: 10000,
      unitPricePaise: 10000,
      discountPaise: 0,
      taxRatePercent: 18
    });
    expect(r.taxablePaise).toBe(10000); // 1 unit @ 10000
    expect(r.taxPaise).toBe(1800);
    expect(r.lineTotalPaise).toBe(11800);
  });

  it("applies line discount before tax", () => {
    const r = service.calculateLine({
      quantity: 20000,
      unitPricePaise: 10000,
      discountPaise: 10000,
      taxRatePercent: 18
    });
    expect(r.taxablePaise).toBe(10000);
    expect(r.taxPaise).toBe(1800);
    expect(r.lineTotalPaise).toBe(11800);
  });

  it("returns zero tax for exempt rates", () => {
    const r = service.calculateLine({
      quantity: 10000,
      unitPricePaise: 5000,
      discountPaise: 0,
      taxRatePercent: 0
    });
    expect(r.taxPaise).toBe(0);
    expect(r.lineTotalPaise).toBe(5000);
  });

  it("rejects invalid inputs", () => {
    expect(() =>
      service.calculateLine({ quantity: 0, unitPricePaise: 1, discountPaise: 0, taxRatePercent: 18 })
    ).toThrow();
    expect(() =>
      service.calculateLine({ quantity: 1, unitPricePaise: -5, discountPaise: 0, taxRatePercent: 18 })
    ).toThrow();
    expect(() =>
      service.calculateLine({ quantity: 1, unitPricePaise: 5, discountPaise: 0, taxRatePercent: -1 })
    ).toThrow();
  });
});

describe("TaxService (inclusive pricing)", () => {
  const service = new TaxService("inclusive");

  it("derives tax from inclusive price", () => {
    const r = service.calculateLine({
      quantity: 10000,
      unitPricePaise: 11800,
      discountPaise: 0,
      taxRatePercent: 18
    });
    expect(r.taxPaise).toBe(1800);
    expect(r.lineTotalPaise).toBe(11800);
  });

  it("rounds predictably", () => {
    const r = service.calculateLine({
      quantity: 30000,
      unitPricePaise: 9999,
      discountPaise: 0,
      taxRatePercent: 18
    });
    expect(r.taxPaise).toBe(Math.round((9999 * 3 * 18) / 118));
    expect(r.lineTotalPaise).toBe(29997);
  });
});

describe("TaxService.splitTax", () => {
  const service = new TaxService();

  it("splits CGST/SGST in half", () => {
    const split = service.splitTax(1800, "cgst_sgst");
    expect(split.cgstPaise).toBe(900);
    expect(split.sgstPaise).toBe(900);
    expect(split.igstPaise).toBe(0);
  });

  it("keeps odd remainder on CGST", () => {
    const split = service.splitTax(1801, "cgst_sgst");
    expect(split.cgstPaise).toBe(901);
    expect(split.sgstPaise).toBe(900);
  });

  it("puts full amount on IGST", () => {
    const split = service.splitTax(1800, "igst");
    expect(split.igstPaise).toBe(1800);
    expect(split.cgstPaise).toBe(0);
    expect(split.sgstPaise).toBe(0);
  });

  it("returns zeros for none", () => {
    const split = service.splitTax(1800, "none");
    expect(split).toEqual({ cgstPaise: 0, sgstPaise: 0, igstPaise: 0 });
  });
});

describe("TaxService.summarize", () => {
  const service = new TaxService();

  it("sums lines with document discount and charges", () => {
    const summary = service.summarize(
      [
        { taxablePaise: 10000, taxPaise: 1800, lineTotalPaise: 11800 },
        { taxablePaise: 5000, taxPaise: 250, lineTotalPaise: 5250 }
      ],
      1000,
      500
    );
    expect(summary.subtotalPaise).toBe(17050);
    expect(summary.taxPaise).toBe(2050);
    // Tax is already inside line totals; total = subtotal - discount + charges
    expect(summary.totalPaise).toBe(17050 - 1000 + 500);
  });

  it("never goes below zero after discount", () => {
    const summary = service.summarize(
      [{ taxablePaise: 100, taxPaise: 0, lineTotalPaise: 100 }],
      500
    );
    expect(summary.totalPaise).toBe(0 + 0);
  });
});

describe("isValidGstRate", () => {
  it("accepts standard slabs", () => {
    for (const rate of [0, 5, 12, 18, 28]) expect(isValidGstRate(rate)).toBe(true);
  });
  it("rejects non-slab rates", () => {
    expect(isValidGstRate(7)).toBe(false);
    expect(isValidGstRate(-1)).toBe(false);
  });
});

describe("taxRateSchema", () => {
  it("parses valid rate input", () => {
    const out = taxRateSchema.parse({ rate: "18", type: "cgst_sgst" });
    expect(out.rate).toBe(18);
  });
  it("rejects invalid type", () => {
    expect(() => taxRateSchema.parse({ rate: 18, type: "vat" })).toThrow();
  });
});