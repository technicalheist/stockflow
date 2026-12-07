package com.technicalheist.stockflow.ui.screens.invoices

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.ReceiptLong
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.technicalheist.stockflow.SessionState
import com.technicalheist.stockflow.StockFlowApp
import com.technicalheist.stockflow.core.constants.StockFlowConstants
import com.technicalheist.stockflow.core.model.*
import com.technicalheist.stockflow.core.network.ApiException
import com.technicalheist.stockflow.core.pdf.InvoicePdfGenerator
import com.technicalheist.stockflow.core.utils.Formatters
import com.technicalheist.stockflow.ui.components.*
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun InvoicesScreen(
  app: StockFlowApp,
  onBack: () -> Unit,
  onOpenInvoice: (String) -> Unit,
) {
  val scope = rememberCoroutineScope()
  var sales by remember { mutableStateOf<List<Sale>>(emptyList()) }
  var search by remember { mutableStateOf("") }
  var statusFilter by remember { mutableStateOf("") }
  var loading by remember { mutableStateOf(true) }
  var refreshing by remember { mutableStateOf(false) }
  var error by remember { mutableStateOf<String?>(null) }

  suspend fun load(isRefresh: Boolean = false) {
    if (isRefresh) refreshing = true else loading = true
    error = null
    try {
      sales = app.api.getSales(search = search, status = statusFilter, pageSize = 50).data
    } catch (e: Throwable) {
      error = e.message ?: "Failed to load invoices"
    } finally {
      loading = false
      refreshing = false
    }
  }

  LaunchedEffect(search, statusFilter) { load() }

  Scaffold(
    topBar = {
      TopAppBar(
        title = { Text("Invoices & Sales", fontWeight = FontWeight.Bold) },
        navigationIcon = {
          IconButton(onClick = onBack) {
            Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back")
          }
        },
      )
    },
  ) { padding ->
    PullToRefreshBox(
      isRefreshing = refreshing,
      onRefresh = { scope.launch { load(isRefresh = true) } },
      modifier = Modifier
        .fillMaxSize()
        .padding(padding),
    ) {
      LazyColumn(
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
      ) {
        item {
          SfSearchBar(query = search, onQueryChange = { search = it }, placeholder = "Search invoice # or customer...")
          Spacer(Modifier.height(8.dp))
          LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf("" to "All", "completed" to "Completed", "partially_returned" to "Part Returned", "returned" to "Returned", "cancelled" to "Cancelled").forEach { (k, label) ->
              item {
                FilterChip(
                  selected = statusFilter == k,
                  onClick = { statusFilter = k },
                  label = { Text(label) },
                )
              }
            }
          }
        }

        if (error != null) {
          item { SfErrorBanner(error!!, onRetry = { scope.launch { load() } }) }
        }

        if (loading && sales.isEmpty()) {
          item { SfLoadingState("Loading invoices...") }
        } else if (sales.isEmpty()) {
          item {
            SfEmptyState(
              icon = Icons.AutoMirrored.Rounded.ReceiptLong,
              title = "No invoices found",
              subtitle = "Completed sales appear here automatically.",
            )
          }
        } else {
          items(sales, key = { it.id }) { sale ->
            SfCard(onClick = { onOpenInvoice(sale.id) }) {
              Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
              ) {
                Column(modifier = Modifier.weight(1f)) {
                  Text(sale.invoice?.number ?: "SALE-${sale.id.takeLast(6)}", fontWeight = FontWeight.Bold)
                  Text(
                    "${sale.customer?.name ?: "Walk-in"} • ${Formatters.formatDateTime(sale.createdAt)}",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                  )
                }
                Column(horizontalAlignment = Alignment.End, verticalArrangement = Arrangement.spacedBy(4.dp)) {
                  Text(Formatters.formatPaise(sale.totalPaise), fontWeight = FontWeight.Bold)
                  if (sale.amountDuePaise > 0 && sale.status != "cancelled") {
                    SfBadge("Due ${Formatters.formatPaise(sale.amountDuePaise)}", BadgeTone.WARNING)
                  } else {
                    SfDocStatusBadge(sale.status)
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
fun InvoiceDetailScreen(
  app: StockFlowApp,
  session: SessionState,
  saleId: String,
  onBack: () -> Unit,
) {
  val scope = rememberCoroutineScope()
  val context = LocalContext.current
  var sale by remember { mutableStateOf<Sale?>(null) }
  var loading by remember { mutableStateOf(true) }
  var error by remember { mutableStateOf<String?>(null) }
  var showAddPayment by remember { mutableStateOf(false) }
  var showCancelDialog by remember { mutableStateOf(false) }
  var showReturnDialog by remember { mutableStateOf(false) }

  suspend fun load() {
    loading = true
    error = null
    try {
      sale = app.api.getSale(saleId)
    } catch (e: Throwable) {
      error = e.message ?: "Failed to load invoice"
    } finally {
      loading = false
    }
  }

  LaunchedEffect(saleId) { load() }

  Scaffold(
    topBar = {
      TopAppBar(
        title = { Text(sale?.invoice?.number ?: "Invoice Detail", fontWeight = FontWeight.Bold) },
        navigationIcon = {
          IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back") }
        },
        actions = {
          sale?.let { s ->
            IconButton(onClick = { InvoicePdfGenerator.generateAndShare(context, s, session.business) }) {
              Icon(Icons.Rounded.Share, contentDescription = "Share Invoice PDF")
            }
          }
        },
      )
    },
  ) { padding ->
    if (loading && sale == null) {
      SfLoadingState("Loading invoice...", Modifier.padding(padding))
      return@Scaffold
    }

    LazyColumn(
      modifier = Modifier
        .fillMaxSize()
        .padding(padding),
      contentPadding = PaddingValues(16.dp),
      verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
      if (error != null) {
        item { SfErrorBanner(error!!, onRetry = { scope.launch { load() } }) }
      }

      val s = sale ?: return@LazyColumn

      item {
        SfCard {
          Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Column {
              Text(s.invoice?.number ?: s.id, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
              Text(Formatters.formatDateTime(s.createdAt), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            SfDocStatusBadge(s.status)
          }
          Spacer(Modifier.height(10.dp))
          Text("Customer: ${s.customer?.name ?: "Walk-in Customer"}", fontWeight = FontWeight.Medium)
          s.location?.name?.takeIf { it.isNotBlank() }?.let {
            Text("Store: $it", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
          }
          s.cancelledReason?.takeIf { it.isNotBlank() }?.let {
            Spacer(Modifier.height(6.dp))
            SfBadge("Cancelled: $it", BadgeTone.DANGER)
          }
        }
      }

      item {
        SfCard {
          SfSectionHeader(title = "Items (${s.lines.size})")
          Spacer(Modifier.height(8.dp))
          s.lines.forEachIndexed { idx, line ->
            if (idx > 0) HorizontalDivider(modifier = Modifier.padding(vertical = 8.dp))
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
              Column(modifier = Modifier.weight(1f)) {
                Text(line.product?.name ?: line.productId, fontWeight = FontWeight.SemiBold)
                Text(
                  "${Formatters.formatMicroQty(line.quantity, line.product?.unit?.shortName)} × ${Formatters.formatPaise(line.unitPricePaise)} • Tax ${line.taxRatePercent}%",
                  style = MaterialTheme.typography.bodySmall,
                  color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                if (line.returnedQuantity > 0) {
                  Text(
                    "Returned: ${Formatters.formatMicroQty(line.returnedQuantity)}",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.tertiary,
                  )
                }
              }
              Text(Formatters.formatPaise(line.lineTotalPaise), fontWeight = FontWeight.Bold)
            }
          }
        }
      }

      item {
        SfCard {
          SfSectionHeader(title = "Summary")
          Spacer(Modifier.height(8.dp))
          SfMoneyRow("Subtotal", s.subtotalPaise)
          if (s.discountPaise > 0) SfMoneyRow("Discount", -s.discountPaise)
          SfMoneyRow("GST / Tax", s.taxPaise)
          HorizontalDivider(modifier = Modifier.padding(vertical = 8.dp))
          SfMoneyRow("Total", s.totalPaise, bold = true)
          SfMoneyRow("Paid", s.amountPaidPaise)
          if (s.amountDuePaise > 0) {
            SfMoneyRow("Balance Due", s.amountDuePaise, bold = true, valueColor = MaterialTheme.colorScheme.error)
          }
        }
      }

      if (s.payments.isNotEmpty()) {
        item {
          SfCard {
            SfSectionHeader(title = "Payments (${s.payments.size})")
            Spacer(Modifier.height(8.dp))
            s.payments.forEachIndexed { idx, p ->
              if (idx > 0) HorizontalDivider(modifier = Modifier.padding(vertical = 6.dp))
              Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Column {
                  Text(Formatters.formatMethodLabel(p.method), fontWeight = FontWeight.SemiBold)
                  Text(Formatters.formatDateTime(p.receivedAt), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                Text(Formatters.formatPaise(p.amountPaise), fontWeight = FontWeight.Bold)
              }
            }
          }
        }
      }

      item {
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
          if (s.amountDuePaise > 0 && s.status != "cancelled" && session.hasPermission("payments:create")) {
            Button(onClick = { showAddPayment = true }, modifier = Modifier.weight(1f)) {
              Icon(Icons.Rounded.Payments, contentDescription = null, modifier = Modifier.size(18.dp))
              Spacer(Modifier.width(6.dp))
              Text("Add Payment")
            }
          }
          if (s.invoice != null && s.status != "cancelled" && s.status != "returned" && session.hasPermission("sales:returns")) {
            FilledTonalButton(onClick = { showReturnDialog = true }, modifier = Modifier.weight(1f)) {
              Text("Sales Return")
            }
          }
        }
        if (s.status != "cancelled" && session.hasPermission("sales:cancel")) {
          Spacer(Modifier.height(8.dp))
          OutlinedButton(
            onClick = { showCancelDialog = true },
            modifier = Modifier.fillMaxWidth(),
            colors = ButtonDefaults.outlinedButtonColors(contentColor = MaterialTheme.colorScheme.error),
          ) {
            Text("Cancel Invoice")
          }
        }
      }
    }
  }

  val s = sale
  if (showAddPayment && s != null) {
    AddPaymentDialog(
      maxDuePaise = s.amountDuePaise,
      onDismiss = { showAddPayment = false },
      onSubmit = { method, amountPaise, ref ->
        scope.launch {
          runCatching {
            app.api.addSalePayment(s.id, PaymentInput(method, amountPaise, ref.ifBlank { null }))
          }.onSuccess {
            sale = it
            showAddPayment = false
          }.onFailure { error = it.message }
        }
      },
    )
  }

  if (showCancelDialog && s != null) {
    CancelDocumentDialog(
      title = "Cancel Invoice ${s.invoice?.number ?: ""}",
      onDismiss = { showCancelDialog = false },
      onConfirm = { reason ->
        scope.launch {
          runCatching { app.api.cancelSale(s.id, reason) }
            .onSuccess {
              showCancelDialog = false
              load()
            }
            .onFailure { error = it.message }
        }
      },
    )
  }

  if (showReturnDialog && s != null && s.invoice != null) {
    CreateSalesReturnDialog(
      sale = s,
      onDismiss = { showReturnDialog = false },
      onSubmit = { req ->
        scope.launch {
          runCatching { app.api.createSalesReturn(req) }
            .onSuccess {
              showReturnDialog = false
              load()
            }
            .onFailure { error = (it as? ApiException)?.message ?: it.message }
        }
      },
    )
  }
}

@Composable
fun AddPaymentDialog(
  maxDuePaise: Long,
  onDismiss: () -> Unit,
  onSubmit: (String, Long, String) -> Unit,
) {
  var method by remember { mutableStateOf("cash") }
  var amountStr by remember { mutableStateOf(Formatters.paiseToEditableRupees(maxDuePaise)) }
  var reference by remember { mutableStateOf("") }

  AlertDialog(
    onDismissRequest = onDismiss,
    title = { Text("Record Payment") },
    text = {
      Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
          items(StockFlowConstants.PAYMENT_METHODS.filter { it != "credit" }) { m ->
            FilterChip(selected = method == m, onClick = { method = m }, label = { Text(Formatters.formatMethodLabel(m)) })
          }
        }
        OutlinedTextField(
          value = amountStr,
          onValueChange = { amountStr = it },
          label = { Text("Amount (₹)") },
          keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
          singleLine = true,
        )
        OutlinedTextField(
          value = reference,
          onValueChange = { reference = it },
          label = { Text("Reference (optional)") },
          singleLine = true,
        )
      }
    },
    confirmButton = {
      val paise = Formatters.rupeesInputToPaise(amountStr) ?: 0L
      Button(onClick = { onSubmit(method, paise, reference) }, enabled = paise > 0) {
        Text("Save Payment")
      }
    },
    dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
  )
}

@Composable
fun CancelDocumentDialog(title: String, onDismiss: () -> Unit, onConfirm: (String) -> Unit) {
  var reason by remember { mutableStateOf("") }
  AlertDialog(
    onDismissRequest = onDismiss,
    title = { Text(title) },
    text = {
      OutlinedTextField(
        value = reason,
        onValueChange = { reason = it },
        label = { Text("Cancellation Reason *") },
        modifier = Modifier.fillMaxWidth(),
      )
    },
    confirmButton = {
      Button(
        onClick = { onConfirm(reason.trim()) },
        enabled = reason.isNotBlank(),
        colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.error),
      ) { Text("Confirm Cancel") }
    },
    dismissButton = { TextButton(onClick = onDismiss) { Text("Keep") } },
  )
}

@Composable
private fun CreateSalesReturnDialog(
  sale: Sale,
  onDismiss: () -> Unit,
  onSubmit: (CreateSalesReturnRequest) -> Unit,
) {
  val invoiceId = sale.invoice?.id ?: return
  val quantities = remember {
    mutableStateMapOf<String, String>().apply {
      sale.lines.forEach { put(it.id, "0") }
    }
  }
  var refundMethod by remember { mutableStateOf("credit") }
  var reason by remember { mutableStateOf("") }

  AlertDialog(
    onDismissRequest = onDismiss,
    title = { Text("Sales Return") },
    text = {
      Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        sale.lines.forEach { line ->
          val remaining = Formatters.microQtyToDecimal(line.quantity - line.returnedQuantity)
          if (remaining > 0.0) {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
              Column(modifier = Modifier.weight(1f)) {
                Text(line.product?.name ?: line.productId, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.SemiBold)
                Text("Max: $remaining", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
              }
              OutlinedTextField(
                value = quantities[line.id] ?: "0",
                onValueChange = { quantities[line.id] = it },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                singleLine = true,
                modifier = Modifier.width(84.dp),
              )
            }
          }
        }
        LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
          items(StockFlowConstants.PAYMENT_METHODS) { m ->
            FilterChip(selected = refundMethod == m, onClick = { refundMethod = m }, label = { Text(Formatters.formatMethodLabel(m)) })
          }
        }
        OutlinedTextField(
          value = reason,
          onValueChange = { reason = it },
          label = { Text("Reason (optional)") },
          singleLine = true,
          modifier = Modifier.fillMaxWidth(),
        )
      }
    },
    confirmButton = {
      val inputLines = sale.lines.mapNotNull { l ->
        val q = quantities[l.id]?.toDoubleOrNull() ?: 0.0
        if (q > 0.0) SalesReturnLineInput(l.id, q) else null
      }
      Button(
        onClick = { onSubmit(CreateSalesReturnRequest(invoiceId, inputLines, refundMethod, reason.ifBlank { null })) },
        enabled = inputLines.isNotEmpty(),
      ) { Text("Process Return") }
    },
    dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
  )
}
