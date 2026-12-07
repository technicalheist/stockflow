package com.technicalheist.stockflow.ui.screens.products

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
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
import com.technicalheist.stockflow.core.scanner.BarcodeScannerModal
import com.technicalheist.stockflow.core.utils.Formatters
import com.technicalheist.stockflow.ui.components.*
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ProductsScreen(
  app: StockFlowApp,
  session: SessionState,
  onBack: () -> Unit,
) {
  val scope = rememberCoroutineScope()
  var products by remember { mutableStateOf<List<Product>>(emptyList()) }
  var categories by remember { mutableStateOf<List<Category>>(emptyList()) }
  var brands by remember { mutableStateOf<List<Brand>>(emptyList()) }
  var units by remember { mutableStateOf<List<UnitItem>>(emptyList()) }
  var taxRates by remember { mutableStateOf<List<TaxRate>>(emptyList()) }
  var search by remember { mutableStateOf("") }
  var status by remember { mutableStateOf("all") }
  var loading by remember { mutableStateOf(true) }
  var refreshing by remember { mutableStateOf(false) }
  var error by remember { mutableStateOf<String?>(null) }
  var editingProduct by remember { mutableStateOf<Product?>(null) }
  var showCreateDialog by remember { mutableStateOf(false) }
  var showScanner by remember { mutableStateOf(false) }

  suspend fun load(isRefresh: Boolean = false) {
    if (isRefresh) refreshing = true else loading = true
    error = null
    try {
      products = app.api.getProducts(search = search, status = status, pageSize = 60).data
      if (units.isEmpty()) {
        categories = runCatching { app.api.getCategories() }.getOrDefault(emptyList())
        brands = runCatching { app.api.getBrands() }.getOrDefault(emptyList())
        units = runCatching { app.api.getUnits() }.getOrDefault(emptyList())
        taxRates = runCatching { app.api.getTaxRates() }.getOrDefault(emptyList())
      }
    } catch (e: Throwable) {
      error = e.message ?: "Failed to load products"
    } finally {
      loading = false
      refreshing = false
    }
  }

  LaunchedEffect(search, status) { load() }

  Scaffold(
    topBar = {
      TopAppBar(
        title = { Text("Products", fontWeight = FontWeight.Bold) },
        navigationIcon = {
          IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back") }
        },
        actions = {
          IconButton(onClick = { showScanner = true }) {
            Icon(Icons.Rounded.QrCodeScanner, contentDescription = "Scan barcode")
          }
        },
      )
    },
    floatingActionButton = {
      if (session.hasPermission("products:create")) {
        FloatingActionButton(onClick = { showCreateDialog = true }) {
          Icon(Icons.Rounded.Add, contentDescription = "Add Product")
        }
      }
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
          SfSearchBar(query = search, onQueryChange = { search = it }, placeholder = "Search name, SKU, barcode...")
          Spacer(Modifier.height(8.dp))
          Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf("all" to "All", "active" to "Active", "inactive" to "Inactive").forEach { (k, label) ->
              FilterChip(selected = status == k, onClick = { status = k }, label = { Text(label) })
            }
          }
        }

        if (error != null) {
          item { SfErrorBanner(error!!, onRetry = { scope.launch { load() } }) }
        }

        if (loading && products.isEmpty()) {
          item { SfLoadingState("Loading products...") }
        } else if (products.isEmpty()) {
          item { SfEmptyState(title = "No products found", subtitle = "Add your first product to begin billing.") }
        } else {
          items(products, key = { it.id }) { p ->
            SfCard(onClick = { if (session.hasPermission("products:update")) editingProduct = p }) {
              Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Column(modifier = Modifier.weight(1f)) {
                  Text(p.name, fontWeight = FontWeight.Bold)
                  Text("SKU: ${p.sku}${p.barcode?.let { " • $it" } ?: ""}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                SfStockBadge(p.stockStatus)
              }
              Spacer(Modifier.height(8.dp))
              Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text(
                  "Sell: ${Formatters.formatPaise(p.sellingPrice)}  •  Buy: ${Formatters.formatPaise(p.purchasePrice)}",
                  style = MaterialTheme.typography.bodySmall,
                  fontWeight = FontWeight.SemiBold,
                )
                Text(
                  "Stock: ${Formatters.formatMicroQty(p.currentStock, p.unit?.shortName)}",
                  style = MaterialTheme.typography.labelMedium,
                )
              }
              if (session.hasPermission("products:update")) {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
                  TextButton(onClick = {
                    scope.launch {
                      runCatching { app.api.toggleProductActive(p.id, !p.active) }.onSuccess { load() }
                    }
                  }) {
                    Text(if (p.active) "Deactivate" else "Activate")
                  }
                }
              }
            }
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
        search = code
      },
    )
  }

  if (showCreateDialog || editingProduct != null) {
    ProductEditorDialog(
      existing = editingProduct,
      categories = categories,
      brands = brands,
      units = units,
      taxRates = taxRates,
      onDismiss = {
        showCreateDialog = false
        editingProduct = null
      },
      onSave = { createReq, updateReq ->
        scope.launch {
          val res = if (editingProduct == null && createReq != null) {
            runCatching { app.api.createProduct(createReq) }
          } else if (editingProduct != null && updateReq != null) {
            runCatching { app.api.updateProduct(editingProduct!!.id, updateReq) }
          } else {
            return@launch
          }
          res.onSuccess {
            showCreateDialog = false
            editingProduct = null
            load()
          }.onFailure { error = it.message }
        }
      },
    )
  }
}

@Composable
private fun ProductEditorDialog(
  existing: Product?,
  categories: List<Category>,
  brands: List<Brand>,
  units: List<UnitItem>,
  taxRates: List<TaxRate>,
  onDismiss: () -> Unit,
  onSave: (ProductCreateRequest?, ProductUpdateRequest?) -> Unit,
) {
  var name by remember { mutableStateOf(existing?.name ?: "") }
  var sku by remember { mutableStateOf(existing?.sku ?: "") }
  var barcode by remember { mutableStateOf(existing?.barcode ?: "") }
  var hsnCode by remember { mutableStateOf(existing?.hsnCode ?: "") }
  var sellStr by remember { mutableStateOf(existing?.let { Formatters.paiseToEditableRupees(it.sellingPrice) } ?: "") }
  var buyStr by remember { mutableStateOf(existing?.let { Formatters.paiseToEditableRupees(it.purchasePrice) } ?: "") }
  var mrpStr by remember { mutableStateOf(existing?.let { Formatters.paiseToEditableRupees(it.mrp) } ?: "0") }
  var minStockStr by remember { mutableStateOf(existing?.let { Formatters.microQtyToDecimal(it.minimumStock).toString() } ?: "5") }
  var openStockStr by remember { mutableStateOf("0") }
  var unitId by remember { mutableStateOf(existing?.unitId ?: units.firstOrNull()?.id.orEmpty()) }
  var categoryId by remember { mutableStateOf(existing?.categoryId) }
  var brandId by remember { mutableStateOf(existing?.brandId) }
  var taxRateId by remember { mutableStateOf(existing?.taxRateId ?: taxRates.firstOrNull { it.isDefault }?.id) }

  AlertDialog(
    onDismissRequest = onDismiss,
    title = { Text(if (existing == null) "New Product" else "Edit Product") },
    text = {
      Column(
        modifier = Modifier.verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(8.dp),
      ) {
        OutlinedTextField(value = name, onValueChange = { name = it }, label = { Text("Name *") }, singleLine = true)
        OutlinedTextField(value = sku, onValueChange = { sku = it }, label = { Text("SKU *") }, singleLine = true)
        OutlinedTextField(value = barcode, onValueChange = { barcode = it }, label = { Text("Barcode") }, singleLine = true)
        OutlinedTextField(value = hsnCode, onValueChange = { hsnCode = it }, label = { Text("HSN / SAC") }, singleLine = true)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
          OutlinedTextField(
            value = buyStr,
            onValueChange = { buyStr = it },
            label = { Text("Buy ₹ *") },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
            singleLine = true,
            modifier = Modifier.weight(1f),
          )
          OutlinedTextField(
            value = sellStr,
            onValueChange = { sellStr = it },
            label = { Text("Sell ₹ *") },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
            singleLine = true,
            modifier = Modifier.weight(1f),
          )
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
          OutlinedTextField(
            value = mrpStr,
            onValueChange = { mrpStr = it },
            label = { Text("MRP ₹") },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
            singleLine = true,
            modifier = Modifier.weight(1f),
          )
          OutlinedTextField(
            value = minStockStr,
            onValueChange = { minStockStr = it },
            label = { Text("Min Stock") },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
            singleLine = true,
            modifier = Modifier.weight(1f),
          )
        }
        if (existing == null) {
          OutlinedTextField(
            value = openStockStr,
            onValueChange = { openStockStr = it },
            label = { Text("Opening Stock") },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
            singleLine = true,
          )
        }
        if (units.isNotEmpty()) {
          Text("Unit", style = MaterialTheme.typography.labelSmall)
          LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            items(units, key = { it.id }) { u ->
              FilterChip(selected = unitId == u.id, onClick = { unitId = u.id }, label = { Text(u.shortName) })
            }
          }
        }
        if (taxRates.isNotEmpty()) {
          Text("GST Rate", style = MaterialTheme.typography.labelSmall)
          LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            items(taxRates, key = { it.id }) { t ->
              FilterChip(selected = taxRateId == t.id, onClick = { taxRateId = t.id }, label = { Text("${t.rate}%") })
            }
          }
        }
        if (categories.isNotEmpty()) {
          Text("Category", style = MaterialTheme.typography.labelSmall)
          LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            items(categories, key = { it.id }) { c ->
              FilterChip(selected = categoryId == c.id, onClick = { categoryId = if (categoryId == c.id) null else c.id }, label = { Text(c.name) })
            }
          }
        }
        if (brands.isNotEmpty()) {
          Text("Brand", style = MaterialTheme.typography.labelSmall)
          LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            items(brands, key = { it.id }) { b ->
              FilterChip(selected = brandId == b.id, onClick = { brandId = if (brandId == b.id) null else b.id }, label = { Text(b.name) })
            }
          }
        }
      }
    },
    confirmButton = {
      val buyPaise = Formatters.rupeesInputToPaise(buyStr)
      val sellPaise = Formatters.rupeesInputToPaise(sellStr)
      val mrpPaise = Formatters.rupeesInputToPaise(mrpStr) ?: 0L
      val minStock = minStockStr.toDoubleOrNull() ?: 0.0
      val openStock = openStockStr.toDoubleOrNull() ?: 0.0
      Button(
        onClick = {
          if (existing == null) {
            onSave(
              ProductCreateRequest(
                name = name.trim(),
                sku = sku.trim(),
                barcode = barcode.trim().ifBlank { null },
                categoryId = categoryId,
                brandId = brandId,
                unitId = unitId,
                purchasePrice = buyPaise ?: 0L,
                sellingPrice = sellPaise ?: 0L,
                mrp = mrpPaise,
                taxRateId = taxRateId,
                hsnCode = hsnCode.trim().ifBlank { null },
                minimumStock = minStock,
                openingStock = openStock,
              ),
              null,
            )
          } else {
            onSave(
              null,
              ProductUpdateRequest(
                name = name.trim(),
                sku = sku.trim(),
                barcode = barcode.trim().ifBlank { null },
                categoryId = categoryId,
                brandId = brandId,
                unitId = unitId.ifBlank { null },
                purchasePrice = buyPaise,
                sellingPrice = sellPaise,
                mrp = mrpPaise,
                taxRateId = taxRateId,
                hsnCode = hsnCode.trim().ifBlank { null },
                minimumStock = minStock,
              ),
            )
          }
        },
        enabled = name.isNotBlank() && sku.isNotBlank() && buyPaise != null && sellPaise != null && (existing != null || unitId.isNotBlank()),
      ) { Text("Save") }
    },
    dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
  )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MasterDataScreen(
  app: StockFlowApp,
  onBack: () -> Unit,
) {
  val scope = rememberCoroutineScope()
  var tab by remember { mutableIntStateOf(0) }
  var categories by remember { mutableStateOf<List<Category>>(emptyList()) }
  var brands by remember { mutableStateOf<List<Brand>>(emptyList()) }
  var units by remember { mutableStateOf<List<UnitItem>>(emptyList()) }
  var taxRates by remember { mutableStateOf<List<TaxRate>>(emptyList()) }
  var error by remember { mutableStateOf<String?>(null) }
  var showAdd by remember { mutableStateOf(false) }

  suspend fun load() {
    error = null
    runCatching {
      categories = app.api.getCategories()
      brands = app.api.getBrands()
      units = app.api.getUnits()
      taxRates = app.api.getTaxRates()
    }.onFailure { error = it.message }
  }

  LaunchedEffect(Unit) { load() }

  Scaffold(
    topBar = {
      TopAppBar(
        title = { Text("Master Data", fontWeight = FontWeight.Bold) },
        navigationIcon = { IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back") } },
      )
    },
    floatingActionButton = {
      FloatingActionButton(onClick = { showAdd = true }) {
        Icon(Icons.Rounded.Add, contentDescription = "Add")
      }
    },
  ) { padding ->
    Column(modifier = Modifier.fillMaxSize().padding(padding)) {
      PrimaryTabRow(selectedTabIndex = tab) {
        Tab(selected = tab == 0, onClick = { tab = 0 }, text = { Text("Categories") })
        Tab(selected = tab == 1, onClick = { tab = 1 }, text = { Text("Brands") })
        Tab(selected = tab == 2, onClick = { tab = 2 }, text = { Text("Units") })
        Tab(selected = tab == 3, onClick = { tab = 3 }, text = { Text("GST") })
      }
      LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        if (error != null) item { SfErrorBanner(error!!) }
        when (tab) {
          0 -> items(categories, key = { it.id }) { c ->
            SfCard {
              Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text(c.name, fontWeight = FontWeight.SemiBold)
                IconButton(onClick = { scope.launch { runCatching { app.api.deleteCategory(c.id) }.onSuccess { load() }.onFailure { error = it.message } } }) {
                  Icon(Icons.Rounded.DeleteOutline, contentDescription = "Delete")
                }
              }
            }
          }
          1 -> items(brands, key = { it.id }) { b ->
            SfCard {
              Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text(b.name, fontWeight = FontWeight.SemiBold)
                IconButton(onClick = { scope.launch { runCatching { app.api.deleteBrand(b.id) }.onSuccess { load() }.onFailure { error = it.message } } }) {
                  Icon(Icons.Rounded.DeleteOutline, contentDescription = "Delete")
                }
              }
            }
          }
          2 -> items(units, key = { it.id }) { u ->
            SfCard {
              Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text("${u.name} (${u.shortName})", fontWeight = FontWeight.SemiBold)
                IconButton(onClick = { scope.launch { runCatching { app.api.deleteUnit(u.id) }.onSuccess { load() }.onFailure { error = it.message } } }) {
                  Icon(Icons.Rounded.DeleteOutline, contentDescription = "Delete")
                }
              }
            }
          }
          3 -> items(taxRates, key = { it.id }) { t ->
            SfCard {
              Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Column {
                  Text(t.name, fontWeight = FontWeight.SemiBold)
                  Text("${t.rate}% • ${t.type.uppercase()}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                IconButton(onClick = { scope.launch { runCatching { app.api.deleteTaxRate(t.id) }.onSuccess { load() }.onFailure { error = it.message } } }) {
                  Icon(Icons.Rounded.DeleteOutline, contentDescription = "Delete")
                }
              }
            }
          }
        }
      }
    }
  }

  if (showAdd) {
    AddMasterDataDialog(
      tab = tab,
      onDismiss = { showAdd = false },
      onCreate = { a, b, c ->
        scope.launch {
          val res = when (tab) {
            0 -> runCatching { app.api.createCategory(a) }
            1 -> runCatching { app.api.createBrand(a) }
            2 -> runCatching { app.api.createUnit(a, b) }
            else -> runCatching { app.api.createTaxRate(a, b.toDoubleOrNull() ?: 0.0, c, false) }
          }
          res.onSuccess {
            showAdd = false
            load()
          }.onFailure { error = it.message }
        }
      },
    )
  }
}

@Composable
private fun AddMasterDataDialog(
  tab: Int,
  onDismiss: () -> Unit,
  onCreate: (String, String, String) -> Unit,
) {
  var field1 by remember { mutableStateOf("") }
  var field2 by remember { mutableStateOf("") }
  var gstType by remember { mutableStateOf("cgst_sgst") }

  AlertDialog(
    onDismissRequest = onDismiss,
    title = {
      Text(when (tab) { 0 -> "Add Category"; 1 -> "Add Brand"; 2 -> "Add Unit"; else -> "Add GST Rate" })
    },
    text = {
      Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        OutlinedTextField(value = field1, onValueChange = { field1 = it }, label = { Text("Name *") }, singleLine = true)
        if (tab == 2) {
          OutlinedTextField(value = field2, onValueChange = { field2 = it }, label = { Text("Short Name (e.g. pcs) *") }, singleLine = true)
        }
        if (tab == 3) {
          OutlinedTextField(
            value = field2,
            onValueChange = { field2 = it },
            label = { Text("Rate % (e.g. 18) *") },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
            singleLine = true,
          )
          Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            StockFlowConstants.GST_TYPES.forEach { t ->
              FilterChip(selected = gstType == t, onClick = { gstType = t }, label = { Text(t.uppercase()) })
            }
          }
        }
      }
    },
    confirmButton = {
      Button(
        onClick = { onCreate(field1.trim(), field2.trim(), gstType) },
        enabled = field1.isNotBlank() && (tab < 2 || field2.isNotBlank()),
      ) { Text("Create") }
    },
    dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
  )
}
