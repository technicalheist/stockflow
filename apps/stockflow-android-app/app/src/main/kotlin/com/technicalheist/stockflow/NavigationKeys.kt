package com.technicalheist.stockflow

import androidx.navigation3.runtime.NavKey
import kotlinx.serialization.Serializable

@Serializable data object ShellRoute : NavKey
@Serializable data object InvoicesRoute : NavKey
@Serializable data class InvoiceDetailRoute(val saleId: String) : NavKey
@Serializable data object PurchasesRoute : NavKey
@Serializable data object NewPurchaseRoute : NavKey
@Serializable data class PurchaseDetailRoute(val purchaseId: String) : NavKey
@Serializable data object ReturnsRoute : NavKey
@Serializable data object ProductsRoute : NavKey
@Serializable data object MasterDataRoute : NavKey
@Serializable data object CustomersRoute : NavKey
@Serializable data class CustomerDetailRoute(val customerId: String) : NavKey
@Serializable data object SuppliersRoute : NavKey
@Serializable data class SupplierDetailRoute(val supplierId: String) : NavKey
@Serializable data object ReportsRoute : NavKey
@Serializable data object UsersRolesRoute : NavKey
@Serializable data object AuditRoute : NavKey
@Serializable data object NotesRoute : NavKey
@Serializable data object NotificationsRoute : NavKey
@Serializable data object SettingsRoute : NavKey
@Serializable data object DocsRoute : NavKey
