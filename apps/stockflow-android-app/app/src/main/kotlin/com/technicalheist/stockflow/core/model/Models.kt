package com.technicalheist.stockflow.core.model

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonElement

// ---------------------------------------------------------------------------
// Envelopes & Pagination
// ---------------------------------------------------------------------------

@Serializable
data class ApiDataResponse<T>(
  val data: T,
)

@Serializable
data class PaginationInfo(
  val page: Int = 1,
  val pageSize: Int = 20,
  val total: Int = 0,
  val pages: Int = 1,
)

@Serializable
data class PaginatedResponse<T>(
  val data: List<T> = emptyList(),
  val pagination: PaginationInfo = PaginationInfo(),
)

@Serializable
data class ApiErrorBody(
  val code: String = "ERROR",
  val message: String = "Unexpected error",
  val details: JsonElement? = null,
)

@Serializable
data class ApiErrorEnvelope(
  val error: ApiErrorBody? = null,
)

@Serializable
data class OkResponse(
  val ok: Boolean = true,
)

// ---------------------------------------------------------------------------
// Auth & Identity
// ---------------------------------------------------------------------------

@Serializable
data class LoginRequest(
  val email: String,
  val password: String,
)

@Serializable
data class LoginResponseData(
  val ok: Boolean = true,
  val accessToken: String,
  val refreshToken: String,
  val sessionId: String,
)

@Serializable
data class RegisterRequest(
  val name: String,
  val email: String,
  val password: String,
  val businessName: String,
)

@Serializable
data class RegisterResponseData(
  val businessId: String,
  val userId: String,
  val locationId: String,
)

@Serializable
data class RefreshRequest(
  val refreshToken: String,
)

@Serializable
data class RefreshResponseData(
  val userId: String,
  val sessionId: String,
  val accessToken: String,
  val refreshToken: String,
)

@Serializable
data class ChangePasswordRequest(
  val currentPassword: String,
  val newPassword: String,
)

@Serializable
data class RolePermission(
  val id: String = "",
  val roleId: String = "",
  val permission: String,
)

@Serializable
data class RoleSummary(
  val id: String,
  val name: String,
  val description: String? = null,
  val isSystem: Boolean = false,
  val permissions: List<RolePermission> = emptyList(),
  @SerialName("_count") val count: RoleUserCount? = null,
)

@Serializable
data class RoleUserCount(
  val users: Int = 0,
)

@Serializable
data class MeUser(
  val id: String,
  val name: String,
  val email: String,
  val active: Boolean = true,
  val role: RoleSummary? = null,
  val business: Business? = null,
) {
  fun hasPermission(permission: String): Boolean =
    role?.permissions?.any { it.permission == permission } == true

  fun hasAnyPermission(vararg permissions: String): Boolean =
    permissions.any { hasPermission(it) }
}

@Serializable
data class UserItem(
  val id: String,
  val name: String,
  val email: String,
  val active: Boolean = true,
  val roleId: String? = null,
  val lastLoginAt: String? = null,
  val createdAt: String = "",
  val role: RoleNameRef? = null,
)

@Serializable
data class RoleNameRef(
  val id: String = "",
  val name: String,
)

@Serializable
data class CreateUserRequest(
  val name: String,
  val email: String,
  val password: String,
  val roleId: String,
)

@Serializable
data class UpdateUserRequest(
  val name: String? = null,
  val roleId: String? = null,
  val active: Boolean? = null,
)

@Serializable
data class CreateRoleRequest(
  val name: String,
  val description: String? = null,
  val permissions: List<String>,
)

@Serializable
data class UpdateRoleRequest(
  val name: String? = null,
  val description: String? = null,
  val permissions: List<String>? = null,
)

// ---------------------------------------------------------------------------
// Business, Locations & Settings
// ---------------------------------------------------------------------------

@Serializable
data class Business(
  val id: String,
  val name: String,
  val address: String? = null,
  val phone: String? = null,
  val email: String? = null,
  val gstin: String? = null,
  val timezone: String = "Asia/Kolkata",
  val currency: String = "INR",
  val settings: BusinessSettings? = null,
  val locations: List<Location> = emptyList(),
)

@Serializable
data class BusinessUpdateRequest(
  val name: String? = null,
  val address: String? = null,
  val phone: String? = null,
  val email: String? = null,
  val gstin: String? = null,
  val timezone: String? = null,
)

@Serializable
data class BusinessSettings(
  val invoicePrefix: String = "INV",
  val invoiceFooter: String? = null,
  val invoiceTerms: String? = null,
  val defaultMinimumStock: Int = 5,
  val allowNegativeStock: Boolean = false,
  val taxInclusivePricing: Boolean = false,
  val defaultPaymentMethods: List<String> = listOf("cash", "upi", "card"),
  val invoiceSeries: List<InvoiceSeries> = emptyList(),
)

@Serializable
data class BusinessSettingsUpdateRequest(
  val invoicePrefix: String? = null,
  val invoiceFooter: String? = null,
  val invoiceTerms: String? = null,
  val defaultMinimumStock: Int? = null,
  val allowNegativeStock: Boolean? = null,
  val taxInclusivePricing: Boolean? = null,
  val defaultPaymentMethods: List<String>? = null,
)

@Serializable
data class Location(
  val id: String,
  val businessId: String = "",
  val name: String,
  val type: String = "store",
  val address: String? = null,
  val isDefault: Boolean = false,
  val active: Boolean = true,
  val stockValue: Long? = null,
)

@Serializable
data class LocationCreateRequest(
  val name: String,
  val type: String = "store",
  val address: String? = null,
  val isDefault: Boolean = false,
)

@Serializable
data class LocationUpdateRequest(
  val name: String? = null,
  val type: String? = null,
  val address: String? = null,
  val isDefault: Boolean? = null,
  val active: Boolean? = null,
)

@Serializable
data class InvoiceSeries(
  val id: String,
  val businessId: String = "",
  val locationId: String? = null,
  val name: String,
  val prefix: String,
  val nextNumber: Int = 1,
  val padding: Int = 5,
  val active: Boolean = true,
  val createdAt: String = "",
)

@Serializable
data class FeatureFlag(
  val id: String = "",
  val businessId: String = "",
  val key: String,
  val enabled: Boolean = true,
)

@Serializable
data class FeatureToggleRequest(
  val enabled: Boolean,
)

@Serializable
data class SystemSettings(
  val publicRegistration: Boolean = true,
)

@Serializable
data class EmailNotificationSetting(
  val id: String = "",
  val businessId: String = "",
  val feature: String,
  val enabled: Boolean = false,
  val email: String? = null,
)

@Serializable
data class EmailNotificationUpdateRequest(
  val enabled: Boolean? = null,
  val email: String? = null,
)

// ---------------------------------------------------------------------------
// Catalog & Master Data
// ---------------------------------------------------------------------------

@Serializable
data class CategoryCount(
  val products: Int = 0,
)

@Serializable
data class Category(
  val id: String,
  val name: String,
  val parentId: String? = null,
  @SerialName("_count") val count: CategoryCount? = null,
)

@Serializable
data class Brand(
  val id: String,
  val name: String,
  @SerialName("_count") val count: CategoryCount? = null,
)

@Serializable
data class UnitItem(
  val id: String,
  val name: String,
  val shortName: String,
)

@Serializable
data class TaxRate(
  val id: String,
  val name: String,
  val rate: Double,
  val type: String = "cgst_sgst",
  val isDefault: Boolean = false,
  val active: Boolean = true,
)

@Serializable
data class Product(
  val id: String,
  val name: String,
  val sku: String,
  val productCode: String? = null,
  val barcode: String? = null,
  val description: String? = null,
  val categoryId: String? = null,
  val brandId: String? = null,
  val unitId: String? = null,
  val purchasePrice: Long = 0L,
  val sellingPrice: Long = 0L,
  val mrp: Long = 0L,
  val taxRateId: String? = null,
  val hsnCode: String? = null,
  val minimumStock: Long = 0L,
  val active: Boolean = true,
  val hasImage: Boolean = false,
  val createdAt: String = "",
  val updatedAt: String = "",
  val category: Category? = null,
  val brand: Brand? = null,
  val unit: UnitItem? = null,
  val taxRate: TaxRate? = null,
  val currentStock: Long = 0L,
  val stockStatus: String = "healthy",
)

@Serializable
data class ProductCreateRequest(
  val name: String,
  val sku: String,
  val productCode: String? = null,
  val barcode: String? = null,
  val categoryId: String? = null,
  val brandId: String? = null,
  val unitId: String,
  val purchasePrice: Long,
  val sellingPrice: Long,
  val mrp: Long = 0L,
  val taxRateId: String? = null,
  val hsnCode: String? = null,
  val minimumStock: Double = 0.0,
  val openingStock: Double = 0.0,
  val description: String? = null,
  val active: Boolean = true,
)

@Serializable
data class ProductUpdateRequest(
  val name: String? = null,
  val sku: String? = null,
  val productCode: String? = null,
  val barcode: String? = null,
  val categoryId: String? = null,
  val brandId: String? = null,
  val unitId: String? = null,
  val purchasePrice: Long? = null,
  val sellingPrice: Long? = null,
  val mrp: Long? = null,
  val taxRateId: String? = null,
  val hsnCode: String? = null,
  val minimumStock: Double? = null,
  val description: String? = null,
  val active: Boolean? = null,
)

@Serializable
data class BulkPriceRequest(
  val productIds: List<String>,
  val sellingPrice: Long? = null,
  val purchasePrice: Long? = null,
  val mrp: Long? = null,
)

@Serializable
data class NameOnlyRequest(val name: String)

@Serializable
data class UnitCreateRequest(val name: String, val shortName: String)

@Serializable
data class TaxRateCreateRequest(
  val name: String,
  val rate: Double,
  val type: String = "cgst_sgst",
  val isDefault: Boolean = false,
)

// ---------------------------------------------------------------------------
// Contacts (Customers & Suppliers)
// ---------------------------------------------------------------------------

@Serializable
data class Customer(
  val id: String,
  val name: String,
  val code: String? = null,
  val mobile: String? = null,
  val email: String? = null,
  val address: String? = null,
  val gstin: String? = null,
  val type: String = "retail",
  val creditLimit: Long = 0L,
  val openingBalance: Long = 0L,
  val active: Boolean = true,
  val createdAt: String = "",
  val balance: Long = 0L,
)

@Serializable
data class LedgerEntry(
  val id: String,
  val customerId: String = "",
  val type: String,
  val amountPaise: Long,
  val balanceAfter: Long,
  val referenceType: String? = null,
  val referenceId: String? = null,
  val referenceNumber: String? = null,
  val note: String? = null,
  val createdAt: String = "",
)

@Serializable
data class CustomerProfile(
  val id: String,
  val name: String,
  val code: String? = null,
  val mobile: String? = null,
  val email: String? = null,
  val address: String? = null,
  val gstin: String? = null,
  val type: String = "retail",
  val creditLimit: Long = 0L,
  val openingBalance: Long = 0L,
  val active: Boolean = true,
  val balance: Long = 0L,
  val totalPurchases: Long = 0L,
  val totalInvoices: Int = 0,
  val amountPaid: Long = 0L,
  val amountDue: Long = 0L,
  val ledger: List<LedgerEntry> = emptyList(),
  val sales: List<Sale> = emptyList(),
  val returns: List<SalesReturn> = emptyList(),
  val payments: List<Payment> = emptyList(),
)

@Serializable
data class CustomerCreateRequest(
  val name: String,
  val mobile: String? = null,
  val email: String? = null,
  val address: String? = null,
  val gstin: String? = null,
  val type: String = "retail",
  val creditLimit: Long = 0L,
  val openingBalance: Long = 0L,
  val active: Boolean = true,
)

@Serializable
data class Supplier(
  val id: String,
  val name: String,
  val code: String? = null,
  val contactPerson: String? = null,
  val mobile: String? = null,
  val email: String? = null,
  val address: String? = null,
  val gstin: String? = null,
  val openingBalance: Long = 0L,
  val active: Boolean = true,
  val createdAt: String = "",
  val balance: Long = 0L,
)

@Serializable
data class SupplierLedgerEntry(
  val id: String,
  val supplierId: String = "",
  val type: String,
  val amountPaise: Long,
  val balanceAfter: Long,
  val referenceType: String? = null,
  val referenceId: String? = null,
  val referenceNumber: String? = null,
  val note: String? = null,
  val createdAt: String = "",
)

@Serializable
data class SupplierProfile(
  val id: String,
  val name: String,
  val code: String? = null,
  val contactPerson: String? = null,
  val mobile: String? = null,
  val email: String? = null,
  val address: String? = null,
  val gstin: String? = null,
  val openingBalance: Long = 0L,
  val active: Boolean = true,
  val balance: Long = 0L,
  val totalPurchases: Long = 0L,
  val purchaseInvoices: Int = 0,
  val amountPaid: Long = 0L,
  val amountPayable: Long = 0L,
  val ledger: List<SupplierLedgerEntry> = emptyList(),
  val purchases: List<Purchase> = emptyList(),
  val returns: List<PurchaseReturn> = emptyList(),
  val payments: List<PurchasePayment> = emptyList(),
)

@Serializable
data class SupplierCreateRequest(
  val name: String,
  val contactPerson: String? = null,
  val mobile: String? = null,
  val email: String? = null,
  val address: String? = null,
  val gstin: String? = null,
  val openingBalance: Long = 0L,
  val active: Boolean = true,
)

// ---------------------------------------------------------------------------
// Inventory
// ---------------------------------------------------------------------------

@Serializable
data class LocationStockItem(
  val locationId: String,
  val name: String,
  val quantity: Long,
)

@Serializable
data class InventoryStockRow(
  val productId: String,
  val name: String,
  val sku: String,
  val unit: String = "",
  val quantity: Long,
  val minimumStock: Long,
  val sellingPrice: Long,
  val purchasePrice: Long,
  val stockValue: Long,
  val status: String,
  val active: Boolean = true,
  val locations: List<LocationStockItem> = emptyList(),
)

@Serializable
data class StockSummary(
  val totalProducts: Int = 0,
  val lowStock: Int = 0,
  val outOfStock: Int = 0,
  val totalValue: Long = 0L,
)

@Serializable
data class InventoryStockResponse(
  val data: List<InventoryStockRow> = emptyList(),
  val pagination: PaginationInfo = PaginationInfo(),
  val summary: StockSummary = StockSummary(),
)

@Serializable
data class ProductRef(
  val name: String = "",
  val sku: String = "",
)

@Serializable
data class LocationNameRef(
  val name: String = "",
)

@Serializable
data class InventoryMovement(
  val id: String,
  val productId: String,
  val locationId: String,
  val type: String,
  val quantityDelta: Long,
  val balanceBefore: Long,
  val balanceAfter: Long,
  val unitCostPaise: Long = 0L,
  val referenceType: String? = null,
  val referenceId: String? = null,
  val referenceNumber: String? = null,
  val reason: String? = null,
  val createdAt: String = "",
  val product: ProductRef? = null,
  val location: LocationNameRef? = null,
)

@Serializable
data class StockAdjustmentRequest(
  val productId: String,
  val locationId: String,
  val type: String = "adjustment",
  val direction: String = "in",
  val quantity: Double,
  val reason: String,
)

@Serializable
data class OpeningStockRequest(
  val productId: String,
  val locationId: String,
  val quantity: Double,
  val unitCost: Long? = null,
  val reason: String? = null,
)

@Serializable
data class StockTransferLine(
  val id: String = "",
  val transferId: String = "",
  val productId: String,
  val quantity: Long,
  val receivedQuantity: Long = 0L,
  val product: ProductRef? = null,
)

@Serializable
data class StockTransfer(
  val id: String,
  val businessId: String = "",
  val fromLocationId: String,
  val toLocationId: String,
  val status: String,
  val note: String? = null,
  val createdAt: String = "",
  val completedAt: String? = null,
  val cancelledAt: String? = null,
  val fromLocation: LocationNameRef? = null,
  val toLocation: LocationNameRef? = null,
  val lines: List<StockTransferLine> = emptyList(),
)

@Serializable
data class StockTransferLineInput(
  val productId: String,
  val quantity: Double,
)

@Serializable
data class StockTransferCreateRequest(
  val fromLocationId: String,
  val toLocationId: String,
  val lines: List<StockTransferLineInput>,
  val note: String? = null,
)

// ---------------------------------------------------------------------------
// Sales, Invoices, Purchases & Returns
// ---------------------------------------------------------------------------

@Serializable
data class Invoice(
  val id: String,
  val businessId: String = "",
  val saleId: String = "",
  val number: String,
  val seriesId: String? = null,
  val status: String = "active",
  val issuedAt: String = "",
  val cancelledAt: String? = null,
  val sale: Sale? = null,
)

@Serializable
data class SaleLine(
  val id: String,
  val saleId: String = "",
  val productId: String,
  val quantity: Long,
  val unitPricePaise: Long,
  val discountPaise: Long = 0L,
  val taxRatePercent: Double = 0.0,
  val taxPaise: Long = 0L,
  val lineTotalPaise: Long = 0L,
  val returnedQuantity: Long = 0L,
  val product: Product? = null,
)

@Serializable
data class Payment(
  val id: String,
  val businessId: String = "",
  val saleId: String? = null,
  val customerId: String? = null,
  val method: String,
  val amountPaise: Long,
  val status: String = "completed",
  val reference: String? = null,
  val receivedAt: String = "",
)

@Serializable
data class Sale(
  val id: String,
  val businessId: String = "",
  val locationId: String = "",
  val customerId: String? = null,
  val status: String = "completed",
  val subtotalPaise: Long = 0L,
  val discountPaise: Long = 0L,
  val taxPaise: Long = 0L,
  val totalPaise: Long = 0L,
  val amountPaidPaise: Long = 0L,
  val amountDuePaise: Long = 0L,
  val notes: String? = null,
  val cancelledReason: String? = null,
  val cancelledAt: String? = null,
  val completedAt: String? = null,
  val createdAt: String = "",
  val invoice: Invoice? = null,
  val customer: Customer? = null,
  val location: LocationNameRef? = null,
  val lines: List<SaleLine> = emptyList(),
  val payments: List<Payment> = emptyList(),
  val returns: List<SalesReturn> = emptyList(),
)

@Serializable
data class CreateSaleLineRequest(
  val productId: String,
  val quantity: Double,
  val sellingPrice: Long? = null,
  val discountPaise: Long? = null,
)

@Serializable
data class PaymentInput(
  val method: String,
  val amountPaise: Long,
  val reference: String? = null,
)

@Serializable
data class CreateSaleRequest(
  val customerId: String? = null,
  val locationId: String,
  val lines: List<CreateSaleLineRequest>,
  val discountPaise: Long = 0L,
  val notes: String? = null,
  val payments: List<PaymentInput>? = null,
  val idempotencyKey: String? = null,
)

@Serializable
data class CancelReasonRequest(
  val reason: String,
)

@Serializable
data class PurchaseLine(
  val id: String,
  val purchaseId: String = "",
  val productId: String,
  val quantity: Long,
  val unitPricePaise: Long,
  val discountPaise: Long = 0L,
  val taxRatePercent: Double = 0.0,
  val taxPaise: Long = 0L,
  val lineTotalPaise: Long = 0L,
  val returnedQuantity: Long = 0L,
  val product: Product? = null,
)

@Serializable
data class PurchasePayment(
  val id: String,
  val businessId: String = "",
  val purchaseId: String = "",
  val supplierId: String = "",
  val method: String,
  val amountPaise: Long,
  val reference: String? = null,
  val paidAt: String = "",
)

@Serializable
data class Purchase(
  val id: String,
  val businessId: String = "",
  val locationId: String = "",
  val supplierId: String = "",
  val status: String = "completed",
  val subtotalPaise: Long = 0L,
  val discountPaise: Long = 0L,
  val additionalChargesPaise: Long = 0L,
  val taxPaise: Long = 0L,
  val totalPaise: Long = 0L,
  val amountPaidPaise: Long = 0L,
  val amountDuePaise: Long = 0L,
  val notes: String? = null,
  val cancelledReason: String? = null,
  val cancelledAt: String? = null,
  val completedAt: String? = null,
  val createdAt: String = "",
  val supplier: Supplier? = null,
  val location: LocationNameRef? = null,
  val lines: List<PurchaseLine> = emptyList(),
  val payments: List<PurchasePayment> = emptyList(),
  val returns: List<PurchaseReturn> = emptyList(),
)

@Serializable
data class CreatePurchaseLineRequest(
  val productId: String,
  val quantity: Double,
  val purchasePrice: Long? = null,
  val discountPaise: Long? = null,
)

@Serializable
data class CreatePurchaseRequest(
  val supplierId: String,
  val locationId: String,
  val lines: List<CreatePurchaseLineRequest>,
  val discountPaise: Long = 0L,
  val additionalChargesPaise: Long = 0L,
  val notes: String? = null,
  val payments: List<PaymentInput>? = null,
  val idempotencyKey: String? = null,
)

@Serializable
data class NameOnlyRef(val name: String = "")

@Serializable
data class SalesReturnLine(
  val id: String,
  val returnId: String = "",
  val saleLineId: String,
  val productId: String,
  val quantity: Long,
  val refundPaise: Long = 0L,
  val product: Product? = null,
)

@Serializable
data class SalesReturn(
  val id: String,
  val businessId: String = "",
  val saleId: String,
  val invoiceId: String? = null,
  val customerId: String? = null,
  val reason: String? = null,
  val refundMethod: String = "credit",
  val refundAmountPaise: Long = 0L,
  val status: String = "completed",
  val createdAt: String = "",
  val sale: Sale? = null,
  val customer: NameOnlyRef? = null,
  val lines: List<SalesReturnLine> = emptyList(),
)

@Serializable
data class SalesReturnLineInput(
  val saleLineId: String,
  val quantity: Double,
)

@Serializable
data class CreateSalesReturnRequest(
  val invoiceId: String,
  val lines: List<SalesReturnLineInput>,
  val refundMethod: String = "credit",
  val reason: String? = null,
)

@Serializable
data class PurchaseReturnLine(
  val id: String,
  val returnId: String = "",
  val purchaseLineId: String,
  val productId: String,
  val quantity: Long,
  val creditPaise: Long = 0L,
  val product: Product? = null,
)

@Serializable
data class PurchaseReturn(
  val id: String,
  val businessId: String = "",
  val purchaseId: String,
  val supplierId: String = "",
  val reason: String? = null,
  val creditMethod: String = "credit",
  val creditAmountPaise: Long = 0L,
  val status: String = "completed",
  val createdAt: String = "",
  val purchase: Purchase? = null,
  val supplier: NameOnlyRef? = null,
  val lines: List<PurchaseReturnLine> = emptyList(),
)

@Serializable
data class PurchaseReturnLineInput(
  val purchaseLineId: String,
  val quantity: Double,
)

@Serializable
data class CreatePurchaseReturnRequest(
  val purchaseId: String,
  val lines: List<PurchaseReturnLineInput>,
  val creditMethod: String = "credit",
  val reason: String? = null,
)

// ---------------------------------------------------------------------------
// Dashboard & Reports
// ---------------------------------------------------------------------------

@Serializable
data class DashboardStats(
  val todaySales: Long = 0L,
  val todaySalesCount: Int = 0,
  val todayPurchases: Long = 0L,
  val todayInvoices: Int = 0,
  val totalProducts: Int = 0,
  val totalInventoryValue: Long = 0L,
  val lowStockProducts: Int = 0,
  val outOfStockProducts: Int = 0,
  val pendingCustomerPayments: Long = 0L,
  val pendingSupplierPayments: Long = 0L,
  val totalCustomers: Int = 0,
  val totalSuppliers: Int = 0,
)

@Serializable
data class PaymentSumBox(
  val amountPaise: Long? = 0L,
)

@Serializable
data class PaymentMethodBreakdown(
  val method: String,
  @SerialName("_sum") val sum: PaymentSumBox = PaymentSumBox(),
)

@Serializable
data class MonthlyTrendPoint(
  val month: String,
  val salesPaise: Long = 0L,
  val purchasesPaise: Long = 0L,
)

@Serializable
data class DashboardAnalytics(
  val grossProfitPaise: Long = 0L,
  val grossMargin: Double = 0.0,
  val monthRevenuePaise: Long = 0L,
  val monthSalesPaise: Long = 0L,
  val monthPurchasesPaise: Long = 0L,
  val byPaymentMethod: List<PaymentMethodBreakdown> = emptyList(),
  val monthlyTrend: List<MonthlyTrendPoint> = emptyList(),
)

@Serializable
data class TrendPoint(
  val date: String,
  val salesPaise: Long = 0L,
  val purchasesPaise: Long = 0L,
)

@Serializable
data class TopProduct(
  val productId: String,
  val name: String,
  val sku: String,
  val quantity: Long = 0L,
  val amountPaise: Long = 0L,
)

@Serializable
data class LowStockItem(
  val id: String,
  val name: String,
  val sku: String,
  val quantity: Long = 0L,
  val minimumStock: Long = 0L,
  val unit: String = "",
)

@Serializable
data class StockStatusCounts(
  val healthy: Int = 0,
  val low: Int = 0,
  val outOfStock: Int = 0,
)

@Serializable
data class DashboardData(
  val stats: DashboardStats = DashboardStats(),
  val analytics: DashboardAnalytics = DashboardAnalytics(),
  val trend: List<TrendPoint> = emptyList(),
  val topProducts: List<TopProduct> = emptyList(),
  val lowStock: List<LowStockItem> = emptyList(),
  val stockStatusCounts: StockStatusCounts = StockStatusCounts(),
  val recentSales: List<Sale> = emptyList(),
  val recentInvoices: List<Invoice> = emptyList(),
)

@Serializable
data class ReportSalesSummary(
  val totalSales: Long = 0L,
  val taxCollected: Long = 0L,
  val amountPaid: Long = 0L,
  val amountDue: Long = 0L,
  val invoiceCount: Int = 0,
  val byPaymentMethod: List<PaymentMethodBreakdown> = emptyList(),
)

@Serializable
data class ReportPurchasesSummary(
  val totalPurchases: Long = 0L,
  val taxPaid: Long = 0L,
  val amountPaid: Long = 0L,
  val amountDue: Long = 0L,
  val purchaseCount: Int = 0,
)

@Serializable
data class ReportProfit(
  val revenue: Long = 0L,
  val costOfGoods: Long = 0L,
  val grossProfit: Long = 0L,
  val grossMargin: Double = 0.0,
  val salesIncludingTax: Long = 0L,
  val purchasesIncludingTax: Long = 0L,
  val taxCollected: Long = 0L,
  val taxPaid: Long = 0L,
)

@Serializable
data class ReportTax(
  val outputTaxPaise: Long = 0L,
  val inputTaxPaise: Long = 0L,
  val netPayablePaise: Long = 0L,
  val taxableSalesPaise: Long = 0L,
  val taxablePurchasesPaise: Long = 0L,
)

@Serializable
data class ReportReturnsSummary(
  val salesReturnValuePaise: Long = 0L,
  val salesReturnCount: Int = 0,
  val purchaseReturnValuePaise: Long = 0L,
  val purchaseReturnCount: Int = 0,
)

@Serializable
data class InventoryReportItem(
  val productId: String,
  val name: String,
  val sku: String,
  val category: String = "",
  val unit: String = "",
  val quantity: Long = 0L,
  val minimumStock: Long = 0L,
  val sellingPrice: Long = 0L,
  val purchasePrice: Long = 0L,
  val stockValue: Long = 0L,
  val status: String = "healthy",
)

@Serializable
data class InventoryReportSummary(
  val totalValue: Long = 0L,
  val lowStock: Int = 0,
  val outOfStock: Int = 0,
  val deadStockCount: Int = 0,
)

@Serializable
data class InventoryReportResponse(
  val data: List<InventoryReportItem> = emptyList(),
  val summary: InventoryReportSummary = InventoryReportSummary(),
  val fastMoving: List<InventoryReportItem> = emptyList(),
  val deadStock: List<InventoryReportItem> = emptyList(),
)

@Serializable
data class DuesRow(
  val id: String,
  val name: String,
  val mobile: String? = null,
  val balance: Long = 0L,
)

@Serializable
data class DuesResponse(
  val data: List<DuesRow> = emptyList(),
  val totalDue: Long = 0L,
)

// ---------------------------------------------------------------------------
// Audit, Notifications & Notes
// ---------------------------------------------------------------------------

@Serializable
data class AuditUserRef(
  val name: String = "",
  val email: String = "",
)

@Serializable
data class AuditEvent(
  val id: String,
  val businessId: String? = null,
  val userId: String? = null,
  val action: String,
  val entityType: String,
  val entityId: String? = null,
  val entityLabel: String? = null,
  val before: JsonElement? = null,
  val after: JsonElement? = null,
  val ip: String? = null,
  val createdAt: String = "",
  val user: AuditUserRef? = null,
)

@Serializable
data class NotificationItem(
  val id: String,
  val businessId: String? = null,
  val userId: String? = null,
  val type: String,
  val level: String = "info",
  val title: String,
  val message: String? = null,
  val entityType: String? = null,
  val entityId: String? = null,
  val readAt: String? = null,
  val createdAt: String = "",
)

@Serializable
data class NotificationsResponse(
  val data: List<NotificationItem> = emptyList(),
  val unread: Int = 0,
  val pagination: PaginationInfo = PaginationInfo(),
)

@Serializable
data class NoteItem(
  val id: String,
  val userId: String = "",
  val businessId: String? = null,
  val title: String,
  val content: String = "",
  val pinned: Boolean = false,
  val createdAt: String = "",
  val updatedAt: String = "",
)

@Serializable
data class NoteUpsertRequest(
  val title: String? = null,
  val content: String? = null,
  val pinned: Boolean? = null,
)
