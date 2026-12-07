package com.technicalheist.stockflow.ui.screens.returns

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material3.*
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.technicalheist.stockflow.StockFlowApp
import com.technicalheist.stockflow.core.model.PurchaseReturn
import com.technicalheist.stockflow.core.model.SalesReturn
import com.technicalheist.stockflow.core.utils.Formatters
import com.technicalheist.stockflow.ui.components.*
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ReturnsScreen(
  app: StockFlowApp,
  onBack: () -> Unit,
  onOpenSale: (String) -> Unit,
  onOpenPurchase: (String) -> Unit,
) {
  val scope = rememberCoroutineScope()
  var tab by remember { mutableIntStateOf(0) }
  var salesReturns by remember { mutableStateOf<List<SalesReturn>>(emptyList()) }
  var purchaseReturns by remember { mutableStateOf<List<PurchaseReturn>>(emptyList()) }
  var loading by remember { mutableStateOf(true) }
  var refreshing by remember { mutableStateOf(false) }
  var error by remember { mutableStateOf<String?>(null) }

  suspend fun load(isRefresh: Boolean = false) {
    if (isRefresh) refreshing = true else loading = true
    error = null
    try {
      if (tab == 0) salesReturns = app.api.getSalesReturns()
      else purchaseReturns = app.api.getPurchaseReturns()
    } catch (e: Throwable) {
      error = e.message ?: "Failed to load returns"
    } finally {
      loading = false
      refreshing = false
    }
  }

  LaunchedEffect(tab) { load() }

  Scaffold(
    topBar = {
      TopAppBar(
        title = { Text("Returns", fontWeight = FontWeight.Bold) },
        navigationIcon = { IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back") } },
      )
    },
  ) { padding ->
    Column(modifier = Modifier.fillMaxSize().padding(padding)) {
      PrimaryTabRow(selectedTabIndex = tab) {
        Tab(selected = tab == 0, onClick = { tab = 0 }, text = { Text("Sales Returns") })
        Tab(selected = tab == 1, onClick = { tab = 1 }, text = { Text("Purchase Returns") })
      }
      PullToRefreshBox(
        isRefreshing = refreshing,
        onRefresh = { scope.launch { load(isRefresh = true) } },
        modifier = Modifier.fillMaxSize(),
      ) {
        LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
          if (error != null) item { SfErrorBanner(error!!, onRetry = { scope.launch { load() } }) }
          if (tab == 0) {
            if (loading && salesReturns.isEmpty()) item { SfLoadingState("Loading sales returns...") }
            else if (salesReturns.isEmpty()) item { SfEmptyState(title = "No sales returns", subtitle = "Open any invoice to process a sales return.") }
            else items(salesReturns, key = { it.id }) { sr ->
              SfCard(onClick = { onOpenSale(sr.saleId) }) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                  Column(Modifier.weight(1f)) {
                    Text(sr.sale?.invoice?.number ?: "Return", fontWeight = FontWeight.Bold)
                    Text("${sr.customer?.name ?: "Walk-in"} • ${Formatters.formatDateTime(sr.createdAt)}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                  }
                  Column(horizontalAlignment = Alignment.End) {
                    Text(Formatters.formatPaise(sr.refundAmountPaise), fontWeight = FontWeight.Bold)
                    SfBadge(Formatters.formatMethodLabel(sr.refundMethod), BadgeTone.INFO)
                  }
                }
              }
            }
          } else {
            if (loading && purchaseReturns.isEmpty()) item { SfLoadingState("Loading purchase returns...") }
            else if (purchaseReturns.isEmpty()) item { SfEmptyState(title = "No purchase returns", subtitle = "Open any purchase to return stock to a supplier.") }
            else items(purchaseReturns, key = { it.id }) { pr ->
              SfCard(onClick = { onOpenPurchase(pr.purchaseId) }) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                  Column(Modifier.weight(1f)) {
                    Text(pr.supplier?.name ?: "Supplier", fontWeight = FontWeight.Bold)
                    Text(Formatters.formatDateTime(pr.createdAt), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                  }
                  Column(horizontalAlignment = Alignment.End) {
                    Text(Formatters.formatPaise(pr.creditAmountPaise), fontWeight = FontWeight.Bold)
                    SfBadge(Formatters.formatMethodLabel(pr.creditMethod), BadgeTone.INFO)
                  }
                }
              }
            }
          }
        }
      }
    }
  }
}
