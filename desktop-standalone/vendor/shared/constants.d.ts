export declare const PAYMENT_METHODS: readonly ["cash", "card", "upi", "credit", "bank_transfer"];
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export declare const PAYMENT_STATUS: readonly ["unpaid", "partial", "paid", "refunded"];
export type PaymentStatus = (typeof PAYMENT_STATUS)[number];
export declare const DOCUMENT_STATUS: readonly ["draft", "completed", "partially_returned", "returned", "cancelled"];
export type DocumentStatus = (typeof DOCUMENT_STATUS)[number];
export declare const INVOICE_STATUS: readonly ["active", "cancelled"];
export type InvoiceStatus = (typeof INVOICE_STATUS)[number];
export declare const MOVEMENT_TYPES: readonly ["opening_stock", "purchase", "purchase_return", "sale", "sales_return", "adjustment", "damage", "expiry", "transfer_out", "transfer_in", "sale_cancellation", "purchase_cancellation"];
export type MovementType = (typeof MOVEMENT_TYPES)[number];
export declare const STOCK_STATUS: readonly ["healthy", "low", "out_of_stock"];
export type StockStatus = (typeof STOCK_STATUS)[number];
export declare const GST_TYPES: readonly ["cgst_sgst", "igst", "none"];
export type GstType = (typeof GST_TYPES)[number];
export declare const PRICE_MODES: readonly ["inclusive", "exclusive"];
export type PriceMode = (typeof PRICE_MODES)[number];
export declare const TRANSACTION_TYPES: readonly ["sale", "purchase", "payment_in", "payment_out", "credit_note", "debit_note", "opening_balance"];
export type TransactionType = (typeof TRANSACTION_TYPES)[number];
export declare const CUSTOMER_TYPES: readonly ["retail", "wholesale", "distributor", "walk_in"];
export type CustomerType = (typeof CUSTOMER_TYPES)[number];
export declare const STOCK_TRANSFER_STATUS: readonly ["draft", "dispatched", "received", "cancelled"];
export type StockTransferStatus = (typeof STOCK_TRANSFER_STATUS)[number];
export declare const NOTIFICATION_TYPES: readonly ["low_stock", "out_of_stock", "customer_due", "supplier_due", "overdue_payment", "expiry", "stock_adjustment", "invoice_cancellation", "purchase_received", "sale_completed"];
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];
export declare const NOTIFICATION_LEVELS: readonly ["info", "warning", "critical"];
export type NotificationLevel = (typeof NOTIFICATION_LEVELS)[number];
export declare const AUDIT_ACTIONS: readonly ["create", "update", "delete", "deactivate", "activate", "complete", "cancel", "adjust", "login", "logout", "import", "export", "payment", "return"];
export type AuditAction = (typeof AUDIT_ACTIONS)[number];
export declare const DEFAULT_UNITS: readonly ["piece", "kg", "gram", "litre", "ml", "box", "pack", "dozen", "meter", "set", "bottle", "bag"];
export declare const DEFAULT_GST_RATES: readonly [0, 5, 12, 18, 28];
/** Monetary constants */
export declare const ZERO_PAISE = 0;
/** Business feature flag keys (Settings > Features). */
export declare const FEATURE_KEYS: readonly ["products", "sales", "purchases", "returns", "inventory", "customers", "suppliers", "reports", "users", "roles", "audit", "master_data", "notifications", "exports", "email_notifications"];
export type FeatureKey = (typeof FEATURE_KEYS)[number];
/** Email notification feature keys (Settings > Email notifications). */
export declare const EMAIL_FEATURE_KEYS: readonly ["low_stock", "out_of_stock", "customer_due", "supplier_due", "overdue_payment", "sale_completed", "purchase_received", "stock_adjustment", "invoice_cancellation"];
export type EmailFeatureKey = (typeof EMAIL_FEATURE_KEYS)[number];
/** Global system settings (SystemSetting table). */
export declare const SYSTEM_SETTING_KEYS: {
    readonly PUBLIC_REGISTRATION: "public_registration";
};
//# sourceMappingURL=constants.d.ts.map