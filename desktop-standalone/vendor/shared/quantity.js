/**
 * Quantities are fixed-precision decimals (4 decimal places internally).
 * Represented as integer micro-units to avoid floating point drift.
 */
export const QUANTITY_SCALE = 10_000;
/** Parse a decimal string/number into micro-unit integer quantity. */
export function parseQuantity(value) {
    const n = typeof value === "string" ? Number(value) : value;
    if (!Number.isFinite(n))
        throw new Error("Invalid quantity");
    const micro = Math.round(n * QUANTITY_SCALE);
    if (!Number.isSafeInteger(micro))
        throw new Error("Quantity out of range");
    return micro;
}
export function toDecimal(qty) {
    return qty / QUANTITY_SCALE;
}
export function formatQuantity(qty, maxDecimals = 2) {
    const dec = toDecimal(qty);
    return new Intl.NumberFormat("en-IN", {
        maximumFractionDigits: maxDecimals,
        minimumFractionDigits: 0
    }).format(dec);
}
export function quantityFromDecimal(decimal) {
    return parseQuantity(decimal);
}
export function addQuantity(a, b) {
    return a + b;
}
export function subtractQuantity(a, b) {
    return a - b;
}
//# sourceMappingURL=quantity.js.map