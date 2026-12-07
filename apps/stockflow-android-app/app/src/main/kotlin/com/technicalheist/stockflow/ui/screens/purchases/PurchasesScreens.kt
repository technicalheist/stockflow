package com.technicalheist.stockflow.ui.screens.purchases

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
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
import com.technicalheist.stockflow.core.constants.StockFlowConstants
import com.technicalheist.stockflow.core.model.*
import com.technicalheist.stockflow.core.utils.Formatters
import com.technicalheist.stockflow.ui.components.*
import com.technicalheist.stockflow.ui.screens.invoices.AddPaymentDialog
import com.technicalheist.stockflow.ui.screens.invoices.CancelDocumentDialog
import kotlinx.coroutines.launch
import java.util.UUID

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PurchasesScreen(
  app: StockFlowApp,
  session: SessionState,
  onBack: () -> Unit,
  onNewPurchase: () -> Unit,
  onOpenPurchase: (String) -> Unit,
) {
  val scope = rememberCoroutineScope()
  var purchases by remember { mutableStateOf<List<Purchase>>(emptyList()) }
  var search by remember { mutableStateOf("") }
  var loading by remember { mutableStateOf(true) }
  var refreshing by remember { mutableStateOf(false) }
  var error by remember { mutableStateOf<String?>(null) }

  suspend fun load(isRefresh: Boolean = false) {
    if (isRefresh) refreshing = true else loading = true
    error = null
    try {
      purchases = app.api.getPurchases(search = search, pageSize = 50).data
    } catch (e: Throwable) {
      error = e.message ?: "Failed to load purchases"
    } finally {
      loading = false
      refreshing = false
    }
  }

  LaunchedEffect(search) { load() }

  Scaffold(
    topBar = {
      TopAppBar(
        title = { Text("Purchases", fontWeight = FontWeight.Bold) },
        navigationIcon = { IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back") } },
      )
    },
    floatingActionButton = {
      if (session.hasPermission("purchases:create")) {
        FloatingActionButton(onClick = onNewPurchase) { Icon(Icons.Rounded.Add, contentDescription = "New Purchase") }
      }
    },
  ) { padding ->
    PullToRefreshBox(
      isRefreshing = refreshing,
      onRefresh = { scope.launch { load(isRefresh = true) } },
      modifier = Modifier.fillMaxSize().padding(padding),
    ) {
      LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        item { SfSearchBar(query = search, onQueryChange = { search = it }, placeholder = "Search supplier or notes...") }
        if (error != null) item { SfErrorBanner(error!!, onRetry = { scope.launch { load() } }) }
        if (loading && purchases.isEmpty()) {
          item { SfLoadingState("Loading purchases...") }
        } else if (purchases.isEmpty()) {
          item { SfEmptyState(title = "No purchases yet", subtitle = "Receive inbound stock from suppliers here.") }
        } else {
          items(purchases, key = { it.id }) { p ->
            SfCard(onClick = { onOpenPurchase(p.id) }) {
              Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Column(modifier = Modifier.weight(1f)) {
                  Text(p.supplier?.name ?: "Supplier", fontWeight = FontWeight.Bold)
                  Text(Formatters.formatDateTime(p.createdAt), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                Column(horizontalAlignment = Alignment.End, verticalArrangement = Arrangement.spacedBy(4.dp)) {
                  Text(Formatters.formatPaise(p.totalPaise), fontWeight = FontWeight.Bold)
                  if (p.amountDuePaise > 0 && p.status != "cancelled") {
                    SfBadge("Due ${Formatters.formatPaise(p.amountDuePaise)}", BadgeTone.WARNING)
                  } else {
                    SfDocStatusBadge(p.status)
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

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun NewPurchaseScreen(
  app: StockFlowApp,
  session: SessionState,
  onBack: () -> Unit,
  onCompleted: (String) -> Unit,
) {
  val scope = rememberCoroutineScope()
  var suppliers by remember { mutableStateOf<List<Supplier>>(emptyList()) }
  var products by remember { mutableStateOf<List<Product>>(emptyList()) }
  var selectedSupplier by remember { mutableStateOf<Supplier?>(null) }
  var lines by remember { mutableStateOf<List<Pair<Product, Double>>>(emptyList()) }
  var paymentMethod by remember { mutableStateOf("bank_transfer") }
  var paidStr by remember { mutableStateOf("") }
  var chargesStr by remember { mutableStateOf("") }
  var notes by remember { mutableStateOf("") }
  var submitting by remember { mutableStateOf(false) }
  var error by remember { mutableStateOf<String?>(null) }
  val idempotencyKey = remember { UUID.randomUUID().toString() }

  LaunchedEffect(Unit) {
    runCatching {
      suppliers = app.api.getSuppliers(pageSize = 50).data
      products = app.api.getProducts(status = "active", pageSize = 50).data
      selectedSupplier = suppliers.firstOrNull()
    }.onFailure { error = it.message }
  }

  val estSubtotal = lines.sumOf { (p, q) -> (p.purchasePrice * q).toLong() }

  Scaffold(
    topBar = {
      TopAppBar(
        title = { Text("New Purchase", fontWeight = FontWeight.Bold) },
        navigationIcon = { IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back") } },
      )
    },
  ) { padding ->
    LazyColumn(
      modifier = Modifier.fillMaxSize().padding(padding),
      contentPadding = PaddingValues(16.dp),
      verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
      if (error != null) item { SfErrorBanner(error!!) }

      item {
        SfCard {
          SfSectionHeader("Select Supplier")
          Spacer(Modifier.height(8.dp))
          if (suppliers.isEmpty()) {
            Text("No suppliers found. Add a supplier in Contacts first.", color = MaterialTheme.colorScheme.onSurfaceVariant)
          } else {
            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
              items(suppliers, key = { it.id }) { s ->
                FilterChip(selected = selectedSupplier?.id == s.id, onClick = { selectedSupplier = s }, label = { Text(s.name) })
              }
            }
          }
        }
      }

      item {
        SfCard {
          SfSectionHeader("Add Products")
          Spacer(Modifier.height(8.dp))
          LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            items(products.take(25), key = { it.id }) { p ->
              AssistChip(
                onClick = {
                  val idx = lines.indexOfFirst { it.first.id == p.id }
                  lines = if (idx >= 0) {
                    lines.toMutableList().apply { this[idx] = p to (this[idx].second + 1.0) }
                  } else {
                    lines + (p to 1.0)
                  }
                },
                label = { Text("${p.name} (${Formatters.formatPaise(p.purchasePrice)})") },
              )
            }
          }
        }
      }

      items(lines, key = { it.first.id }) { (prod, qty) ->
        SfCard {
          Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Column(modifier = Modifier.weight(1f)) {
              Text(prod.name, fontWeight = FontWeight.SemiBold)
              Text(Formatters.formatPaise(prod.purchasePrice), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            SfQuantityStepper(
              quantity = qty,
              onDecrement = {
                lines = if (qty <= 1.0) lines.filterNot { it.first.id == prod.id }
                else lines.map { if (it.first.id == prod.id) prod to (qty - 1.0) else it }
              },
              onIncrement = {
                lines = lines.map { if (it.first.id == prod.id) prod to (qty + 1.0) else it }
              },
            )
          }
        }
      }

      if (lines.isNotEmpty()) {
        item {
          SfCard {
            OutlinedTextField(
              value = chargesStr,
              onValueChange = { chargesStr = it },
              label = { Text("Additional Charges (₹)") },
              keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
              singleLine = true,
              modifier = Modifier.fillMaxWidth(),
            )
            Spacer(Modifier.height(8.dp))
            LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
              items(StockFlowConstants.PAYMENT_METHODS) { m ->
                FilterChip(selected = paymentMethod == m, onClick = { paymentMethod = m }, label = { Text(Formatters.formatMethodLabel(m)) })
              }
            }
            if (paymentMethod != "credit") {
              Spacer(Modifier.height(8.dp))
              OutlinedTextField(
                value = paidStr,
                onValueChange = { paidStr = it },
                label = { Text("Paid Amount (₹, blank = 0)") },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
              )
            }
            Spacer(Modifier.height(8.dp))
            OutlinedTextField(value = notes, onValueChange = { notes = it }, label = { Text("Notes") }, singleLine = true, modifier = Modifier.fillMaxWidth())
            Spacer(Modifier.height(10.dp))
            SfMoneyRow("Estimated Subtotal", estSubtotal, bold = true)
            Spacer(Modifier.height(12.dp))
            Button(
              onClick = {
                val supId = selectedSupplier?.id ?: return@Button
                val locId = session.activeLocation?.id ?: return@Button
                scope.launch {
                  submitting = true
                  error = null
                  try {
                    val paidPaise = Formatters.rupeesInputToPaise(paidStr) ?: 0L
                    val created = app.api.createPurchase(
                      CreatePurchaseRequest(
                        supplierId = supId,
                        locationId = locId,
                        lines = lines.map { (p, q) -> CreatePurchaseLineRequest(p.id, q, p.purchasePrice) },
                        additionalChargesPaise = Formatters.rupeesInputToPaise(chargesStr) ?: 0L,
                        notes = notes.ifBlank { null },
                        payments = if (paidPaise > 0 && paymentMethod != "credit") listOf(PaymentInput(paymentMethod, paidPaise)) else null,
                        idempotencyKey = idempotencyKey,
                      ),
                    )
                    onCompleted(created.id)
                  } catch (e: Throwable) {
                    error = e.message ?: "Failed to record purchase"
                  } finally {
                    submitting = false
                  }
                }
              },
              enabled = !submitting && selectedSupplier != null && session.activeLocation != null,
              shape = RoundedCornerShape(12.dp),
              modifier = Modifier.fillMaxWidth().height(50.dp),
            ) {
              Text(if (submitting) "Receiving..." else "Complete Purchase")
            }
          }
        }
      }
    }
  }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PurchaseDetailScreen(
  app: StockFlowApp,
  session: SessionState,
  purchaseId: String,
  onBack: () -> Unit,
) {
  val scope = rememberCoroutineScope()
  var purchase by remember { mutableStateOf<Purchase?>(null) }
  var loading by remember { mutableStateOf(true) }
  var error by remember { mutableStateOf<String?>(null) }
  var showPayment by remember { mutableStateOf(false) }
  var showCancel by remember { mutableStateOf(false) }
  var showReturn by remember { mutableStateOf(false) }

  suspend fun load() {
    loading = true
    error = null
    runCatching { app.api.getPurchase(purchaseId) }
      .onSuccess { purchase = it }
      .onFailure { error = it.message }
    loading = false
  }

  LaunchedEffect(purchaseId) { load() }

  Scaffold(
    topBar = {
      TopAppBar(
        title = { Text("Purchase Detail", fontWeight = FontWeight.Bold) },
        navigationIcon = { IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back") } },
      )
    },
  ) { padding ->
    if (loading && purchase == null) {
      SfLoadingState("Loading purchase...", Modifier.padding(padding))
      return@Scaffold
    }

    LazyColumn(
      modifier = Modifier.fillMaxSize().padding(padding),
      contentPadding = PaddingValues(16.dp),
      verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
      if (error != null) item { SfErrorBanner(error!!, onRetry = { scope.launch { load() } }) }
      val p = purchase ?: return@LazyColumn

      item {
        SfCard {
          Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Column {
              Text(p.supplier?.name ?: "Supplier", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
              Text(Formatters.formatDateTime(p.createdAt), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            SfDocStatusBadge(p.status)
          }
        }
      }

      item {
        SfCard {
          SfSectionHeader("Items (${p.lines.size})")
          Spacer(Modifier.height(8.dp))
          p.lines.forEachIndexed { idx, line ->
            if (idx > 0) HorizontalDivider(modifier = Modifier.padding(vertical = 8.dp))
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
              Column(Modifier.weight(1f)) {
                Text(line.product?.name ?: line.productId, fontWeight = FontWeight.SemiBold)
                Text("${Formatters.formatMicroQty(line.quantity)} × ${Formatters.formatPaise(line.unitPricePaise)}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
              }
              Text(Formatters.formatPaise(line.lineTotalPaise), fontWeight = FontWeight.Bold)
            }
          }
        }
      }

      item {
        SfCard {
          SfMoneyRow("Subtotal", p.subtotalPaise)
          if (p.additionalChargesPaise > 0) SfMoneyRow("Additional Charges", p.additionalChargesPaise)
          SfMoneyRow("Tax", p.taxPaise)
          HorizontalDivider(modifier = Modifier.padding(vertical = 8.dp))
          SfMoneyRow("Total", p.totalPaise, bold = true)
          SfMoneyRow("Paid", p.amountPaidPaise)
          if (p.amountDuePaise > 0) SfMoneyRow("Balance Due", p.amountDuePaise, bold = true, valueColor = MaterialTheme.colorScheme.error)
        }
      }

      item {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
          if (p.amountDuePaise > 0 && p.status != "cancelled" && session.hasPermission("payments:create")) {
            Button(onClick = { showPayment = true }, modifier = Modifier.weight(1f)) { Text("Pay Supplier") }
          }
          if (p.status != "cancelled" && p.status != "returned" && session.hasPermission("purchases:returns")) {
            FilledTonalButton(onClick = { showReturn = true }, modifier = Modifier.weight(1f)) { Text("Purchase Return") }
          }
        }
        if (p.status != "cancelled" && session.hasPermission("purchases:cancel")) {
          Spacer(Modifier.height(8.dp))
          OutlinedButton(
            onClick = { showCancel = true },
            modifier = Modifier.fillMaxWidth(),
            colors = ButtonDefaults.outlinedButtonColors(contentColor = MaterialTheme.colorScheme.error),
          ) { Text("Cancel Purchase") }
        }
      }
    }
  }

  val p = purchase
  if (showPayment && p != null) {
    AddPaymentDialog(
      maxDuePaise = p.amountDuePaise,
      onDismiss = { showPayment = false },
      onSubmit = { method, amount, ref ->
        scope.launch {
          runCatching { app.api.addPurchasePayment(p.id, PaymentInput(method, amount, ref.ifBlank { null })) }
            .onSuccess { purchase = it; showPayment = false }
            .onFailure { error = it.message }
        }
      },
    )
  }

  if (showCancel && p != null) {
    CancelDocumentDialog("Cancel Purchase", { showCancel = false }) { reason ->
      scope.launch {
        runCatching { app.api.cancelPurchase(p.id, reason) }
          .onSuccess { showCancel = false; load() }
          .onFailure { error = it.message }
      }
    }
  }

  if (showReturn && p != null) {
    val quantities = remember { mutableStateMapOf<String, String>().apply { p.lines.forEach { put(it.id, "0") } } }
    var reason by remember { mutableStateOf("") }
    AlertDialog(
      onDismissRequest = { showReturn = false },
      title = { Text("Purchase Return") },
      text = {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
          p.lines.forEach { line ->
            val max = Formatters.microQtyToDecimal(line.quantity - line.returnedQuantity)
            if (max > 0.0) {
              Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Text("${line.product?.name ?: line.productId} (max $max)", modifier = Modifier.weight(1f))
                OutlinedTextField(
                  value = quantities[line.id] ?: "0",
                  onValueChange = { quantities[line.id] = it },
                  keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                  singleLine = true,
                  modifier = Modifier.width(80.dp),
                )
              }
            }
          }
          OutlinedTextField(value = reason, onValueChange = { reason = it }, label = { Text("Reason") }, singleLine = true)
        }
      },
      confirmButton = {
        val reqLines = p.lines.mapNotNull { l ->
          val q = quantities[l.id]?.toDoubleOrNull() ?: 0.0
          if (q > 0.0) PurchaseReturnLineInput(l.id, q) else null
        }
        Button(
          onClick = {
            scope.launch {
              runCatching { app.api.createPurchaseReturn(CreatePurchaseReturnRequest(p.id, reqLines, "credit", reason.ifBlank { null })) }
                .onSuccess { showReturn = false; load() }
                .onFailure { error = it.message }
            }
          },
          enabled = reqLines.isNotEmpty(),
        ) { Text("Submit Return") }
      },
      dismissButton = { TextButton(onClick = { showReturn = false }) { Text("Cancel") } },
    )
  }
}
