package com.technicalheist.stockflow.ui.screens.contacts

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Add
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
import com.technicalheist.stockflow.ui.theme.*
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CustomersScreen(
  app: StockFlowApp,
  session: SessionState,
  onBack: () -> Unit,
  onOpenCustomer: (String) -> Unit,
) {
  val scope = rememberCoroutineScope()
  var customers by remember { mutableStateOf<List<Customer>>(emptyList()) }
  var search by remember { mutableStateOf("") }
  var loading by remember { mutableStateOf(true) }
  var refreshing by remember { mutableStateOf(false) }
  var error by remember { mutableStateOf<String?>(null) }
  var showCreate by remember { mutableStateOf(false) }

  suspend fun load(isRefresh: Boolean = false) {
    if (isRefresh) refreshing = true else loading = true
    error = null
    try {
      customers = app.api.getCustomers(search = search, pageSize = 60).data
    } catch (e: Throwable) {
      error = e.message ?: "Failed to load customers"
    } finally {
      loading = false
      refreshing = false
    }
  }

  LaunchedEffect(search) { load() }

  Scaffold(
    topBar = {
      TopAppBar(
        title = { Text("Customers", fontWeight = FontWeight.Bold) },
        navigationIcon = { IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back") } },
      )
    },
    floatingActionButton = {
      if (session.hasPermission("customers:create")) {
        FloatingActionButton(onClick = { showCreate = true }) { Icon(Icons.Rounded.Add, contentDescription = "Add Customer") }
      }
    },
  ) { padding ->
    PullToRefreshBox(
      isRefreshing = refreshing,
      onRefresh = { scope.launch { load(isRefresh = true) } },
      modifier = Modifier.fillMaxSize().padding(padding),
    ) {
      LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        item { SfSearchBar(query = search, onQueryChange = { search = it }, placeholder = "Search customer name, mobile, email...") }
        if (error != null) item { SfErrorBanner(error!!, onRetry = { scope.launch { load() } }) }
        if (loading && customers.isEmpty()) item { SfLoadingState("Loading customers...") }
        else if (customers.isEmpty()) item { SfEmptyState(title = "No customers", subtitle = "Add customers to track credit limits and dues.") }
        else items(customers, key = { it.id }) { c ->
          SfCard(onClick = { onOpenCustomer(c.id) }) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
              Column(Modifier.weight(1f)) {
                Text(c.name, fontWeight = FontWeight.Bold)
                Text("${c.mobile ?: "No mobile"} • ${Formatters.formatStatusLabel(c.type)}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
              }
              Column(horizontalAlignment = Alignment.End) {
                Text(
                  Formatters.formatPaise(c.balance),
                  fontWeight = FontWeight.Bold,
                  color = if (c.balance > 0) Amber600 else Emerald600,
                )
                Text(if (c.balance > 0) "Due" else "Settled", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
              }
            }
          }
        }
      }
    }
  }

  if (showCreate) {
    CustomerEditorDialog(
      onDismiss = { showCreate = false },
      onSave = { req ->
        scope.launch {
          runCatching { app.api.createCustomer(req) }
            .onSuccess { showCreate = false; load() }
            .onFailure { error = it.message }
        }
      },
    )
  }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CustomerDetailScreen(
  app: StockFlowApp,
  customerId: String,
  onBack: () -> Unit,
  onOpenInvoice: (String) -> Unit,
) {
  var profile by remember { mutableStateOf<CustomerProfile?>(null) }
  var loading by remember { mutableStateOf(true) }
  var error by remember { mutableStateOf<String?>(null) }

  LaunchedEffect(customerId) {
    runCatching { app.api.getCustomerProfile(customerId) }
      .onSuccess { profile = it }
      .onFailure { error = it.message }
    loading = false
  }

  Scaffold(
    topBar = {
      TopAppBar(
        title = { Text(profile?.name ?: "Customer Profile", fontWeight = FontWeight.Bold) },
        navigationIcon = { IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back") } },
      )
    },
  ) { padding ->
    if (loading && profile == null) {
      SfLoadingState("Loading profile...", Modifier.padding(padding))
      return@Scaffold
    }
    LazyColumn(
      modifier = Modifier.fillMaxSize().padding(padding),
      contentPadding = PaddingValues(16.dp),
      verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
      if (error != null) item { SfErrorBanner(error!!) }
      val c = profile ?: return@LazyColumn

      item {
        SfCard {
          Text(c.name, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
          Text("${c.mobile ?: ""} ${c.email ?: ""}".trim(), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
          c.gstin?.takeIf { it.isNotBlank() }?.let { Text("GSTIN: $it", style = MaterialTheme.typography.bodySmall) }
          Spacer(Modifier.height(10.dp))
          SfMoneyRow("Total Purchases (${c.totalInvoices})", c.totalPurchases)
          SfMoneyRow("Amount Paid", c.amountPaid)
          SfMoneyRow("Outstanding Balance", c.balance, bold = true, valueColor = if (c.balance > 0) Amber600 else Emerald600)
        }
      }

      if (c.sales.isNotEmpty()) {
        item { SfSectionHeader("Recent Sales") }
        items(c.sales.take(10), key = { it.id }) { s ->
          SfCard(onClick = { onOpenInvoice(s.id) }) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
              Column {
                Text(s.invoice?.number ?: s.id, fontWeight = FontWeight.SemiBold)
                Text(Formatters.formatDateTime(s.createdAt), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
              }
              Text(Formatters.formatPaise(s.totalPaise), fontWeight = FontWeight.Bold)
            }
          }
        }
      }

      if (c.ledger.isNotEmpty()) {
        item { SfSectionHeader("Account Ledger") }
        items(c.ledger.take(15), key = { it.id }) { entry ->
          SfCard {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
              Column {
                Text(Formatters.formatStatusLabel(entry.type), fontWeight = FontWeight.SemiBold)
                Text(Formatters.formatDateTime(entry.createdAt), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
              }
              Column(horizontalAlignment = Alignment.End) {
                Text(Formatters.formatPaise(entry.amountPaise), fontWeight = FontWeight.Bold)
                Text("Bal: ${Formatters.formatPaise(entry.balanceAfter)}", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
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
fun SuppliersScreen(
  app: StockFlowApp,
  session: SessionState,
  onBack: () -> Unit,
  onOpenSupplier: (String) -> Unit,
) {
  val scope = rememberCoroutineScope()
  var suppliers by remember { mutableStateOf<List<Supplier>>(emptyList()) }
  var search by remember { mutableStateOf("") }
  var loading by remember { mutableStateOf(true) }
  var refreshing by remember { mutableStateOf(false) }
  var error by remember { mutableStateOf<String?>(null) }
  var showCreate by remember { mutableStateOf(false) }

  suspend fun load(isRefresh: Boolean = false) {
    if (isRefresh) refreshing = true else loading = true
    error = null
    try {
      suppliers = app.api.getSuppliers(search = search, pageSize = 60).data
    } catch (e: Throwable) {
      error = e.message ?: "Failed to load suppliers"
    } finally {
      loading = false
      refreshing = false
    }
  }

  LaunchedEffect(search) { load() }

  Scaffold(
    topBar = {
      TopAppBar(
        title = { Text("Suppliers", fontWeight = FontWeight.Bold) },
        navigationIcon = { IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back") } },
      )
    },
    floatingActionButton = {
      if (session.hasPermission("suppliers:create")) {
        FloatingActionButton(onClick = { showCreate = true }) { Icon(Icons.Rounded.Add, contentDescription = "Add Supplier") }
      }
    },
  ) { padding ->
    PullToRefreshBox(
      isRefreshing = refreshing,
      onRefresh = { scope.launch { load(isRefresh = true) } },
      modifier = Modifier.fillMaxSize().padding(padding),
    ) {
      LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        item { SfSearchBar(query = search, onQueryChange = { search = it }, placeholder = "Search supplier name, mobile...") }
        if (error != null) item { SfErrorBanner(error!!, onRetry = { scope.launch { load() } }) }
        if (loading && suppliers.isEmpty()) item { SfLoadingState("Loading suppliers...") }
        else if (suppliers.isEmpty()) item { SfEmptyState(title = "No suppliers", subtitle = "Add vendors to track purchases and payables.") }
        else items(suppliers, key = { it.id }) { s ->
          SfCard(onClick = { onOpenSupplier(s.id) }) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
              Column(Modifier.weight(1f)) {
                Text(s.name, fontWeight = FontWeight.Bold)
                Text("${s.contactPerson ?: ""} ${s.mobile ?: ""}".trim().ifBlank { "Supplier" }, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
              }
              Text(Formatters.formatPaise(s.balance), fontWeight = FontWeight.Bold, color = if (s.balance > 0) Amber600 else Emerald600)
            }
          }
        }
      }
    }
  }

  if (showCreate) {
    SupplierEditorDialog(
      onDismiss = { showCreate = false },
      onSave = { req ->
        scope.launch {
          runCatching { app.api.createSupplier(req) }
            .onSuccess { showCreate = false; load() }
            .onFailure { error = it.message }
        }
      },
    )
  }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SupplierDetailScreen(
  app: StockFlowApp,
  supplierId: String,
  onBack: () -> Unit,
  onOpenPurchase: (String) -> Unit,
) {
  var profile by remember { mutableStateOf<SupplierProfile?>(null) }
  var loading by remember { mutableStateOf(true) }
  var error by remember { mutableStateOf<String?>(null) }

  LaunchedEffect(supplierId) {
    runCatching { app.api.getSupplierProfile(supplierId) }
      .onSuccess { profile = it }
      .onFailure { error = it.message }
    loading = false
  }

  Scaffold(
    topBar = {
      TopAppBar(
        title = { Text(profile?.name ?: "Supplier Profile", fontWeight = FontWeight.Bold) },
        navigationIcon = { IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back") } },
      )
    },
  ) { padding ->
    if (loading && profile == null) {
      SfLoadingState("Loading supplier...", Modifier.padding(padding))
      return@Scaffold
    }
    LazyColumn(
      modifier = Modifier.fillMaxSize().padding(padding),
      contentPadding = PaddingValues(16.dp),
      verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
      if (error != null) item { SfErrorBanner(error!!) }
      val s = profile ?: return@LazyColumn

      item {
        SfCard {
          Text(s.name, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
          s.contactPerson?.takeIf { it.isNotBlank() }?.let { Text("Contact: $it", style = MaterialTheme.typography.bodySmall) }
          Spacer(Modifier.height(10.dp))
          SfMoneyRow("Total Purchases (${s.purchaseInvoices})", s.totalPurchases)
          SfMoneyRow("Amount Paid", s.amountPaid)
          SfMoneyRow("Payable Balance", s.amountPayable, bold = true, valueColor = if (s.amountPayable > 0) Amber600 else Emerald600)
        }
      }

      if (s.purchases.isNotEmpty()) {
        item { SfSectionHeader("Recent Purchases") }
        items(s.purchases.take(10), key = { it.id }) { p ->
          SfCard(onClick = { onOpenPurchase(p.id) }) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
              Text(Formatters.formatDateTime(p.createdAt), style = MaterialTheme.typography.bodySmall)
              Text(Formatters.formatPaise(p.totalPaise), fontWeight = FontWeight.Bold)
            }
          }
        }
      }
    }
  }
}

@Composable
private fun CustomerEditorDialog(onDismiss: () -> Unit, onSave: (CustomerCreateRequest) -> Unit) {
  var name by remember { mutableStateOf("") }
  var mobile by remember { mutableStateOf("") }
  var email by remember { mutableStateOf("") }
  var gstin by remember { mutableStateOf("") }
  var type by remember { mutableStateOf("retail") }
  var creditStr by remember { mutableStateOf("0") }

  AlertDialog(
    onDismissRequest = onDismiss,
    title = { Text("New Customer") },
    text = {
      Column(modifier = Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        OutlinedTextField(value = name, onValueChange = { name = it }, label = { Text("Name *") }, singleLine = true)
        OutlinedTextField(value = mobile, onValueChange = { mobile = it }, label = { Text("Mobile") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone), singleLine = true)
        OutlinedTextField(value = email, onValueChange = { email = it }, label = { Text("Email") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email), singleLine = true)
        OutlinedTextField(value = gstin, onValueChange = { gstin = it }, label = { Text("GSTIN") }, singleLine = true)
        LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
          items(StockFlowConstants.CUSTOMER_TYPES) { t ->
            FilterChip(selected = type == t, onClick = { type = t }, label = { Text(Formatters.formatStatusLabel(t)) })
          }
        }
        OutlinedTextField(value = creditStr, onValueChange = { creditStr = it }, label = { Text("Credit Limit (₹)") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal), singleLine = true)
      }
    },
    confirmButton = {
      Button(
        onClick = {
          onSave(
            CustomerCreateRequest(
              name = name.trim(),
              mobile = mobile.trim().ifBlank { null },
              email = email.trim().ifBlank { null },
              gstin = gstin.trim().ifBlank { null },
              type = type,
              creditLimit = Formatters.rupeesInputToPaise(creditStr) ?: 0L,
            ),
          )
        },
        enabled = name.isNotBlank(),
      ) { Text("Create") }
    },
    dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
  )
}

@Composable
private fun SupplierEditorDialog(onDismiss: () -> Unit, onSave: (SupplierCreateRequest) -> Unit) {
  var name by remember { mutableStateOf("") }
  var contact by remember { mutableStateOf("") }
  var mobile by remember { mutableStateOf("") }
  var gstin by remember { mutableStateOf("") }

  AlertDialog(
    onDismissRequest = onDismiss,
    title = { Text("New Supplier") },
    text = {
      Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        OutlinedTextField(value = name, onValueChange = { name = it }, label = { Text("Supplier Name *") }, singleLine = true)
        OutlinedTextField(value = contact, onValueChange = { contact = it }, label = { Text("Contact Person") }, singleLine = true)
        OutlinedTextField(value = mobile, onValueChange = { mobile = it }, label = { Text("Mobile") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone), singleLine = true)
        OutlinedTextField(value = gstin, onValueChange = { gstin = it }, label = { Text("GSTIN") }, singleLine = true)
      }
    },
    confirmButton = {
      Button(
        onClick = {
          onSave(SupplierCreateRequest(name.trim(), contact.trim().ifBlank { null }, mobile.trim().ifBlank { null }, gstin = gstin.trim().ifBlank { null }))
        },
        enabled = name.isNotBlank(),
      ) { Text("Create") }
    },
    dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
  )
}
