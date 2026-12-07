package com.technicalheist.stockflow

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.navigation3.runtime.entryProvider
import androidx.navigation3.runtime.rememberNavBackStack
import androidx.navigation3.ui.NavDisplay
import com.technicalheist.stockflow.ui.components.SfLoadingState
import com.technicalheist.stockflow.ui.screens.MainShellScreen
import com.technicalheist.stockflow.ui.screens.admin.*
import com.technicalheist.stockflow.ui.screens.auth.AuthFlowScreen
import com.technicalheist.stockflow.ui.screens.billing.BillingStateController
import com.technicalheist.stockflow.ui.screens.contacts.*
import com.technicalheist.stockflow.ui.screens.invoices.InvoiceDetailScreen
import com.technicalheist.stockflow.ui.screens.invoices.InvoicesScreen
import com.technicalheist.stockflow.ui.screens.products.MasterDataScreen
import com.technicalheist.stockflow.ui.screens.products.ProductsScreen
import com.technicalheist.stockflow.ui.screens.purchases.NewPurchaseScreen
import com.technicalheist.stockflow.ui.screens.purchases.PurchaseDetailScreen
import com.technicalheist.stockflow.ui.screens.purchases.PurchasesScreen
import com.technicalheist.stockflow.ui.screens.reports.ReportsScreen
import com.technicalheist.stockflow.ui.screens.returns.ReturnsScreen

@Composable
fun MainNavigation(app: StockFlowApp) {
  val session by app.session.collectAsState()

  LaunchedEffect(Unit) {
    app.bootstrapSession()
  }

  if (session.isBootstrapping) {
    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
      SfLoadingState("Restoring StockFlow session...")
    }
    return
  }

  if (!session.isAuthenticated) {
    AuthFlowScreen(app = app)
    return
  }

  val billingController = remember { BillingStateController() }
  val backStack = rememberNavBackStack(ShellRoute)

  NavDisplay(
    backStack = backStack,
    onBack = { backStack.removeLastOrNull() },
    entryProvider = entryProvider {
      entry<ShellRoute> {
        MainShellScreen(
          app = app,
          session = session,
          billingController = billingController,
          onNavigate = { route -> backStack.add(route) },
        )
      }
      entry<InvoicesRoute> {
        InvoicesScreen(
          app = app,
          onBack = { backStack.removeLastOrNull() },
          onOpenInvoice = { saleId -> backStack.add(InvoiceDetailRoute(saleId)) },
        )
      }
      entry<InvoiceDetailRoute> { key ->
        InvoiceDetailScreen(
          app = app,
          session = session,
          saleId = key.saleId,
          onBack = { backStack.removeLastOrNull() },
        )
      }
      entry<PurchasesRoute> {
        PurchasesScreen(
          app = app,
          session = session,
          onBack = { backStack.removeLastOrNull() },
          onNewPurchase = { backStack.add(NewPurchaseRoute) },
          onOpenPurchase = { id -> backStack.add(PurchaseDetailRoute(id)) },
        )
      }
      entry<NewPurchaseRoute> {
        NewPurchaseScreen(
          app = app,
          session = session,
          onBack = { backStack.removeLastOrNull() },
          onCompleted = { id ->
            backStack.removeLastOrNull()
            backStack.add(PurchaseDetailRoute(id))
          },
        )
      }
      entry<PurchaseDetailRoute> { key ->
        PurchaseDetailScreen(
          app = app,
          session = session,
          purchaseId = key.purchaseId,
          onBack = { backStack.removeLastOrNull() },
        )
      }
      entry<ReturnsRoute> {
        ReturnsScreen(
          app = app,
          onBack = { backStack.removeLastOrNull() },
          onOpenSale = { saleId -> backStack.add(InvoiceDetailRoute(saleId)) },
          onOpenPurchase = { purchaseId -> backStack.add(PurchaseDetailRoute(purchaseId)) },
        )
      }
      entry<ProductsRoute> {
        ProductsScreen(
          app = app,
          session = session,
          onBack = { backStack.removeLastOrNull() },
        )
      }
      entry<MasterDataRoute> {
        MasterDataScreen(
          app = app,
          onBack = { backStack.removeLastOrNull() },
        )
      }
      entry<CustomersRoute> {
        CustomersScreen(
          app = app,
          session = session,
          onBack = { backStack.removeLastOrNull() },
          onOpenCustomer = { id -> backStack.add(CustomerDetailRoute(id)) },
        )
      }
      entry<CustomerDetailRoute> { key ->
        CustomerDetailScreen(
          app = app,
          customerId = key.customerId,
          onBack = { backStack.removeLastOrNull() },
          onOpenInvoice = { saleId -> backStack.add(InvoiceDetailRoute(saleId)) },
        )
      }
      entry<SuppliersRoute> {
        SuppliersScreen(
          app = app,
          session = session,
          onBack = { backStack.removeLastOrNull() },
          onOpenSupplier = { id -> backStack.add(SupplierDetailRoute(id)) },
        )
      }
      entry<SupplierDetailRoute> { key ->
        SupplierDetailScreen(
          app = app,
          supplierId = key.supplierId,
          onBack = { backStack.removeLastOrNull() },
          onOpenPurchase = { purchaseId -> backStack.add(PurchaseDetailRoute(purchaseId)) },
        )
      }
      entry<ReportsRoute> {
        ReportsScreen(app = app, onBack = { backStack.removeLastOrNull() })
      }
      entry<UsersRolesRoute> {
        UsersRolesScreen(app = app, session = session, onBack = { backStack.removeLastOrNull() })
      }
      entry<AuditRoute> {
        AuditScreen(app = app, onBack = { backStack.removeLastOrNull() })
      }
      entry<NotesRoute> {
        NotesScreen(app = app, onBack = { backStack.removeLastOrNull() })
      }
      entry<NotificationsRoute> {
        NotificationsScreen(app = app, onBack = { backStack.removeLastOrNull() })
      }
      entry<SettingsRoute> {
        SettingsScreen(app = app, session = session, onBack = { backStack.removeLastOrNull() })
      }
      entry<DocsRoute> {
        DocsScreen(onBack = { backStack.removeLastOrNull() })
      }
    },
  )
}
