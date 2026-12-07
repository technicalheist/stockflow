package com.technicalheist.stockflow.ui.screens.billing

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.technicalheist.stockflow.SessionState
import com.technicalheist.stockflow.StockFlowApp
import com.technicalheist.stockflow.core.constants.StockFlowConstants
import com.technicalheist.stockflow.core.model.Customer
import com.technicalheist.stockflow.core.model.CustomerCreateRequest
import com.technicalheist.stockflow.core.pdf.InvoicePdfGenerator
import com.technicalheist.stockflow.core.scanner.BarcodeScannerModal
import com.technicalheist.stockflow.core.utils.Formatters
import com.technicalheist.stockflow.ui.components.*
import kotlinx.coroutines.launch
import kotlin.math.max

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun BillingScreen(
  app: StockFlowApp,
  session: SessionState,
  controller: BillingStateController,
  onOpenInvoiceDetail: (String) -> Unit,
) {
  val ui by controller.state.collectAsState()
  val scope = rememberCoroutineScope()
  val context = LocalContext.current
  val haptics = LocalHapticFeedback.current

  var showScanner by remember { mutableStateOf(false) }
  var showCustomerSheet by remember { mutableStateOf(false) }
  var showQuickCustomerDialog by remember { mutableStateOf(false) }
  var editingLine by remember { mutableStateOf<BillingCartLine?>(null) }

  LaunchedEffect(Unit) {
    if (ui.products.isEmpty()) controller.loadInitial(app.api)
  }

  val docDiscountPaise = Formatters.rupeesInputToPaise(ui.discountInput) ?: 0L
  val estimatedTotalPaise = max(0L, ui.estimatedSubtotalPaise - docDiscountPaise + ui.estimatedTaxPaise)
  val paymentPaise = if (ui.paymentMethod == "credit") {
    0L
  } else if (ui.paymentAmountInput.isBlank()) {
    estimatedTotalPaise
  } else {
    Formatters.rupeesInputToPaise(ui.paymentAmountInput) ?: 0L
  }

  Scaffold(
    bottomBar = {
      if (ui.cart.isNotEmpty()) {
        Surface(
          tonalElevation = 8.dp,
          shadowElevation = 8.dp,
          color = MaterialTheme.colorScheme.surface,
        ) {
          Column(
            modifier = Modifier
              .fillMaxWidth()
              .navigationBarsPadding()
              .padding(horizontal = 16.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
          ) {
            Row(
              modifier = Modifier.fillMaxWidth(),
              horizontalArrangement = Arrangement.SpaceBetween,
              verticalAlignment = Alignment.CenterVertically,
            ) {
              Column {
                Text(
                  "${ui.cart.size} items • Est. incl. GST",
                  style = MaterialTheme.typography.labelSmall,
                  color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                Text(
                  Formatters.formatPaise(estimatedTotalPaise),
                  style = MaterialTheme.typography.titleLarge,
                  fontWeight = FontWeight.ExtraBold,
                )
              }
              Button(
                onClick = {
                  val locId = session.activeLocation?.id ?: return@Button
                  scope.launch {
                    controller.submitSale(app.api, locId, docDiscountPaise, paymentPaise)
                    if (controller.state.value.completedSale != null) {
                      haptics.performHapticFeedback(HapticFeedbackType.LongPress)
                    }
                  }
                },
                enabled = !ui.isSubmitting && session.activeLocation != null,
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.height(50.dp),
              ) {
                if (ui.isSubmitting) {
                  CircularProgressIndicator(modifier = Modifier.size(18.dp), strokeWidth = 2.dp, color = MaterialTheme.colorScheme.onPrimary)
                } else {
                  Icon(Icons.Rounded.CheckCircle, contentDescription = null, modifier = Modifier.size(18.dp))
                  Spacer(Modifier.width(8.dp))
                  Text("Complete Sale", fontWeight = FontWeight.Bold)
                }
              }
            }
          }
        }
      }
    },
  ) { innerPadding ->
    LazyColumn(
      modifier = Modifier
        .fillMaxSize()
        .padding(innerPadding),
      contentPadding = PaddingValues(16.dp),
      verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
      if (ui.error != null) {
        item {
          SfErrorBanner(message = ui.error!!, onRetry = { controller.clearError() })
        }
      }

      // Customer + Barcode Bar
      item {
        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.spacedBy(8.dp),
          verticalAlignment = Alignment.CenterVertically,
        ) {
          OutlinedButton(
            onClick = { showCustomerSheet = true },
            shape = RoundedCornerShape(12.dp),
            modifier = Modifier.weight(1f),
          ) {
            Icon(Icons.Rounded.Person, contentDescription = null, modifier = Modifier.size(18.dp))
            Spacer(Modifier.width(6.dp))
            Text(ui.selectedCustomer?.name ?: "Walk-in Customer", maxLines = 1)
          }
          FilledTonalButton(
            onClick = { showScanner = true },
            shape = RoundedCornerShape(12.dp),
          ) {
            Icon(Icons.Rounded.QrCodeScanner, contentDescription = "Scan barcode", modifier = Modifier.size(18.dp))
            Spacer(Modifier.width(6.dp))
            Text("Scan")
          }
        }
      }

      // Product Search
      item {
        OutlinedTextField(
          value = ui.searchQuery,
          onValueChange = { q ->
            scope.launch { controller.searchProducts(app.api, q) }
          },
          placeholder = { Text("Search product name, SKU, or press Enter for barcode...") },
          leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null) },
          trailingIcon = {
            if (ui.searchQuery.isNotEmpty()) {
              IconButton(onClick = { scope.launch { controller.searchProducts(app.api, "") } }) {
                Icon(Icons.Rounded.Close, contentDescription = "Clear")
              }
            }
          },
          keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
          keyboardActions = KeyboardActions(onSearch = {
            if (ui.searchQuery.isNotBlank()) {
              scope.launch {
                controller.lookupBarcodeAndAdd(app.api, ui.searchQuery.trim(), session.activeLocation?.id)
              }
            }
          }),
          singleLine = true,
          shape = RoundedCornerShape(14.dp),
          modifier = Modifier.fillMaxWidth(),
        )
      }

      // Quick Product Catalog Strip
      item {
        SfSectionHeader(title = "Tap to Add Product")
        Spacer(Modifier.height(6.dp))
        if (ui.isLoadingCatalog && ui.products.isEmpty()) {
          SfLoadingState("Loading products...")
        } else {
          LazyRow(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            items(ui.products.take(25), key = { it.id }) { prod ->
              SfCard(
                onClick = {
                  controller.addToCart(prod)
                  haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                },
                modifier = Modifier.width(172.dp),
              ) {
                Text(prod.name, fontWeight = FontWeight.SemiBold, maxLines = 1)
                Text(prod.sku, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Spacer(Modifier.height(6.dp))
                Row(
                  modifier = Modifier.fillMaxWidth(),
                  horizontalArrangement = Arrangement.SpaceBetween,
                  verticalAlignment = Alignment.CenterVertically,
                ) {
                  Text(Formatters.formatPaise(prod.sellingPrice), fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.primary)
                  SfStockBadge(prod.stockStatus)
                }
              }
            }
          }
        }
      }

      // Cart Section
      item {
        SfSectionHeader(
          title = "Cart (${ui.cart.size})",
          actionLabel = if (ui.cart.isNotEmpty()) "Clear" else null,
          onAction = if (ui.cart.isNotEmpty()) {
            { ui.cart.forEach { controller.updateQuantity(it.product.id, 0.0) } }
          } else null,
        )
      }

      if (ui.cart.isEmpty()) {
        item {
          SfEmptyState(
            icon = Icons.Rounded.ShoppingCart,
            title = "Cart is empty",
            subtitle = "Scan a barcode or tap any product above to start billing.",
          )
        }
      } else {
        items(ui.cart, key = { it.product.id }) { line ->
          SfCard {
            Row(
              modifier = Modifier.fillMaxWidth(),
              horizontalArrangement = Arrangement.SpaceBetween,
              verticalAlignment = Alignment.CenterVertically,
            ) {
              Column(modifier = Modifier.weight(1f)) {
                Text(line.product.name, fontWeight = FontWeight.SemiBold)
                Text(
                  "${Formatters.formatPaise(line.unitPricePaise)} • GST ${line.product.taxRate?.rate ?: 0.0}%",
                  style = MaterialTheme.typography.bodySmall,
                  color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
              }
              IconButton(onClick = { editingLine = line }) {
                Icon(Icons.Rounded.Edit, contentDescription = "Edit line price/discount")
              }
            }
            Spacer(Modifier.height(10.dp))
            Row(
              modifier = Modifier.fillMaxWidth(),
              horizontalArrangement = Arrangement.SpaceBetween,
              verticalAlignment = Alignment.CenterVertically,
            ) {
              SfQuantityStepper(
                quantity = line.quantity,
                onDecrement = { controller.updateQuantity(line.product.id, line.quantity - 1.0) },
                onIncrement = { controller.updateQuantity(line.product.id, line.quantity + 1.0) },
              )
              Text(
                Formatters.formatPaise(line.lineSubtotalEstimatePaise),
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold,
              )
            }
          }
        }

        // Discount, Notes & Payment Method
        item {
          SfCard {
            SfSectionHeader(title = "Payment & Summary")
            Spacer(Modifier.height(10.dp))

            OutlinedTextField(
              value = ui.discountInput,
              onValueChange = controller::setDiscountInput,
              label = { Text("Bill Discount (₹)") },
              keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
              singleLine = true,
              modifier = Modifier.fillMaxWidth(),
            )
            Spacer(Modifier.height(10.dp))

            Text("Payment Method", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Spacer(Modifier.height(6.dp))
            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
              items(StockFlowConstants.PAYMENT_METHODS) { method ->
                FilterChip(
                  selected = ui.paymentMethod == method,
                  onClick = { controller.setPaymentMethod(method) },
                  label = { Text(Formatters.formatMethodLabel(method)) },
                )
              }
            }

            if (ui.paymentMethod != "credit") {
              Spacer(Modifier.height(10.dp))
              Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                OutlinedTextField(
                  value = ui.paymentAmountInput,
                  onValueChange = controller::setPaymentAmountInput,
                  label = { Text("Paid Amount (₹, blank = full)") },
                  keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                  singleLine = true,
                  modifier = Modifier.weight(1f),
                )
                FilledTonalButton(
                  onClick = { controller.setPaymentAmountInput(Formatters.paiseToEditableRupees(estimatedTotalPaise)) },
                ) {
                  Text("Full")
                }
              }
              Spacer(Modifier.height(8.dp))
              OutlinedTextField(
                value = ui.paymentReference,
                onValueChange = controller::setPaymentReference,
                label = { Text("UPI / Card Reference (optional)") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
              )
            }

            Spacer(Modifier.height(10.dp))
            OutlinedTextField(
              value = ui.notes,
              onValueChange = controller::setNotes,
              label = { Text("Sale Notes (optional)") },
              singleLine = true,
              modifier = Modifier.fillMaxWidth(),
            )

            Spacer(Modifier.height(12.dp))
            HorizontalDivider()
            Spacer(Modifier.height(10.dp))
            SfMoneyRow("Subtotal (est.)", ui.estimatedSubtotalPaise)
            if (docDiscountPaise > 0) SfMoneyRow("Discount", -docDiscountPaise)
            SfMoneyRow("GST (est.)", ui.estimatedTaxPaise)
            Spacer(Modifier.height(4.dp))
            SfMoneyRow("Estimated Total (server finalizes)", estimatedTotalPaise, bold = true)
          }
        }
      }
    }
  }

  if (showScanner) {
    BarcodeScannerModal(
      onDismiss = { showScanner = false },
      onBarcodeDetected = { code ->
        showScanner = false
        scope.launch {
          controller.lookupBarcodeAndAdd(app.api, code, session.activeLocation?.id)
        }
      },
    )
  }

  if (showCustomerSheet) {
    CustomerPickerSheet(
      customers = ui.customers,
      onSelect = {
        controller.selectCustomer(it)
        showCustomerSheet = false
      },
      onCreateNew = {
        showCustomerSheet = false
        showQuickCustomerDialog = true
      },
      onDismiss = { showCustomerSheet = false },
    )
  }

  if (showQuickCustomerDialog) {
    QuickCreateCustomerDialog(
      onDismiss = { showQuickCustomerDialog = false },
      onCreate = { name, mobile ->
        scope.launch {
          runCatching {
            app.api.createCustomer(CustomerCreateRequest(name = name, mobile = mobile.ifBlank { null }))
          }.onSuccess { created ->
            controller.addCustomerLocally(created)
            showQuickCustomerDialog = false
          }
        }
      },
    )
  }

  editingLine?.let { line ->
    EditCartLineDialog(
      line = line,
      onDismiss = { editingLine = null },
      onSave = { pricePaise, discPaise ->
        controller.updateLinePricing(line.product.id, pricePaise, discPaise)
        editingLine = null
      },
    )
  }

  ui.completedSale?.let { sale ->
    AlertDialog(
      onDismissRequest = { controller.dismissReceipt() },
      icon = { Icon(Icons.Rounded.CheckCircle, contentDescription = null, tint = MaterialTheme.colorScheme.secondary) },
      title = { Text("Sale Completed") },
      text = {
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
          Text("Invoice: ${sale.invoice?.number ?: sale.id}", fontWeight = FontWeight.Bold)
          SfMoneyRow("Total", sale.totalPaise, bold = true)
          SfMoneyRow("Paid", sale.amountPaidPaise)
          if (sale.amountDuePaise > 0) SfMoneyRow("Balance Due", sale.amountDuePaise)
        }
      },
      confirmButton = {
        Button(onClick = {
          controller.dismissReceipt()
          onOpenInvoiceDetail(sale.id)
        }) {
          Text("View Invoice")
        }
      },
      dismissButton = {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
          TextButton(onClick = {
            InvoicePdfGenerator.generateAndShare(context, sale, session.business)
          }) {
            Text("Share PDF")
          }
          TextButton(onClick = { controller.dismissReceipt() }) {
            Text("New Sale")
          }
        }
      },
    )
  }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun CustomerPickerSheet(
  customers: List<Customer>,
  onSelect: (Customer?) -> Unit,
  onCreateNew: () -> Unit,
  onDismiss: () -> Unit,
) {
  var q by remember { mutableStateOf("") }
  val filtered = remember(customers, q) {
    if (q.isBlank()) customers else customers.filter {
      it.name.contains(q, ignoreCase = true) || (it.mobile?.contains(q) == true)
    }
  }
  ModalBottomSheet(onDismissRequest = onDismiss) {
    Column(
      modifier = Modifier
        .fillMaxWidth()
        .padding(horizontal = 16.dp)
        .padding(bottom = 24.dp),
      verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
      Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
        Text("Select Customer", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
        TextButton(onClick = onCreateNew) { Text("+ New Customer") }
      }
      SfSearchBar(query = q, onQueryChange = { q = it }, placeholder = "Search customer or mobile...")
      TextButton(onClick = { onSelect(null) }) {
        Text("Walk-in Customer (No profile)")
      }
      LazyColumn(modifier = Modifier.heightIn(max = 320.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        items(filtered, key = { it.id }) { c ->
          SfCard(onClick = { onSelect(c) }) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
              Column {
                Text(c.name, fontWeight = FontWeight.SemiBold)
                Text(c.mobile ?: c.type, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
              }
              Text(Formatters.formatPaise(c.balance), fontWeight = FontWeight.Medium)
            }
          }
        }
      }
    }
  }
}

@Composable
private fun QuickCreateCustomerDialog(onDismiss: () -> Unit, onCreate: (String, String) -> Unit) {
  var name by remember { mutableStateOf("") }
  var mobile by remember { mutableStateOf("") }
  AlertDialog(
    onDismissRequest = onDismiss,
    title = { Text("Quick Add Customer") },
    text = {
      Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        OutlinedTextField(value = name, onValueChange = { name = it }, label = { Text("Name *") }, singleLine = true)
        OutlinedTextField(
          value = mobile,
          onValueChange = { mobile = it },
          label = { Text("Mobile") },
          keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
          singleLine = true,
        )
      }
    },
    confirmButton = {
      Button(onClick = { onCreate(name.trim(), mobile.trim()) }, enabled = name.isNotBlank()) { Text("Add") }
    },
    dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
  )
}

@Composable
private fun EditCartLineDialog(
  line: BillingCartLine,
  onDismiss: () -> Unit,
  onSave: (Long, Long) -> Unit,
) {
  var priceStr by remember { mutableStateOf(Formatters.paiseToEditableRupees(line.unitPricePaise)) }
  var discStr by remember { mutableStateOf(Formatters.paiseToEditableRupees(line.discountPaise)) }
  AlertDialog(
    onDismissRequest = onDismiss,
    title = { Text(line.product.name) },
    text = {
      Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        OutlinedTextField(
          value = priceStr,
          onValueChange = { priceStr = it },
          label = { Text("Unit Price (₹)") },
          keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
          singleLine = true,
        )
        OutlinedTextField(
          value = discStr,
          onValueChange = { discStr = it },
          label = { Text("Line Discount (₹)") },
          keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
          singleLine = true,
        )
      }
    },
    confirmButton = {
      Button(onClick = {
        val p = Formatters.rupeesInputToPaise(priceStr) ?: line.unitPricePaise
        val d = Formatters.rupeesInputToPaise(discStr) ?: 0L
        onSave(p, d)
      }) { Text("Apply") }
    },
    dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
  )
}
