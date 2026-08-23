import { describe, expect, it } from "vitest";
import { ALL_PERMISSIONS, PERMISSIONS, ROLES, ROLE_PERMISSIONS } from "./permissions.js";
describe("permission model", () => {
    it("every permission has a human-readable label", () => {
        for (const key of ALL_PERMISSIONS) {
            expect(typeof PERMISSIONS[key]).toBe("string");
            expect(PERMISSIONS[key].length).toBeGreaterThan(0);
        }
    });
    it("administrator has full access", () => {
        expect(ROLE_PERMISSIONS[ROLES.ADMINISTRATOR]).toEqual(ALL_PERMISSIONS);
    });
    it("sensitive operations are restricted from billing staff", () => {
        const billing = new Set(ROLE_PERMISSIONS[ROLES.BILLING_STAFF]);
        expect(billing.has("inventory:adjust")).toBe(false);
        expect(billing.has("sales:cancel")).toBe(false);
        expect(billing.has("purchases:create")).toBe(false);
        expect(billing.has("products:price")).toBe(false);
        expect(billing.has("users:manage")).toBe(false);
        expect(billing.has("reports:view")).toBe(false);
    });
    it("inventory staff cannot sell or purchase", () => {
        const inv = new Set(ROLE_PERMISSIONS[ROLES.INVENTORY_STAFF]);
        expect(inv.has("sales:create")).toBe(false);
        expect(inv.has("purchases:create")).toBe(false);
        expect(inv.has("inventory:adjust")).toBe(true);
        expect(inv.has("inventory:transfer")).toBe(true);
    });
    it("manager has broad operational access without user management", () => {
        const manager = new Set(ROLE_PERMISSIONS[ROLES.MANAGER]);
        expect(manager.has("sales:create")).toBe(true);
        expect(manager.has("purchases:create")).toBe(true);
        expect(manager.has("inventory:adjust")).toBe(true);
        expect(manager.has("reports:view")).toBe(true);
        expect(manager.has("users:manage")).toBe(false);
        expect(manager.has("roles:manage")).toBe(false);
    });
    it("all role permission sets reference valid permissions", () => {
        for (const role of Object.values(ROLES)) {
            for (const p of ROLE_PERMISSIONS[role]) {
                expect(ALL_PERMISSIONS).toContain(p);
            }
        }
    });
});
//# sourceMappingURL=permissions.test.js.map