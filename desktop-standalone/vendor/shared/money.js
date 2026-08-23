/**
 * Money is stored as integer paise (1 INR = 100 paise).
 * Never use floating point for money.
 */
export const PAISE_PER_RUPEE = 100;
/** Convert rupees (may contain decimals) to integer paise. Rounds half-up to nearest paisa. */
export function rupeesToPaise(rupees) {
    if (!Number.isFinite(rupees))
        throw new Error("Invalid monetary value");
    return Math.round(rupees * PAISE_PER_RUPEE);
}
/** Convert integer paise to rupees. */
export function paiseToRupees(paise) {
    return paise / PAISE_PER_RUPEE;
}
/** Format paise as INR currency string. */
export function formatPaise(paise, locale = "en-IN") {
    return new Intl.NumberFormat(locale, {
        style: "currency",
        currency: "INR",
        minimumFractionDigits: 2
    }).format(paise / PAISE_PER_RUPEE);
}
/** Format paise as a compact number string (no currency symbol). */
export function formatPaiseNumber(paise) {
    return (paise / PAISE_PER_RUPEE).toFixed(2);
}
export function isPaiseInteger(value) {
    return typeof value === "number" && Number.isSafeInteger(value);
}
export function add(a, b) {
    return a + b;
}
export function subtract(a, b) {
    return a - b;
}
export function multiplyPaise(paise, factor) {
    return Math.round(paise * factor);
}
//# sourceMappingURL=money.js.map