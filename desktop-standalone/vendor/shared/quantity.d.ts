/**
 * Quantities are fixed-precision decimals (4 decimal places internally).
 * Represented as integer micro-units to avoid floating point drift.
 */
export declare const QUANTITY_SCALE = 10000;
export type Quantity = number;
/** Parse a decimal string/number into micro-unit integer quantity. */
export declare function parseQuantity(value: number | string): Quantity;
export declare function toDecimal(qty: Quantity): number;
export declare function formatQuantity(qty: Quantity, maxDecimals?: number): string;
export declare function quantityFromDecimal(decimal: number): Quantity;
export declare function addQuantity(a: Quantity, b: Quantity): Quantity;
export declare function subtractQuantity(a: Quantity, b: Quantity): Quantity;
//# sourceMappingURL=quantity.d.ts.map