import { z } from "zod";

export interface TaxLineInput {
  quantity: number; // micro-units
  unitPricePaise: number; // agreed price per unit (before tax)
  discountPaise: number; // line-level discount in paise
  taxRatePercent: number; // effective tax rate (e.g. 18)
}

export interface TaxResult {
  /** Taxable amount after discount (the base on which tax is computed). */
  taxablePaise: number;
  /** Total tax for the line. */
  taxPaise: number;
  /** Line total after tax (for exclusive pricing) or inclusive total split. */
  lineTotalPaise: number;
}

const SCALE = 100;

function roundPaise(value: number): number {
  return Math.round(value);
}

/**
 * GST calculation service — the single source of truth for tax math.
 *
 * Modes:
 *  - exclusive: unitPricePaise is before tax; tax is added on top.
 *  - inclusive: unitPricePaise includes tax; the tax component is derived
 *    via the formula price * rate / (100 + rate).
 *
 * Tax is split into CGST/SGST halves (or IGST when type is "igst").
 */
export class TaxService {
  constructor(private readonly priceMode: "inclusive" | "exclusive" = "inclusive") {}

  calculateLine(input: TaxLineInput): TaxResult {
    const { quantity, unitPricePaise, discountPaise, taxRatePercent } = input;
    if (quantity <= 0) throw new Error("Quantity must be positive");
    if (unitPricePaise < 0) throw new Error("Price cannot be negative");
    if (taxRatePercent < 0) throw new Error("Tax rate cannot be negative");

    const gross = quantity * unitPricePaise;
    const taxable = Math.max(0, gross - discountPaise);

    let taxPaise: number;
    if (taxRatePercent === 0) {
      taxPaise = 0;
    } else if (this.priceMode === "exclusive") {
      taxPaise = roundPaise((taxable * taxRatePercent) / 100);
    } else {
      taxPaise = roundPaise((taxable * taxRatePercent) / (100 + taxRatePercent));
    }

    const lineTotalPaise = this.priceMode === "exclusive" ? taxable + taxPaise : taxable;

    return {
      taxablePaise: taxable,
      taxPaise,
      lineTotalPaise
    };
  }

  /**
   * Split total tax into CGST/SGST (half each) or IGST (full).
   * Odd remainders keep the extra paisa on CGST.
   */
  splitTax(totalTaxPaise: number, type: "cgst_sgst" | "igst" | "none"): {
    cgstPaise: number;
    sgstPaise: number;
    igstPaise: number;
  } {
    if (type === "igst") return { cgstPaise: 0, sgstPaise: 0, igstPaise: totalTaxPaise };
    if (type === "none") return { cgstPaise: 0, sgstPaise: 0, igstPaise: 0 };
    const half = Math.floor(totalTaxPaise / 2);
    return { cgstPaise: totalTaxPaise - half, sgstPaise: half, igstPaise: 0 };
  }

  /** Document-level totals from line results. */
  summarize(
    lines: TaxResult[],
    documentDiscountPaise: number,
    additionalChargesPaise = 0
  ): {
    subtotalPaise: number;
    taxPaise: number;
    totalPaise: number;
  } {
    const subtotal = lines.reduce((sum, l) => sum + l.lineTotalPaise, 0);
    const tax = lines.reduce((sum, l) => sum + l.taxPaise, 0);
    const afterDiscount = Math.max(0, subtotal - documentDiscountPaise);
    return {
      subtotalPaise: subtotal,
      taxPaise: tax,
      totalPaise: afterDiscount + tax + additionalChargesPaise
    };
  }
}

export const taxRateSchema = z.object({
  rate: z.coerce.number().min(0).max(100),
  type: z.enum(["cgst_sgst", "igst", "none"])
});

/** Validate that a rate matches the allowed GST slab set. */
export function isValidGstRate(rate: number): boolean {
  return [0, 5, 12, 18, 28].includes(rate);
}