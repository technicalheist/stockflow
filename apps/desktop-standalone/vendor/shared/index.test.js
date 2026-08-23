import { describe, expect, it } from "vitest";
import { formatPaise, formatQuantity, multiplyPaise, paiseToRupees, parseQuantity, quantityFromDecimal, rupeesToPaise, toDecimal } from "./index";
describe("money", () => {
    it("converts rupees to paise", () => {
        expect(rupeesToPaise(100)).toBe(10000);
        expect(rupeesToPaise(99.99)).toBe(9999);
        expect(rupeesToPaise(0)).toBe(0);
        expect(rupeesToPaise(1.01)).toBe(101);
    });
    it("converts paise to rupees", () => {
        expect(paiseToRupees(10000)).toBe(100);
        expect(paiseToRupees(9999)).toBe(99.99);
    });
    it("round-trips", () => {
        expect(rupeesToPaise(paiseToRupees(123456))).toBe(123456);
    });
    it("rejects invalid values", () => {
        expect(() => rupeesToPaise(Number.NaN)).toThrow();
        expect(() => rupeesToPaise(Number.POSITIVE_INFINITY)).toThrow();
    });
    it("multiplies paise", () => {
        expect(multiplyPaise(10000, 0.18)).toBe(1800);
    });
    it("formats paise as INR", () => {
        expect(formatPaise(123456)).toContain("1,234.56");
    });
});
describe("quantity", () => {
    it("parses decimal quantities into micro-units", () => {
        expect(parseQuantity(1)).toBe(10000);
        expect(parseQuantity("1.5")).toBe(15000);
        expect(parseQuantity(0.0001)).toBe(1);
    });
    it("converts micro-units to decimal", () => {
        expect(toDecimal(15000)).toBe(1.5);
    });
    it("round-trips", () => {
        expect(quantityFromDecimal(toDecimal(123456))).toBe(123456);
    });
    it("rejects invalid quantities", () => {
        expect(() => parseQuantity(Number.NaN)).toThrow();
        expect(() => parseQuantity(Number.POSITIVE_INFINITY)).toThrow();
    });
    it("formats quantities", () => {
        expect(formatQuantity(15000)).toBe("1.5");
        expect(formatQuantity(10000)).toBe("1");
    });
});
//# sourceMappingURL=index.test.js.map