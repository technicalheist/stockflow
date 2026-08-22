export interface Data<T> {
  data: T;
}

export interface Paginated<T> {
  data: T[];
  pagination: { page: number; pageSize: number; total: number; pages: number };
}

export type PaymentMethod = "cash" | "card" | "upi" | "credit" | "bank_transfer";
export type StockStatus = "healthy" | "low" | "out_of_stock";
export type DocStatus = "draft" | "completed" | "partially_returned" | "returned" | "cancelled";

export interface RolePermission {
  id: string;
  roleId: string;
  permission: string;
}

export interface Role {
  id: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  permissions?: RolePermission[];
  _count?: { users: number };
}

export interface User {
  id: string;
  name: string;
  email: string;
  active: boolean;
  roleId: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  role?: { id: string; name: string };
}

export interface Business {
  id: string;
  name: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  gstin: string | null;
  timezone: string;
  currency: string;
  settings?: BusinessSettings;
  locations?: Location[];
  users?: Array<{ id: string; name: string; email: string; role: { name: string } }>;
}

export interface Location {
  id: string;
  businessId: string;
  name: string;
  type: "store" | "warehouse";
  address: string | null;
  isDefault: boolean;
  active: boolean;
  stockValue?: number;
  _count?: { sales: number; purchases: number };
}

export interface BusinessSettings {
  invoicePrefix: string;
  invoiceFooter: string | null;
  invoiceTerms: string | null;
  defaultMinimumStock: number;
  allowNegativeStock: boolean;
  taxInclusivePricing: boolean;
  defaultPaymentMethods: string[];
  invoiceSeries?: InvoiceSeries[];
}

export interface InvoiceSeries {
  id: string;
  businessId: string;
  locationId: string | null;
  name: string;
  prefix: string;
  nextNumber: number;
  padding: number;
  active: boolean;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  parentId: string | null;
  _count?: { products: number };
}

export interface Brand {
  id: string;
  name: string;
  _count?: { products: number };
}

export interface Unit {
  id: string;
  name: string;
  shortName: string;
}

export interface TaxRate {
  id: string;
  name: string;
  rate: number;
  type: "cgst_sgst" | "igst" | "none";
  isDefault: boolean;
  active?: boolean;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  productCode: string | null;
  barcode: string | null;
  description: string | null;
  categoryId: string | null;
  brandId: string | null;
  unitId: string | null;
  purchasePrice: number;
  sellingPrice: number;
  mrp: number;
  taxRateId: string | null;
  hsnCode: string | null;
  minimumStock: number;
  active: boolean;
  hasImage: boolean;
  createdAt: string;
  updatedAt: string;
  category?: Category | null;
  brand?: Brand | null;
  unit?: Unit | null;
  taxRate?: TaxRate | null;
  balances?: InventoryBalance[];
  currentStock?: number;
  stockStatus?: StockStatus;
}

export interface Customer {
  id: string;
  name: string;
  code: string | null;
  mobile: string | null;
  email: string | null;
  address: string | null;
  gstin: string | null;
  type: "retail" | "wholesale" | "distributor" | "walk_in";
  creditLimit: number;
  openingBalance: number;
  active: boolean;
  createdAt: string;
  balance?: number;
}

export interface CustomerProfile extends Customer {
  totalPurchases: number;
  totalInvoices: number;
  amountPaid: number;
  amountDue: number;
  ledger: LedgerEntry[];
  sales: Sale[];
  returns: SalesReturn[];
  payments: Payment[];
}

export interface Supplier {
  id: string;
  name: string;
  code: string | null;
  contactPerson: string | null;
  mobile: string | null;
  email: string | null;
  address: string | null;
  gstin: string | null;
  openingBalance: number;
  active: boolean;
  createdAt: string;
  balance?: number;
}

export interface SupplierProfile extends Supplier {
  totalPurchases: number;
  purchaseInvoices: number;
  amountPaid: number;
  amountPayable: number;
  ledger: SupplierLedgerEntry[];
  purchases: Purchase[];
  returns: PurchaseReturn[];
  payments: PurchasePayment[];
}

export interface LedgerEntry {
  id: string;
  customerId: string;
  type: string;
  amountPaise: number;
  balanceAfter: number;
  referenceType: string | null;
  referenceId: string | null;
  referenceNumber: string | null;
  note: string | null;
  createdAt: string;
}

export interface SupplierLedgerEntry {
  id: string;
  supplierId: string;
  type: string;
  amountPaise: number;
  balanceAfter: number;
  referenceType: string | null;
  referenceId: string | null;
  referenceNumber: string | null;
  note: string | null;
  createdAt: string;
}

export interface Invoice {
  id: string;
  businessId: string;
  saleId: string;
  number: string;
  seriesId: string | null;
  status: "active" | "cancelled";
  issuedAt: string;
  cancelledAt: string | null;
  sale?: Sale;
}

export interface Sale {
  id: string;
  businessId: string;
  locationId: string;
  customerId: string | null;
  status: DocStatus;
  subtotalPaise: number;
  discountPaise: number;
  taxPaise: number;
  totalPaise: number;
  amountPaidPaise: number;
  amountDuePaise: number;
  notes: string | null;
  cancelledReason: string | null;
  cancelledAt: string | null;
  completedAt: string | null;
  createdAt: string;
  invoice?: Invoice | null;
  customer?: Customer | null;
  location?: Location | { name: string } | null;
  lines?: SaleLine[];
  payments?: Payment[];
  returns?: SalesReturn[];
}

export interface SaleLine {
  id: string;
  saleId: string;
  productId: string;
  quantity: number;
  unitPricePaise: number;
  discountPaise: number;
  taxRatePercent: number;
  taxPaise: number;
  lineTotalPaise: number;
  returnedQuantity: number;
  product?: Product | null;
}

export interface Payment {
  id: string;
  businessId: string;
  saleId: string | null;
  customerId: string | null;
  method: string;
  amountPaise: number;
  status: string;
  reference: string | null;
  receivedAt: string;
}

export interface Purchase {
  id: string;
  businessId: string;
  locationId: string;
  supplierId: string;
  status: DocStatus;
  subtotalPaise: number;
  discountPaise: number;
  additionalChargesPaise: number;
  taxPaise: number;
  totalPaise: number;
  amountPaidPaise: number;
  amountDuePaise: number;
  notes: string | null;
  cancelledReason: string | null;
  cancelledAt: string | null;
  completedAt: string | null;
  createdAt: string;
  supplier?: Supplier | null;
  location?: Location | { name: string } | null;
  lines?: PurchaseLine[];
  payments?: PurchasePayment[];
  returns?: PurchaseReturn[];
}

export interface PurchaseLine {
  id: string;
  purchaseId: string;
  productId: string;
  quantity: number;
  unitPricePaise: number;
  discountPaise: number;
  taxRatePercent: number;
  taxPaise: number;
  lineTotalPaise: number;
  returnedQuantity: number;
  product?: Product | null;
}

export interface PurchasePayment {
  id: string;
  businessId: string;
  purchaseId: string;
  supplierId: string;
  method: string;
  amountPaise: number;
  reference: string | null;
  paidAt: string;
}

export interface SalesReturn {
  id: string;
  businessId: string;
  saleId: string;
  invoiceId: string | null;
  customerId: string | null;
  reason: string | null;
  refundMethod: string;
  refundAmountPaise: number;
  status: string;
  createdAt: string;
  sale?: Sale | null;
  customer?: { name: string } | null;
  lines?: SalesReturnLine[];
}

export interface SalesReturnLine {
  id: string;
  returnId: string;
  saleLineId: string;
  productId: string;
  quantity: number;
  refundPaise: number;
  product?: Product | null;
}

export interface PurchaseReturn {
  id: string;
  businessId: string;
  purchaseId: string;
  supplierId: string;
  reason: string | null;
  creditMethod: string;
  creditAmountPaise: number;
  status: string;
  createdAt: string;
  purchase?: Purchase | null;
  supplier?: { name: string } | null;
  lines?: PurchaseReturnLine[];
}

export interface PurchaseReturnLine {
  id: string;
  returnId: string;
  purchaseLineId: string;
  productId: string;
  quantity: number;
  creditPaise: number;
  product?: Product | null;
}

export interface InventoryBalance {
  id: string;
  productId: string;
  locationId: string;
  quantity: number;
  updatedAt: string;
  location?: Location;
}

export interface InventoryMovement {
  id: string;
  productId: string;
  locationId: string;
  type: string;
  quantityDelta: number;
  balanceBefore: number;
  balanceAfter: number;
  unitCostPaise: number;
  referenceType: string | null;
  referenceId: string | null;
  referenceNumber: string | null;
  reason: string | null;
  createdAt: string;
  product?: { name: string; sku: string } | null;
  location?: { name: string } | null;
}

export interface StockTransfer {
  id: string;
  businessId: string;
  fromLocationId: string;
  toLocationId: string;
  status: "draft" | "dispatched" | "received" | "cancelled";
  note: string | null;
  createdAt: string;
  completedAt: string | null;
  cancelledAt: string | null;
  fromLocation?: { name: string } | null;
  toLocation?: { name: string } | null;
  lines?: StockTransferLine[];
}

export interface StockTransferLine {
  id: string;
  transferId: string;
  productId: string;
  quantity: number;
  receivedQuantity: number;
  product?: { name: string; sku: string } | null;
}

export interface InventoryStockRow {
  productId: string;
  name: string;
  sku: string;
  unit: string;
  quantity: number;
  minimumStock: number;
  sellingPrice: number;
  purchasePrice: number;
  stockValue: number;
  status: StockStatus;
  active: boolean;
  locations: Array<{ locationId: string; name: string; quantity: number }>;
}

export interface InventoryStockResponse extends Paginated<InventoryStockRow> {
  summary: { totalProducts: number; lowStock: number; outOfStock: number; totalValue: number };
}

export interface DashboardData {
  stats: {
    todaySales: number;
    todaySalesCount: number;
    todayPurchases: number;
    todayInvoices: number;
    totalProducts: number;
    totalInventoryValue: number;
    lowStockProducts: number;
    outOfStockProducts: number;
    pendingCustomerPayments: number;
    pendingSupplierPayments: number;
    totalCustomers: number;
    totalSuppliers: number;
  };
  analytics: {
    grossProfitPaise: number;
    grossMargin: number;
    monthRevenuePaise: number;
    monthSalesPaise: number;
    monthPurchasesPaise: number;
    byPaymentMethod: Array<{ method: string; _sum: { amountPaise: number } }>;
    monthlyTrend: Array<{ month: string; salesPaise: number; purchasesPaise: number }>;
  };
  trend: Array<{ date: string; salesPaise: number; purchasesPaise: number }>;
  topProducts: Array<{ productId: string; name: string; sku: string; quantity: number; amountPaise: number }>;
  lowStock: Array<{ id: string; name: string; sku: string; quantity: number; minimumStock: number; unit: string }>;
  stockStatusCounts: { healthy: number; low: number; outOfStock: number };
  recentSales: Sale[];
  recentInvoices: Invoice[];
}

export interface MeUser {
  id: string;
  name: string;
  email: string;
  active: boolean;
  role: { id: string; name: string; isSystem: boolean; permissions: RolePermission[] } | null;
  business: Business | null;
}

export interface Notification {
  id: string;
  businessId: string | null;
  userId: string | null;
  type: string;
  level: "info" | "warning" | "critical";
  title: string;
  message: string | null;
  entityType: string | null;
  entityId: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationsResponse extends Paginated<Notification> {
  unread: number;
}

export interface AuditEvent {
  id: string;
  businessId: string | null;
  userId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  entityLabel: string | null;
  before: unknown;
  after: unknown;
  ip: string | null;
  createdAt: string;
  user?: { name: string; email: string } | null;
}

export interface ReportSalesSummary {
  totalSales: number;
  taxCollected: number;
  amountPaid: number;
  amountDue: number;
  invoiceCount: number;
  byPaymentMethod: Array<{ method: string; _sum: { amountPaise: number | null } }>;
}

export interface ReportPurchasesSummary {
  totalPurchases: number;
  taxPaid: number;
  amountPaid: number;
  amountDue: number;
  purchaseCount: number;
}

export interface ReportProfit {
  revenue: number;
  costOfGoods: number;
  grossProfit: number;
  grossMargin: number;
  salesIncludingTax: number;
  purchasesIncludingTax: number;
  taxCollected: number;
  taxPaid: number;
}

export interface ReportTax {
  outputTaxPaise: number;
  inputTaxPaise: number;
  netPayablePaise: number;
  taxableSalesPaise: number;
  taxablePurchasesPaise: number;
}

export interface ReportReturnsSummary {
  salesReturnValuePaise: number;
  salesReturnCount: number;
  purchaseReturnValuePaise: number;
  purchaseReturnCount: number;
}

export interface InventoryReportResponse {
  data: Array<{
    productId: string;
    name: string;
    sku: string;
    category: string;
    unit: string;
    quantity: number;
    minimumStock: number;
    sellingPrice: number;
    purchasePrice: number;
    stockValue: number;
    status: StockStatus;
  }>;
  summary: { totalValue: number; lowStock: number; outOfStock: number; deadStockCount: number };
  fastMoving: InventoryReportResponse["data"];
  deadStock: InventoryReportResponse["data"];
}

export interface DuesRow {
  id: string;
  name: string;
  mobile: string | null;
  balance: number;
}

export interface DuesResponse {
  data: DuesRow[];
  totalDue: number;
}
export interface Note {
  id: string;
  userId: string;
  businessId: string | null;
  title: string;
  content: string;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}
