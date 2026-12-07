package com.technicalheist.stockflow.ui.screens.reports

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.technicalheist.stockflow.StockFlowApp
import com.technicalheist.stockflow.core.model.*
import com.technicalheist.stockflow.core.utils.Formatters
import com.technicalheist.stockflow.ui.components.*
import com.technicalheist.stockflow.ui.theme.*
import kotlinx.coroutines.launch
import java.time.Instant
import java.time.temporal.ChronoUnit

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ReportsScreen(
  app: StockFlowApp,
  onBack: () -> Unit,
) {
  val scope = rememberCoroutineScope()
  var rangeDays by remember { mutableIntStateOf(30) }
  var salesSummary by remember { mutableStateOf<ReportSalesSummary?>(null) }
  var purchasesSummary by remember { mutableStateOf<ReportPurchasesSummary?>(null) }
  var profit by remember { mutableStateOf<ReportProfit?>(null) }
  var tax by remember { mutableStateOf<ReportTax?>(null) }
  var returns by remember { mutableStateOf<ReportReturnsSummary?>(null) }
  var invReport by remember { mutableStateOf<InventoryReportResponse?>(null) }
  var custDues by remember { mutableStateOf<DuesResponse?>(null) }
  var supDues by remember { mutableStateOf<DuesResponse?>(null) }
  var loading by remember { mutableStateOf(true) }
  var error by remember { mutableStateOf<String?>(null) }

  suspend fun load() {
    loading = true
    error = null
    val now = Instant.now()
    val from = if (rangeDays > 0) now.minus(rangeDays.toLong(), ChronoUnit.DAYS).toString() else ""
    val to = if (rangeDays > 0) now.toString() else ""
    try {
      salesSummary = app.api.getSalesSummary(from, to)
      purchasesSummary = app.api.getPurchasesSummary(from, to)
      profit = app.api.getProfitReport(from, to)
      tax = app.api.getTaxReport(from, to)
      returns = app.api.getReturnsSummary(from, to)
      invReport = app.api.getInventoryReport()
      custDues = app.api.getCustomerDues()
      supDues = app.api.getSupplierDues()
    } catch (e: Throwable) {
      error = e.message ?: "Failed to load reports"
    } finally {
      loading = false
    }
  }

  LaunchedEffect(rangeDays) { load() }

  Scaffold(
    topBar = {
      TopAppBar(
        title = { Text("Business Reports", fontWeight = FontWeight.Bold) },
        navigationIcon = { IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back") } },
      )
    },
  ) { padding ->
    LazyColumn(
      modifier = Modifier.fillMaxSize().padding(padding),
      contentPadding = PaddingValues(16.dp),
      verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
      item {
        LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
          listOf(1 to "24 Hours", 7 to "7 Days", 30 to "30 Days", 365 to "1 Year", 0 to "All Time").forEach { (days, label) ->
            item { FilterChip(selected = rangeDays == days, onClick = { rangeDays = days }, label = { Text(label) }) }
          }
        }
      }

      if (error != null) item { SfErrorBanner(error!!, onRetry = { scope.launch { load() } }) }
      if (loading && salesSummary == null) {
        item { SfLoadingState("Generating reports...") }
        return@LazyColumn
      }

      profit?.let { p ->
        item {
          SfCard {
            SfSectionHeader("Profit & Loss")
            Spacer(Modifier.height(8.dp))
            SfMoneyRow("Revenue (excl. tax)", p.revenue)
            SfMoneyRow("Cost of Goods", p.costOfGoods)
            HorizontalDivider(modifier = Modifier.padding(vertical = 8.dp))
            SfMoneyRow("Gross Profit (${p.grossMargin}%)", p.grossProfit, bold = true, valueColor = if (p.grossProfit >= 0) Emerald600 else Rose600)
          }
        }
      }

      salesSummary?.let { s ->
        item {
          SfCard {
            SfSectionHeader("Sales Summary (${s.invoiceCount} invoices)")
            Spacer(Modifier.height(8.dp))
            SfMoneyRow("Total Sales", s.totalSales, bold = true)
            SfMoneyRow("Tax Collected", s.taxCollected)
            SfMoneyRow("Paid", s.amountPaid)
            SfMoneyRow("Receivable Due", s.amountDue, valueColor = if (s.amountDue > 0) Amber600 else Emerald600)
            if (s.byPaymentMethod.isNotEmpty()) {
              HorizontalDivider(modifier = Modifier.padding(vertical = 8.dp))
              s.byPaymentMethod.forEach { m ->
                SfMoneyRow(Formatters.formatMethodLabel(m.method), m.sum.amountPaise ?: 0L)
              }
            }
          }
        }
      }

      purchasesSummary?.let { p ->
        item {
          SfCard {
            SfSectionHeader("Purchases Summary (${p.purchaseCount})")
            Spacer(Modifier.height(8.dp))
            SfMoneyRow("Total Purchases", p.totalPurchases, bold = true)
            SfMoneyRow("Input Tax Paid", p.taxPaid)
            SfMoneyRow("Paid", p.amountPaid)
            SfMoneyRow("Payable Due", p.amountDue, valueColor = if (p.amountDue > 0) Amber600 else Emerald600)
          }
        }
      }

      tax?.let { t ->
        item {
          SfCard {
            SfSectionHeader("GST Tax Summary")
            Spacer(Modifier.height(8.dp))
            SfMoneyRow("Output Tax", t.outputTaxPaise)
            SfMoneyRow("Input Tax Credit", t.inputTaxPaise)
            HorizontalDivider(modifier = Modifier.padding(vertical = 8.dp))
            SfMoneyRow("Net GST Payable", t.netPayablePaise, bold = true)
          }
        }
      }

      returns?.let { r ->
        item {
          SfCard {
            SfSectionHeader("Returns Summary")
            Spacer(Modifier.height(8.dp))
            SfMoneyRow("Sales Returns (${r.salesReturnCount})", r.salesReturnValuePaise)
            SfMoneyRow("Purchase Returns (${r.purchaseReturnCount})", r.purchaseReturnValuePaise)
          }
        }
      }

      invReport?.let { ir ->
        item {
          SfCard {
            SfSectionHeader("Inventory Valuation")
            Spacer(Modifier.height(8.dp))
            SfMoneyRow("Total Stock Value", ir.summary.totalValue, bold = true)
            Text(
              "Low stock: ${ir.summary.lowStock} • Out of stock: ${ir.summary.outOfStock} • Dead stock: ${ir.summary.deadStockCount}",
              style = MaterialTheme.typography.bodySmall,
              color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
          }
        }
      }

      custDues?.let { d ->
        item {
          SfCard {
            SfSectionHeader("Customer Dues (${Formatters.formatPaise(d.totalDue)})")
            Spacer(Modifier.height(8.dp))
            if (d.data.isEmpty()) Text("No pending customer dues", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            else d.data.take(8).forEach { row ->
              SfMoneyRow(row.name, row.balance)
            }
          }
        }
      }

      supDues?.let { d ->
        item {
          SfCard {
            SfSectionHeader("Supplier Dues (${Formatters.formatPaise(d.totalDue)})")
            Spacer(Modifier.height(8.dp))
            if (d.data.isEmpty()) Text("No pending supplier dues", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            else d.data.take(8).forEach { row ->
              SfMoneyRow(row.name, row.balance)
            }
          }
        }
      }
    }
  }
}
