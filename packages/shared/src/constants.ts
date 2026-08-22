export const PAYMENT_METHODS = ["cash", "card", "upi", "credit", "bank_transfer"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_STATUS = ["unpaid", "partial", "paid", "refunded"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUS)[number];

export const DOCUMENT_STATUS = ["draft", "completed", "partially_returned", "returned", "cancelled"] as const;
export type DocumentStatus = (typeof DOCUMENT_STATUS)[number];

export const INVOICE_STATUS = ["active", "cancelled"] as const;
export type InvoiceStatus = (typeof INVOICE_STATUS)[number];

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
] as const;
export type MovementType = (typeof MOVEMENT_TYPES)[number];

export const STOCK_STATUS = ["healthy", "low", "out_of_stock"] as const;
export type StockStatus = (typeof STOCK_STATUS)[number];

export const GST_TYPES = ["cgst_sgst", "igst", "none"] as const;
export type GstType = (typeof GST_TYPES)[number];

export const PRICE_MODES = ["inclusive", "exclusive"] as const;
export type PriceMode = (typeof PRICE_MODES)[number];

export const TRANSACTION_TYPES = ["sale", "purchase", "payment_in", "payment_out", "credit_note", "debit_note", "opening_balance"] as const;
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

export const CUSTOMER_TYPES = ["retail", "wholesale", "distributor", "walk_in"] as const;
export type CustomerType = (typeof CUSTOMER_TYPES)[number];

export const STOCK_TRANSFER_STATUS = ["draft", "dispatched", "received", "cancelled"] as const;
export type StockTransferStatus = (typeof STOCK_TRANSFER_STATUS)[number];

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
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const NOTIFICATION_LEVELS = ["info", "warning", "critical"] as const;
export type NotificationLevel = (typeof NOTIFICATION_LEVELS)[number];

export const AUDIT_ACTIONS = ["create", "update", "delete", "deactivate", "activate", "complete", "cancel", "adjust", "login", "logout", "import", "export", "payment", "return"] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export const DEFAULT_UNITS = ["piece", "kg", "gram", "litre", "ml", "box", "pack", "dozen", "meter", "set", "bottle", "bag"] as const;

export const DEFAULT_GST_RATES = [0, 5, 12, 18, 28] as const;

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
] as const;
export type FeatureKey = (typeof FEATURE_KEYS)[number];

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
] as const;
export type EmailFeatureKey = (typeof EMAIL_FEATURE_KEYS)[number];

/** Global system settings (SystemSetting table). */
export const SYSTEM_SETTING_KEYS = {
  PUBLIC_REGISTRATION: "public_registration"
} as const;
