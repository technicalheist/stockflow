package com.technicalheist.stockflow.core.constants

/**
 * Business & domain constants mirrored from packages/shared/src/constants.ts & permissions.ts.
 * Totals, tax, and inventory balances are always server-authoritative.
 */
object StockFlowConstants {
  const val PAISE_PER_RUPEE = 100L
  const val QUANTITY_SCALE = 10_000L

  val PAYMENT_METHODS = listOf("cash", "card", "upi", "credit", "bank_transfer")
  val PAYMENT_METHOD_LABELS = mapOf(
    "cash" to "Cash",
    "card" to "Card",
    "upi" to "UPI",
    "credit" to "Credit",
    "bank_transfer" to "Bank Transfer",
  )

  val CUSTOMER_TYPES = listOf("retail", "wholesale", "distributor", "walk_in")
  val GST_TYPES = listOf("cgst_sgst", "igst", "none")
  val DEFAULT_GST_RATES = listOf(0.0, 5.0, 12.0, 18.0, 28.0)

  val FEATURE_KEYS = listOf(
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
    "email_notifications",
  )

  val FEATURE_LABELS = mapOf(
    "products" to "Products & Catalog",
    "sales" to "Sales & Billing",
    "purchases" to "Purchases",
    "returns" to "Sales & Purchase Returns",
    "inventory" to "Inventory & Stock",
    "customers" to "Customers",
    "suppliers" to "Suppliers",
    "reports" to "Business Reports",
    "users" to "Users",
    "roles" to "Roles & Permissions",
    "audit" to "Audit History",
    "master_data" to "Master Data",
    "notifications" to "Notifications & Alerts",
    "exports" to "Data Export",
    "email_notifications" to "Email Notifications",
  )

  val EMAIL_FEATURE_KEYS = listOf(
    "low_stock",
    "out_of_stock",
    "customer_due",
    "supplier_due",
    "overdue_payment",
    "sale_completed",
    "purchase_received",
    "stock_adjustment",
    "invoice_cancellation",
  )

  val EMAIL_FEATURE_LABELS = mapOf(
    "low_stock" to "Low stock alerts",
    "out_of_stock" to "Out-of-stock alerts",
    "customer_due" to "Customer payment dues",
    "supplier_due" to "Supplier payment dues",
    "overdue_payment" to "Overdue payments",
    "sale_completed" to "Sale completed",
    "purchase_received" to "Purchase received",
    "stock_adjustment" to "Stock adjustments",
    "invoice_cancellation" to "Invoice cancellations",
  )

  val ALL_PERMISSIONS = listOf(
    "dashboard:view", "reports:view", "reports:export",
    "products:view", "products:create", "products:update", "products:delete",
    "products:price", "products:import", "products:export",
    "inventory:view", "inventory:adjust", "inventory:receive",
    "inventory:transfer", "inventory:damage", "inventory:movements:view",
    "customers:view", "customers:create", "customers:update", "customers:delete",
    "suppliers:view", "suppliers:create", "suppliers:update", "suppliers:delete",
    "sales:view", "sales:create", "sales:cancel", "sales:returns",
    "invoices:view", "invoices:print", "invoices:cancel",
    "purchases:view", "purchases:create", "purchases:cancel", "purchases:returns",
    "payments:create", "payments:view",
    "users:view", "users:manage", "roles:view", "roles:manage",
    "business:settings", "business:manage", "locations:view", "locations:manage",
    "audit:view", "notifications:view", "tax:manage", "data:export",
  )
}
