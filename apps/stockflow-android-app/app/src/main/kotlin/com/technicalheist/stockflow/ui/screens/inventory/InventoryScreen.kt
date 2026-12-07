package com.technicalheist.stockflow.ui.screens.inventory

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.technicalheist.stockflow.SessionState
import com.technicalheist.stockflow.StockFlowApp
import com.technicalheist.stockflow.core.model.*
import com.technicalheist.stockflow.core.utils.Formatters
import com.technicalheist.stockflow.ui.components.*
import com.technicalheist.stockflow.ui.theme.*
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun InventoryScreen(
  app: StockFlowApp,
  session: SessionState,
  initialTab: Int = 0,
) {
  val scope = rememberCoroutineScope()
  var selectedTab by remember(initialTab) { mutableIntStateOf(initialTab) }
  var stockResponse by remember { mutableStateOf<InventoryStockResponse?>(null) }
  var movements by remember { mutableStateOf<List<InventoryMovement>>(emptyList()) }
  var transfers by remember { mutableStateOf<List<StockTransfer>>(emptyList()) }
  var search by remember { mutableStateOf("") }
  var statusFilter by remember { mutableStateOf("all") }
  var locationFilter by remember { mutableStateOf("") }
  var loading by remember { mutableStateOf(true) }
  var refreshing by remember { mutableStateOf(false) }
  var error by remember { mutableStateOf<String?>(null) }
  var adjustTarget by remember { mutableStateOf<InventoryStockRow?>(null) }
  var showTransferDialog by remember { mutableStateOf(false) }

  suspend fun load(isRefresh: Boolean = false) {
    if (isRefresh) refreshing = true else loading = true
    error = null
    try {
      when (selectedTab) {
        0 -> stockResponse = app.api.getInventoryStock(locationId = locationFilter, status = statusFilter, search = search)
        1 -> movements = app.api.getInventoryMovements(locationId = locationFilter).data
        2 -> transfers = app.api.getTransfers()
      }
    } catch (e: Throwable) {
      error = e.message ?: "Failed to load inventory"
    } finally {
      loading = false
      refreshing = false
    }
  }

  LaunchedEffect(selectedTab, search, statusFilter, locationFilter) { load() }

  Column(modifier = Modifier.fillMaxSize()) {
    PrimaryTabRow(selectedTabIndex = selectedTab) {
      Tab(selected = selectedTab == 0, onClick = { selectedTab = 0 }, text = { Text("Stock") })
      Tab(selected = selectedTab == 1, onClick = { selectedTab = 1 }, text = { Text("Movements") })
      Tab(selected = selectedTab == 2, onClick = { selectedTab = 2 }, text = { Text("Transfers") })
    }

    PullToRefreshBox(
      isRefreshing = refreshing,
      onRefresh = { scope.launch { load(isRefresh = true) } },
      modifier = Modifier.fillMaxSize(),
    ) {
      LazyColumn(
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
      ) {
        if (error != null) {
          item { SfErrorBanner(error!!, onRetry = { scope.launch { load() } }) }
        }

        when (selectedTab) {
          0 -> {
            item {
              stockResponse?.summary?.let { s ->
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                  SfKpiCard("Total Value", Formatters.formatPaise(s.totalValue), "${s.totalProducts} SKUs", Icons.Rounded.Inventory, StockFlowBlue, Modifier.weight(1f))
                  SfKpiCard("Low / Out", "${s.lowStock} / ${s.outOfStock}", "Stock alerts", Icons.Rounded.Warning, Amber600, Modifier.weight(1f))
                }
                Spacer(Modifier.height(10.dp))
              }
              SfSearchBar(query = search, onQueryChange = { search = it }, placeholder = "Search stock by name or SKU...")
              Spacer(Modifier.height(8.dp))
              LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf("all" to "All", "healthy" to "Healthy", "low" to "Low", "out_of_stock" to "Out").forEach { (k, label) ->
                  item { FilterChip(selected = statusFilter == k, onClick = { statusFilter = k }, label = { Text(label) }) }
                }
                if (session.locations.size > 1) {
                  item {
                    FilterChip(
                      selected = locationFilter.isNotEmpty(),
                      onClick = {
                        locationFilter = if (locationFilter.isEmpty()) session.activeLocation?.id.orEmpty() else ""
                      },
                      label = { Text(if (locationFilter.isEmpty()) "All Stores" else session.activeLocation?.name ?: "Store") },
                    )
                  }
                }
              }
            }

            if (loading && stockResponse == null) {
              item { SfLoadingState("Loading stock...") }
            } else {
              val rows = stockResponse?.data.orEmpty()
              if (rows.isEmpty()) {
                item { SfEmptyState(title = "No stock items", subtitle = "Products and stock balances will appear here.") }
              } else {
                items(rows, key = { it.productId }) { row ->
                  SfCard {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                      Column(modifier = Modifier.weight(1f)) {
                        Text(row.name, fontWeight = FontWeight.Bold)
                        Text("SKU: ${row.sku} • Min: ${Formatters.formatMicroQty(row.minimumStock, row.unit)}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                      }
                      SfStockBadge(row.status)
                    }
                    Spacer(Modifier.height(8.dp))
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                      Column {
                        Text("On Hand: ${Formatters.formatMicroQty(row.quantity, row.unit)}", fontWeight = FontWeight.SemiBold)
                        Text("Value: ${Formatters.formatPaise(row.stockValue)}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                      }
                      if (session.hasPermission("inventory:adjust")) {
                        FilledTonalButton(onClick = { adjustTarget = row }) {
                          Text("Adjust")
                        }
                      }
                    }
                  }
                }
              }
            }
          }

          1 -> {
            if (loading && movements.isEmpty()) {
              item { SfLoadingState("Loading stock ledger...") }
            } else if (movements.isEmpty()) {
              item { SfEmptyState(title = "No movements yet", subtitle = "Every sale, purchase, return, and adjustment is logged here.") }
            } else {
              items(movements, key = { it.id }) { m ->
                SfCard {
                  Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Column(modifier = Modifier.weight(1f)) {
                      Text(m.product?.name ?: m.productId, fontWeight = FontWeight.SemiBold)
                      Text(
                        "${Formatters.formatStatusLabel(m.type)} • ${m.location?.name ?: ""} • ${Formatters.formatDateTime(m.createdAt)}",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                      )
                      m.reason?.takeIf { it.isNotBlank() }?.let {
                        Text(it, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                      }
                    }
                    Column(horizontalAlignment = Alignment.End) {
                      val prefix = if (m.quantityDelta >= 0) "+" else ""
                      Text(
                        "$prefix${Formatters.formatMicroQty(m.quantityDelta)}",
                        fontWeight = FontWeight.Bold,
                        color = if (m.quantityDelta >= 0) Emerald600 else Rose600,
                      )
                      Text(
                        "${Formatters.formatMicroQty(m.balanceBefore)} → ${Formatters.formatMicroQty(m.balanceAfter)}",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                      )
                    }
                  }
                }
              }
            }
          }

          2 -> {
            if (session.hasPermission("inventory:transfer") && session.locations.size >= 2) {
              item {
                Button(onClick = { showTransferDialog = true }, modifier = Modifier.fillMaxWidth()) {
                  Icon(Icons.Rounded.SwapHoriz, contentDescription = null)
                  Spacer(Modifier.width(8.dp))
                  Text("New Stock Transfer")
                }
              }
            }
            if (loading && transfers.isEmpty()) {
              item { SfLoadingState("Loading transfers...") }
            } else if (transfers.isEmpty()) {
              item { SfEmptyState(title = "No stock transfers", subtitle = "Transfer stock between stores or warehouses.") }
            } else {
              items(transfers, key = { it.id }) { t ->
                SfCard {
                  Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Column(modifier = Modifier.weight(1f)) {
                      Text("${t.fromLocation?.name ?: t.fromLocationId} → ${t.toLocation?.name ?: t.toLocationId}", fontWeight = FontWeight.Bold)
                      Text("${t.lines.size} items • ${Formatters.formatDateTime(t.createdAt)}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    SfDocStatusBadge(t.status)
                  }
                  if (t.status == "dispatched" && session.hasPermission("inventory:transfer")) {
                    Spacer(Modifier.height(10.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                      Button(
                        onClick = {
                          scope.launch {
                            runCatching { app.api.receiveTransfer(t.id) }.onSuccess { load() }.onFailure { error = it.message }
                          }
                        },
                        modifier = Modifier.weight(1f),
                      ) { Text("Receive") }
                      OutlinedButton(
                        onClick = {
                          scope.launch {
                            runCatching { app.api.cancelTransfer(t.id, "Cancelled from mobile") }.onSuccess { load() }.onFailure { error = it.message }
                          }
                        },
                        modifier = Modifier.weight(1f),
                      ) { Text("Cancel") }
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

  adjustTarget?.let { row ->
    AdjustStockDialog(
      row = row,
      locations = session.locations,
      defaultLocationId = session.activeLocation?.id ?: session.locations.firstOrNull()?.id.orEmpty(),
      onDismiss = { adjustTarget = null },
      onSubmit = { req ->
        scope.launch {
          runCatching { app.api.createAdjustment(req) }
            .onSuccess {
              adjustTarget = null
              load()
            }
            .onFailure { error = it.message }
        }
      },
    )
  }

  if (showTransferDialog) {
    CreateTransferDialog(
      app = app,
      locations = session.locations,
      onDismiss = { showTransferDialog = false },
      onCreated = {
        showTransferDialog = false
        scope.launch { load() }
      },
      onError = { error = it },
    )
  }
}

@Composable
private fun AdjustStockDialog(
  row: InventoryStockRow,
  locations: List<Location>,
  defaultLocationId: String,
  onDismiss: () -> Unit,
  onSubmit: (StockAdjustmentRequest) -> Unit,
) {
  var locationId by remember { mutableStateOf(defaultLocationId) }
  var type by remember { mutableStateOf("adjustment") }
  var direction by remember { mutableStateOf("in") }
  var qtyStr by remember { mutableStateOf("1") }
  var reason by remember { mutableStateOf("") }

  AlertDialog(
    onDismissRequest = onDismiss,
    title = { Text("Adjust: ${row.name}") },
    text = {
      Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        if (locations.isNotEmpty()) {
          LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            items(locations, key = { it.id }) { loc ->
              FilterChip(selected = locationId == loc.id, onClick = { locationId = loc.id }, label = { Text(loc.name) })
            }
          }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
          FilterChip(selected = direction == "in", onClick = { direction = "in" }, label = { Text("Stock In (+)") })
          FilterChip(selected = direction == "out", onClick = { direction = "out" }, label = { Text("Stock Out (-)") })
        }
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
          listOf("adjustment", "damage", "expiry").forEach { t ->
            FilterChip(selected = type == t, onClick = { type = t }, label = { Text(Formatters.formatStatusLabel(t)) })
          }
        }
        OutlinedTextField(
          value = qtyStr,
          onValueChange = { qtyStr = it },
          label = { Text("Quantity") },
          keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
          singleLine = true,
        )
        OutlinedTextField(
          value = reason,
          onValueChange = { reason = it },
          label = { Text("Reason *") },
          singleLine = true,
        )
      }
    },
    confirmButton = {
      val qty = qtyStr.toDoubleOrNull() ?: 0.0
      Button(
        onClick = { onSubmit(StockAdjustmentRequest(row.productId, locationId, type, direction, qty, reason.trim())) },
        enabled = locationId.isNotBlank() && qty > 0 && reason.isNotBlank(),
      ) { Text("Save") }
    },
    dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
  )
}

@Composable
private fun CreateTransferDialog(
  app: StockFlowApp,
  locations: List<Location>,
  onDismiss: () -> Unit,
  onCreated: () -> Unit,
  onError: (String) -> Unit,
) {
  val scope = rememberCoroutineScope()
  var products by remember { mutableStateOf<List<Product>>(emptyList()) }
  var fromId by remember { mutableStateOf(locations.firstOrNull()?.id.orEmpty()) }
  var toId by remember { mutableStateOf(locations.getOrNull(1)?.id.orEmpty()) }
  var selectedProdId by remember { mutableStateOf("") }
  var qtyStr by remember { mutableStateOf("1") }
  var note by remember { mutableStateOf("") }

  LaunchedEffect(Unit) {
    runCatching { app.api.getProducts(status = "active", pageSize = 50).data }.onSuccess {
      products = it
      selectedProdId = it.firstOrNull()?.id.orEmpty()
    }
  }

  AlertDialog(
    onDismissRequest = onDismiss,
    title = { Text("Dispatch Stock Transfer") },
    text = {
      Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text("From Location", style = MaterialTheme.typography.labelSmall)
        LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
          items(locations, key = { it.id }) { loc ->
            FilterChip(selected = fromId == loc.id, onClick = { fromId = loc.id }, label = { Text(loc.name) })
          }
        }
        Text("To Location", style = MaterialTheme.typography.labelSmall)
        LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
          items(locations, key = { it.id }) { loc ->
            FilterChip(selected = toId == loc.id, onClick = { toId = loc.id }, label = { Text(loc.name) })
          }
        }
        Text("Product", style = MaterialTheme.typography.labelSmall)
        LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
          items(products.take(15), key = { it.id }) { p ->
            FilterChip(selected = selectedProdId == p.id, onClick = { selectedProdId = p.id }, label = { Text(p.name) })
          }
        }
        OutlinedTextField(
          value = qtyStr,
          onValueChange = { qtyStr = it },
          label = { Text("Quantity") },
          keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
          singleLine = true,
        )
        OutlinedTextField(value = note, onValueChange = { note = it }, label = { Text("Note") }, singleLine = true)
      }
    },
    confirmButton = {
      val qty = qtyStr.toDoubleOrNull() ?: 0.0
      Button(
        onClick = {
          scope.launch {
            runCatching {
              app.api.createTransfer(
                StockTransferCreateRequest(
                  fromLocationId = fromId,
                  toLocationId = toId,
                  lines = listOf(StockTransferLineInput(selectedProdId, qty)),
                  note = note.ifBlank { null },
                ),
              )
            }.onSuccess { onCreated() }.onFailure { onError(it.message ?: "Transfer failed") }
          }
        },
        enabled = fromId.isNotBlank() && toId.isNotBlank() && fromId != toId && selectedProdId.isNotBlank() && qty > 0,
      ) { Text("Dispatch") }
    },
    dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
  )
}
