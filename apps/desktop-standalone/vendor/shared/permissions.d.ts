/**
 * Permission model. Every sensitive operation is guarded by a permission.
 * The API enforces these server-side; the UI only uses them for visibility.
 */
export declare const PERMISSIONS: {
    readonly "dashboard:view": "View dashboard";
    readonly "reports:view": "View reports";
    readonly "reports:export": "Export reports";
    readonly "products:view": "View products";
    readonly "products:create": "Create products";
    readonly "products:update": "Update products";
    readonly "products:delete": "Delete products";
    readonly "products:price": "Update product prices";
    readonly "products:import": "Import products";
    readonly "products:export": "Export products";
    readonly "inventory:view": "View inventory";
    readonly "inventory:adjust": "Adjust stock";
    readonly "inventory:receive": "Receive stock";
    readonly "inventory:transfer": "Transfer stock";
    readonly "inventory:damage": "Record damaged stock";
    readonly "inventory:movements:view": "View stock movements";
    readonly "customers:view": "View customers";
    readonly "customers:create": "Create customers";
    readonly "customers:update": "Update customers";
    readonly "customers:delete": "Delete customers";
    readonly "suppliers:view": "View suppliers";
    readonly "suppliers:create": "Create suppliers";
    readonly "suppliers:update": "Update suppliers";
    readonly "suppliers:delete": "Delete suppliers";
    readonly "sales:view": "View sales";
    readonly "sales:create": "Create sales";
    readonly "sales:cancel": "Cancel sales";
    readonly "sales:returns": "Process sales returns";
    readonly "invoices:view": "View invoices";
    readonly "invoices:print": "Print invoices";
    readonly "invoices:cancel": "Cancel invoices";
    readonly "purchases:view": "View purchases";
    readonly "purchases:create": "Create purchases";
    readonly "purchases:cancel": "Cancel purchases";
    readonly "purchases:returns": "Process purchase returns";
    readonly "payments:create": "Record payments";
    readonly "payments:view": "View payments";
    readonly "users:view": "View users";
    readonly "users:manage": "Manage users";
    readonly "roles:view": "View roles";
    readonly "roles:manage": "Manage roles";
    readonly "business:settings": "Manage business settings";
    readonly "business:manage": "Manage business";
    readonly "locations:view": "View locations";
    readonly "locations:manage": "Manage locations";
    readonly "audit:view": "View audit history";
    readonly "notifications:view": "View notifications";
    readonly "tax:manage": "Manage tax configuration";
    readonly "data:export": "Export business data";
};
export type Permission = keyof typeof PERMISSIONS;
export declare const ALL_PERMISSIONS: Permission[];
/** Default role definitions. */
export declare const ROLES: {
    readonly ADMINISTRATOR: "administrator";
    readonly MANAGER: "manager";
    readonly BILLING_STAFF: "billing_staff";
    readonly INVENTORY_STAFF: "inventory_staff";
};
export type RoleName = (typeof ROLES)[keyof typeof ROLES];
export declare const ROLE_PERMISSIONS: Record<RoleName, Permission[]>;
//# sourceMappingURL=permissions.d.ts.map