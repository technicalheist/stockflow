/**
 * Permission model. Every sensitive operation is guarded by a permission.
 * The API enforces these server-side; the UI only uses them for visibility.
 */
export const PERMISSIONS = {
    // Dashboard & reports
    "dashboard:view": "View dashboard",
    "reports:view": "View reports",
    "reports:export": "Export reports",
    // Products & catalog
    "products:view": "View products",
    "products:create": "Create products",
    "products:update": "Update products",
    "products:delete": "Delete products",
    "products:price": "Update product prices",
    "products:import": "Import products",
    "products:export": "Export products",
    // Inventory
    "inventory:view": "View inventory",
    "inventory:adjust": "Adjust stock",
    "inventory:receive": "Receive stock",
    "inventory:transfer": "Transfer stock",
    "inventory:damage": "Record damaged stock",
    "inventory:movements:view": "View stock movements",
    // Contacts
    "customers:view": "View customers",
    "customers:create": "Create customers",
    "customers:update": "Update customers",
    "customers:delete": "Delete customers",
    "suppliers:view": "View suppliers",
    "suppliers:create": "Create suppliers",
    "suppliers:update": "Update suppliers",
    "suppliers:delete": "Delete suppliers",
    // Sales & billing
    "sales:view": "View sales",
    "sales:create": "Create sales",
    "sales:cancel": "Cancel sales",
    "sales:returns": "Process sales returns",
    "invoices:view": "View invoices",
    "invoices:print": "Print invoices",
    "invoices:cancel": "Cancel invoices",
    // Purchases
    "purchases:view": "View purchases",
    "purchases:create": "Create purchases",
    "purchases:cancel": "Cancel purchases",
    "purchases:returns": "Process purchase returns",
    // Payments
    "payments:create": "Record payments",
    "payments:view": "View payments",
    // People & roles
    "users:view": "View users",
    "users:manage": "Manage users",
    "roles:view": "View roles",
    "roles:manage": "Manage roles",
    // Business
    "business:settings": "Manage business settings",
    "business:manage": "Manage business",
    "locations:view": "View locations",
    "locations:manage": "Manage locations",
    // Operations
    "audit:view": "View audit history",
    "notifications:view": "View notifications",
    "tax:manage": "Manage tax configuration",
    "data:export": "Export business data"
};
export const ALL_PERMISSIONS = Object.keys(PERMISSIONS);
/** Default role definitions. */
export const ROLES = {
    ADMINISTRATOR: "administrator",
    MANAGER: "manager",
    BILLING_STAFF: "billing_staff",
    INVENTORY_STAFF: "inventory_staff"
};
export const ROLE_PERMISSIONS = {
    [ROLES.ADMINISTRATOR]: ALL_PERMISSIONS,
    [ROLES.MANAGER]: [
        "dashboard:view",
        "reports:view",
        "reports:export",
        "products:view",
        "products:create",
        "products:update",
        "products:price",
        "products:import",
        "products:export",
        "inventory:view",
        "inventory:adjust",
        "inventory:receive",
        "inventory:transfer",
        "inventory:damage",
        "inventory:movements:view",
        "customers:view",
        "customers:create",
        "customers:update",
        "suppliers:view",
        "suppliers:create",
        "suppliers:update",
        "sales:view",
        "sales:create",
        "sales:returns",
        "invoices:view",
        "invoices:print",
        "purchases:view",
        "purchases:create",
        "purchases:returns",
        "payments:create",
        "payments:view",
        "locations:view",
        "audit:view",
        "notifications:view",
        "data:export"
    ],
    [ROLES.BILLING_STAFF]: [
        "dashboard:view",
        "products:view",
        "customers:view",
        "customers:create",
        "sales:view",
        "sales:create",
        "invoices:view",
        "invoices:print",
        "payments:create",
        "payments:view",
        "notifications:view"
    ],
    [ROLES.INVENTORY_STAFF]: [
        "dashboard:view",
        "products:view",
        "products:update",
        "inventory:view",
        "inventory:adjust",
        "inventory:receive",
        "inventory:transfer",
        "inventory:damage",
        "inventory:movements:view",
        "locations:view",
        "notifications:view"
    ]
};
//# sourceMappingURL=permissions.js.map