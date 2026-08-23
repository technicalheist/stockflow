export const PAYMENT_METHODS = ["cash", "card", "upi", "credit", "bank_transfer"];
export const PAYMENT_STATUS = ["unpaid", "partial", "paid", "refunded"];
export const DOCUMENT_STATUS = ["draft", "completed", "partially_returned", "returned", "cancelled"];
export const INVOICE_STATUS = ["active", "cancelled"];
export const MOVEMENT_TYPES = [
    "opening_stock",
    "purchase",
    "purchase_return",
    "sale",
    "sales_return",
    "adjustment",
    "damage",
    "expiry",
    "transfer_out",
    "transfer_in",
    "sale_cancellation",
    "purchase_cancellation"
];
export const STOCK_STATUS = ["healthy", "low", "out_of_stock"];
export const GST_TYPES = ["cgst_sgst", "igst", "none"];
export const PRICE_MODES = ["inclusive", "exclusive"];
export const TRANSACTION_TYPES = ["sale", "purchase", "payment_in", "payment_out", "credit_note", "debit_note", "opening_balance"];
export const CUSTOMER_TYPES = ["retail", "wholesale", "distributor", "walk_in"];
export const STOCK_TRANSFER_STATUS = ["draft", "dispatched", "received", "cancelled"];
export const NOTIFICATION_TYPES = [
    "low_stock",
    "out_of_stock",
    "customer_due",
    "supplier_due",
    "overdue_payment",
    "expiry",
    "stock_adjustment",
    "invoice_cancellation",
    "purchase_received",
    "sale_completed"
];
export const NOTIFICATION_LEVELS = ["info", "warning", "critical"];
export const AUDIT_ACTIONS = ["create", "update", "delete", "deactivate", "activate", "complete", "cancel", "adjust", "login", "logout", "import", "export", "payment", "return"];
export const DEFAULT_UNITS = ["piece", "kg", "gram", "litre", "ml", "box", "pack", "dozen", "meter", "set", "bottle", "bag"];
export const DEFAULT_GST_RATES = [0, 5, 12, 18, 28];
/** Monetary constants */
export const ZERO_PAISE = 0;
/** Business feature flag keys (Settings > Features). */
export const FEATURE_KEYS = [
    "products",
    "sales",
    "purchases",
    "returns",
    "inventory",
    "customers",
    "suppliers",
    "reports",
    "users",
    "roles",
    "audit",
    "master_data",
    "notifications",
    "exports",
    "email_notifications"
];
/** Email notification feature keys (Settings > Email notifications). */
export const EMAIL_FEATURE_KEYS = [
    "low_stock",
    "out_of_stock",
    "customer_due",
    "supplier_due",
    "overdue_payment",
    "sale_completed",
    "purchase_received",
    "stock_adjustment",
    "invoice_cancellation"
];
/** Global system settings (SystemSetting table). */
export const SYSTEM_SETTING_KEYS = {
    PUBLIC_REGISTRATION: "public_registration"
};
//# sourceMappingURL=constants.js.map