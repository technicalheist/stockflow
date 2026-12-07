package com.technicalheist.stockflow.ui.screens.dashboard

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.TrendingUp
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.technicalheist.stockflow.SessionState
import com.technicalheist.stockflow.StockFlowApp
import com.technicalheist.stockflow.core.model.DashboardData
import com.technicalheist.stockflow.core.network.ApiException
import com.technicalheist.stockflow.core.utils.Formatters
import com.technicalheist.stockflow.ui.components.*
import com.technicalheist.stockflow.ui.theme.*
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DashboardScreen(
  app: StockFlowApp,
  session: SessionState,
  onNewSale: () -> Unit,
  onNewPurchase: () -> Unit,
  onOpenProducts: () -> Unit,
  onOpenInventory: () -> Unit,
  onOpenInvoices: () -> Unit,
  onOpenInvoiceDetail: (String) -> Unit,
) {
  val scope = rememberCoroutineScope()
  var data by remember { mutableStateOf<DashboardData?>(null) }
  var loading by remember { mutableStateOf(true) }
  var refreshing by remember { mutableStateOf(false) }
  var error by remember { mutableStateOf<String?>(null) }

  suspend fun load(isRefresh: Boolean = false) {
    if (isRefresh) refreshing = true else loading = true
    error = null
    try {
      data = app.api.getDashboard()
    } catch (e: ApiException) {
      error = e.message
    } catch (e: Throwable) {
      error = e.localizedMessage ?: "Failed to load dashboard"
    } finally {
      loading = false
      refreshing = false
    }
  }

  LaunchedEffect(Unit) { load() }

  PullToRefreshBox(
    isRefreshing = refreshing,
    onRefresh = { scope.launch { load(isRefresh = true) } },
    modifier = Modifier.fillMaxSize(),
  ) {
    if (loading && data == null) {
      SfLoadingState("Loading business overview...")
      return@PullToRefreshBox
    }

    LazyColumn(
      modifier = Modifier.fillMaxSize(),
      contentPadding = PaddingValues(16.dp),
      verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
      if (error != null) {
        item {
          SfErrorBanner(message = error!!, onRetry = { scope.launch { load() } })
        }
      }

      // Quick Actions
      item {
        SfSectionHeader(title = "Quick Actions")
        Spacer(Modifier.height(8.dp))
        LazyRow(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
          if (session.hasPermission("sales:create") && session.isFeatureEnabled("sales")) {
            item {
              QuickActionChip("New Sale", Icons.Rounded.PointOfSale, StockFlowBlue, onNewSale)
            }
          }
          if (session.hasPermission("purchases:create") && session.isFeatureEnabled("purchases")) {
            item {
              QuickActionChip("New Purchase", Icons.Rounded.ShoppingCartCheckout, Emerald600, onNewPurchase)
            }
          }
          if (session.hasPermission("products:view") && session.isFeatureEnabled("products")) {
            item {
              QuickActionChip("Products", Icons.Rounded.Inventory2, Amber600, onOpenProducts)
            }
          }
          if (session.hasPermission("inventory:view") && session.isFeatureEnabled("inventory")) {
            item {
              QuickActionChip("Stock & Adjust", Icons.Rounded.Warehouse, Slate700, onOpenInventory)
            }
          }
        }
      }

      val dash = data ?: return@LazyColumn

      // KPI Grid (2 columns)
      item {
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
          Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
            SfKpiCard(
              title = "Today's Sales",
              value = Formatters.formatPaise(dash.stats.todaySales),
              subtitle = "${dash.stats.todayInvoices} invoices",
              icon = Icons.AutoMirrored.Rounded.TrendingUp,
              accent = StockFlowBlue,
              modifier = Modifier.weight(1f),
              onClick = onOpenInvoices,
            )
            SfKpiCard(
              title = "Today's Purchases",
              value = Formatters.formatPaise(dash.stats.todayPurchases),
              subtitle = "${dash.stats.totalSuppliers} suppliers",
              icon = Icons.Rounded.ShoppingBag,
              accent = Emerald600,
              modifier = Modifier.weight(1f),
            )
          }
          Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
            SfKpiCard(
              title = "Gross Profit (Month)",
              value = Formatters.formatPaise(dash.analytics.grossProfitPaise),
              subtitle = "${dash.analytics.grossMargin}% margin",
              icon = Icons.Rounded.Insights,
              accent = Emerald600,
              modifier = Modifier.weight(1f),
            )
            SfKpiCard(
              title = "Inventory Value",
              value = Formatters.formatPaise(dash.stats.totalInventoryValue),
              subtitle = "${dash.stats.totalProducts} SKUs",
              icon = Icons.Rounded.Inventory,
              accent = StockFlowBlue,
              modifier = Modifier.weight(1f),
              onClick = onOpenInventory,
            )
          }
          Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
            SfKpiCard(
              title = "Customer Dues",
              value = Formatters.formatPaise(dash.stats.pendingCustomerPayments),
              subtitle = "${dash.stats.totalCustomers} customers",
              icon = Icons.Rounded.AccountBalanceWallet,
              accent = Amber600,
              modifier = Modifier.weight(1f),
            )
            SfKpiCard(
              title = "Stock Alerts",
              value = "${dash.stats.lowStockProducts + dash.stats.outOfStockProducts}",
              subtitle = "${dash.stats.lowStockProducts} low • ${dash.stats.outOfStockProducts} out",
              icon = Icons.Rounded.WarningAmber,
              accent = Rose600,
              modifier = Modifier.weight(1f),
              onClick = onOpenInventory,
            )
          }
        }
      }

      // 7-Day Sales vs Purchases Chart
      if (dash.trend.isNotEmpty()) {
        item {
          SfCard {
            SfSectionHeader(title = "7-Day Sales vs Purchases")
            Spacer(Modifier.height(12.dp))
            SfTrendBarChart(trend = dash.trend)
          }
        }
      }

      // Stock Health
      item {
        SfCard(onClick = onOpenInventory) {
          SfSectionHeader(title = "Stock Health", actionLabel = "Inventory", onAction = onOpenInventory)
          Spacer(Modifier.height(12.dp))
          SfStockHealthBar(counts = dash.stockStatusCounts)
        }
      }

      // Low Stock Items
      if (dash.lowStock.isNotEmpty()) {
        item {
          SfCard {
            SfSectionHeader(title = "Low & Out-of-Stock", actionLabel = "View all", onAction = onOpenInventory)
            Spacer(Modifier.height(8.dp))
            dash.lowStock.take(5).forEachIndexed { idx, item ->
              if (idx > 0) HorizontalDivider(modifier = Modifier.padding(vertical = 8.dp))
              Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
              ) {
                Column(modifier = Modifier.weight(1f)) {
                  Text(item.name, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodyMedium)
                  Text("SKU: ${item.sku}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                SfBadge(
                  text = "${Formatters.formatMicroQty(item.quantity, item.unit)} / min ${Formatters.formatMicroQty(item.minimumStock)}",
                  tone = if (item.quantity <= 0L) BadgeTone.DANGER else BadgeTone.WARNING,
                )
              }
            }
          }
        }
      }

      // Top Products
      if (dash.topProducts.isNotEmpty()) {
        item {
          SfCard {
            SfSectionHeader(title = "Top Selling Products")
            Spacer(Modifier.height(8.dp))
            dash.topProducts.take(5).forEachIndexed { idx, prod ->
              if (idx > 0) HorizontalDivider(modifier = Modifier.padding(vertical = 8.dp))
              Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
              ) {
                Column(modifier = Modifier.weight(1f)) {
                  Text(prod.name, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodyMedium)
                  Text(
                    "${Formatters.formatMicroQty(prod.quantity)} sold • ${prod.sku}",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                  )
                }
                Text(Formatters.formatPaise(prod.amountPaise), fontWeight = FontWeight.Bold)
              }
            }
          }
        }
      }

      // Recent Invoices
      if (dash.recentInvoices.isNotEmpty()) {
        item {
          SfSectionHeader(title = "Recent Invoices", actionLabel = "All invoices", onAction = onOpenInvoices)
        }
        items(dash.recentInvoices.take(5), key = { it.id }) { inv ->
          val sale = inv.sale
          SfCard(onClick = { onOpenInvoiceDetail(inv.saleId) }) {
            Row(
              modifier = Modifier.fillMaxWidth(),
              horizontalArrangement = Arrangement.SpaceBetween,
              verticalAlignment = Alignment.CenterVertically,
            ) {
              Column(modifier = Modifier.weight(1f)) {
                Text(inv.number, fontWeight = FontWeight.Bold)
                Text(
                  "${sale?.customer?.name ?: "Walk-in"} • ${Formatters.formatDateTime(inv.issuedAt)}",
                  style = MaterialTheme.typography.bodySmall,
                  color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
              }
              Column(horizontalAlignment = Alignment.End, verticalArrangement = Arrangement.spacedBy(4.dp)) {
                if (sale != null) {
                  Text(Formatters.formatPaise(sale.totalPaise), fontWeight = FontWeight.Bold)
                }
                SfDocStatusBadge(inv.status)
              }
            }
          }
        }
      }
    }
  }
}

@Composable
private fun QuickActionChip(
  label: String,
  icon: ImageVector,
  color: androidx.compose.ui.graphics.Color,
  onClick: () -> Unit,
) {
  ElevatedButton(
    onClick = onClick,
    colors = ButtonDefaults.elevatedButtonColors(
      containerColor = MaterialTheme.colorScheme.surface,
      contentColor = color,
    ),
    contentPadding = PaddingValues(horizontal = 14.dp, vertical = 10.dp),
  ) {
    Icon(icon, contentDescription = null, modifier = Modifier.size(18.dp))
    Spacer(Modifier.width(8.dp))
    Text(label, fontWeight = FontWeight.SemiBold)
  }
}
