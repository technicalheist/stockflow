/**
 * Money is stored as integer paise (1 INR = 100 paise).
 * Never use floating point for money.
 */
export declare const PAISE_PER_RUPEE = 100;
export type Rupees = number;
export type Paise = number;
/** Convert rupees (may contain decimals) to integer paise. Rounds half-up to nearest paisa. */
export declare function rupeesToPaise(rupees: Rupees): Paise;
/** Convert integer paise to rupees. */
export declare function paiseToRupees(paise: Paise): Rupees;
/** Format paise as INR currency string. */
export declare function formatPaise(paise: Paise, locale?: string): string;
/** Format paise as a compact number string (no currency symbol). */
export declare function formatPaiseNumber(paise: Paise): string;
export declare function isPaiseInteger(value: unknown): value is Paise;
export declare function add(a: Paise, b: Paise): Paise;
export declare function subtract(a: Paise, b: Paise): Paise;
export declare function multiplyPaise(paise: Paise, factor: number): Paise;
//# sourceMappingURL=money.d.ts.map