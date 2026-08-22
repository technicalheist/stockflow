/**
 * Money is stored as integer paise (1 INR = 100 paise).
 * Never use floating point for money.
 */
export const PAISE_PER_RUPEE = 100;

export type Rupees = number;
export type Paise = number;

/** Convert rupees (may contain decimals) to integer paise. Rounds half-up to nearest paisa. */
export function rupeesToPaise(rupees: Rupees): Paise {
  if (!Number.isFinite(rupees)) throw new Error("Invalid monetary value");
  return Math.round(rupees * PAISE_PER_RUPEE);
}

/** Convert integer paise to rupees. */
export function paiseToRupees(paise: Paise): Rupees {
  return paise / PAISE_PER_RUPEE;
}

/** Format paise as INR currency string. */
export function formatPaise(paise: Paise, locale = "en-IN"): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2
  }).format(paise / PAISE_PER_RUPEE);
}

/** Format paise as a compact number string (no currency symbol). */
export function formatPaiseNumber(paise: Paise): string {
  return (paise / PAISE_PER_RUPEE).toFixed(2);
}

export function isPaiseInteger(value: unknown): value is Paise {
  return typeof value === "number" && Number.isSafeInteger(value);
}

export function add(a: Paise, b: Paise): Paise {
  return a + b;
}

export function subtract(a: Paise, b: Paise): Paise {
  return a - b;
}

export function multiplyPaise(paise: Paise, factor: number): Paise {
  return Math.round(paise * factor);
}