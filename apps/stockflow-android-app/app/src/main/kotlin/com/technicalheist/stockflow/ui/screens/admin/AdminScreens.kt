package com.technicalheist.stockflow.ui.screens.admin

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
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import com.technicalheist.stockflow.SessionState
import com.technicalheist.stockflow.StockFlowApp
import com.technicalheist.stockflow.core.constants.StockFlowConstants
import com.technicalheist.stockflow.core.model.*
import com.technicalheist.stockflow.core.pdf.InvoicePdfGenerator
import com.technicalheist.stockflow.core.storage.AppThemeMode
import com.technicalheist.stockflow.core.utils.Formatters
import com.technicalheist.stockflow.ui.components.*
import com.technicalheist.stockflow.ui.screens.auth.ServerUrlDialog
import com.technicalheist.stockflow.ui.theme.*
import kotlinx.coroutines.launch
import java.io.File

// ---------------------------------------------------------------------------
// Settings (Business, Invoice, Locations, Features, Email, Export, Security)
// ---------------------------------------------------------------------------

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SettingsScreen(
  app: StockFlowApp,
  session: SessionState,
  onBack: () -> Unit,
) {
  val scope = rememberCoroutineScope()
  val context = LocalContext.current
  var business by remember { mutableStateOf(session.business) }
  var settings by remember { mutableStateOf<BusinessSettings?>(null) }
  var features by remember { mutableStateOf<List<FeatureFlag>>(emptyList()) }
  var systemSettings by remember { mutableStateOf<SystemSettings?>(null) }
  var emailSettings by remember { mutableStateOf<List<EmailNotificationSetting>>(emptyList()) }
  var locations by remember { mutableStateOf(session.locations) }

  var bizName by remember { mutableStateOf(session.business?.name ?: "") }
  var bizPhone by remember { mutableStateOf(session.business?.phone ?: "") }
  var bizEmail by remember { mutableStateOf(session.business?.email ?: "") }
  var bizGstin by remember { mutableStateOf(session.business?.gstin ?: "") }
  var bizAddress by remember { mutableStateOf(session.business?.address ?: "") }

  var invPrefix by remember { mutableStateOf("INV") }
  var invFooter by remember { mutableStateOf("") }
  var allowNegativeStock by remember { mutableStateOf(false) }
  var taxInclusive by remember { mutableStateOf(false) }

  var statusMsg by remember { mutableStateOf<String?>(null) }
  var error by remember { mutableStateOf<String?>(null) }
  var showPasswordDialog by remember { mutableStateOf(false) }
  var showServerDialog by remember { mutableStateOf(false) }
  var showAddLocation by remember { mutableStateOf(false) }
  var exporting by remember { mutableStateOf(false) }

  LaunchedEffect(Unit) {
    if (session.hasPermission("business:settings")) {
      runCatching { app.api.getBusiness() }.onSuccess { b ->
        business = b
        bizName = b.name
        bizPhone = b.phone ?: ""
        bizEmail = b.email ?: ""
        bizGstin = b.gstin ?: ""
        bizAddress = b.address ?: ""
      }
      runCatching { app.api.getBusinessSettings() }.onSuccess { s ->
        settings = s
        invPrefix = s.invoicePrefix
        invFooter = s.invoiceFooter ?: ""
        allowNegativeStock = s.allowNegativeStock
        taxInclusive = s.taxInclusivePricing
      }
      runCatching { app.api.getFeatures() }.onSuccess { features = it }
      runCatching { app.api.getSystemSettings() }.onSuccess { systemSettings = it }
      runCatching { app.api.getEmailNotifications() }.onSuccess { emailSettings = it }
    }
    if (session.hasPermission("locations:view")) {
      runCatching { app.api.getLocations() }.onSuccess { locations = it }
    }
  }

  Scaffold(
    topBar = {
      TopAppBar(
        title = { Text("Settings", fontWeight = FontWeight.Bold) },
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
      if (statusMsg != null) {
        item {
          Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.secondaryContainer)) {
            Text(statusMsg!!, modifier = Modifier.padding(12.dp), fontWeight = FontWeight.Medium)
          }
        }
      }

      // Appearance
      item {
        SfCard {
          SfSectionHeader("Appearance & Endpoint")
          Spacer(Modifier.height(8.dp))
          Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            AppThemeMode.entries.forEach { mode ->
              FilterChip(
                selected = session.themeMode == mode,
                onClick = { app.setThemeMode(mode) },
                label = { Text(mode.label) },
              )
            }
          }
          Spacer(Modifier.height(8.dp))
          OutlinedButton(onClick = { showServerDialog = true }, modifier = Modifier.fillMaxWidth()) {
            Text("API Server: ${app.prefs.apiBaseUrl}", maxLines = 1)
          }
        }
      }

      // Business Profile
      if (session.hasPermission("business:settings")) {
        item {
          SfCard {
            SfSectionHeader("Business Profile")
            Spacer(Modifier.height(8.dp))
            OutlinedTextField(value = bizName, onValueChange = { bizName = it }, label = { Text("Business Name") }, singleLine = true, modifier = Modifier.fillMaxWidth())
            Spacer(Modifier.height(8.dp))
            OutlinedTextField(value = bizPhone, onValueChange = { bizPhone = it }, label = { Text("Phone") }, singleLine = true, modifier = Modifier.fillMaxWidth())
            Spacer(Modifier.height(8.dp))
            OutlinedTextField(value = bizEmail, onValueChange = { bizEmail = it }, label = { Text("Email") }, singleLine = true, modifier = Modifier.fillMaxWidth())
            Spacer(Modifier.height(8.dp))
            OutlinedTextField(value = bizGstin, onValueChange = { bizGstin = it }, label = { Text("GSTIN") }, singleLine = true, modifier = Modifier.fillMaxWidth())
            Spacer(Modifier.height(8.dp))
            OutlinedTextField(value = bizAddress, onValueChange = { bizAddress = it }, label = { Text("Address") }, modifier = Modifier.fillMaxWidth())
            Spacer(Modifier.height(10.dp))
            Button(onClick = {
              scope.launch {
                runCatching {
                  app.api.updateBusiness(BusinessUpdateRequest(bizName, bizAddress, bizPhone, bizEmail, bizGstin))
                }.onSuccess {
                  app.refreshContextData()
                  statusMsg = "Business profile saved"
                }.onFailure { error = it.message }
              }
            }) { Text("Save Profile") }
          }
        }

        // Invoice & Tax Settings
        item {
          SfCard {
            SfSectionHeader("Invoice & Inventory Rules")
            Spacer(Modifier.height(8.dp))
            OutlinedTextField(value = invPrefix, onValueChange = { invPrefix = it }, label = { Text("Invoice Prefix") }, singleLine = true, modifier = Modifier.fillMaxWidth())
            Spacer(Modifier.height(8.dp))
            OutlinedTextField(value = invFooter, onValueChange = { invFooter = it }, label = { Text("Invoice Footer") }, singleLine = true, modifier = Modifier.fillMaxWidth())
            Spacer(Modifier.height(8.dp))
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
              Text("Tax-inclusive pricing")
              Switch(checked = taxInclusive, onCheckedChange = { taxInclusive = it })
            }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
              Text("Allow negative stock")
              Switch(checked = allowNegativeStock, onCheckedChange = { allowNegativeStock = it })
            }
            Button(onClick = {
              scope.launch {
                runCatching {
                  app.api.updateBusinessSettings(
                    BusinessSettingsUpdateRequest(
                      invoicePrefix = invPrefix,
                      invoiceFooter = invFooter,
                      allowNegativeStock = allowNegativeStock,
                      taxInclusivePricing = taxInclusive,
                    ),
                  )
                }.onSuccess {
                  statusMsg = "Invoice & tax settings updated"
                }.onFailure { error = it.message }
              }
            }) { Text("Save Invoice Settings") }
          }
        }

        // Locations
        item {
          SfCard {
            SfSectionHeader(
              title = "Stores & Warehouses (${locations.size})",
              actionLabel = if (session.hasPermission("locations:manage")) "+ Add" else null,
              onAction = if (session.hasPermission("locations:manage")) { { showAddLocation = true } } else null,
            )
            Spacer(Modifier.height(8.dp))
            locations.forEach { loc ->
              Row(Modifier.fillMaxWidth().padding(vertical = 4.dp), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Column {
                  Text(loc.name, fontWeight = FontWeight.SemiBold)
                  Text("${loc.type.uppercase()}${if (loc.isDefault) " • Default" else ""}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                if (session.activeLocation?.id == loc.id) SfBadge("Active", BadgeTone.INFO)
                else TextButton(onClick = { app.setActiveLocation(loc.id) }) { Text("Select") }
              }
            }
          }
        }

        // Feature Flags & System Settings
        item {
          SfCard {
            SfSectionHeader("Modules & Public Registration")
            Spacer(Modifier.height(8.dp))
            systemSettings?.let { sys ->
              Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text("Allow public registration", fontWeight = FontWeight.Medium)
                Switch(
                  checked = sys.publicRegistration,
                  onCheckedChange = { enabled ->
                    scope.launch {
                      runCatching { app.api.updateSystemSettings(enabled) }
                        .onSuccess { systemSettings = sys.copy(publicRegistration = enabled) }
                        .onFailure { error = it.message }
                    }
                  },
                )
              }
              HorizontalDivider(modifier = Modifier.padding(vertical = 6.dp))
            }
            val flagMap = features.associate { it.key to it.enabled }
            StockFlowConstants.FEATURE_KEYS.forEach { key ->
              val enabled = flagMap[key] ?: true
              Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text(StockFlowConstants.FEATURE_LABELS[key] ?: key)
                Switch(
                  checked = enabled,
                  onCheckedChange = { next ->
                    scope.launch {
                      runCatching { app.api.updateFeature(key, next) }
                        .onSuccess { updated ->
                          features = features.filterNot { it.key == key } + updated
                          app.updateFeatureFlagLocal(updated)
                        }
                        .onFailure { error = it.message }
                    }
                  },
                )
              }
            }
          }
        }

        // Email Notifications
        item {
          SfCard {
            SfSectionHeader("Email Notification Alerts")
            Spacer(Modifier.height(8.dp))
            val emailMap = emailSettings.associateBy { it.feature }
            StockFlowConstants.EMAIL_FEATURE_KEYS.forEach { key ->
              val item = emailMap[key]
              val enabled = item?.enabled ?: false
              Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text(StockFlowConstants.EMAIL_FEATURE_LABELS[key] ?: key)
                Switch(
                  checked = enabled,
                  onCheckedChange = { next ->
                    scope.launch {
                      runCatching { app.api.updateEmailNotification(key, next, item?.email) }
                        .onSuccess { updated ->
                          emailSettings = emailSettings.filterNot { it.feature == key } + updated
                        }
                        .onFailure { error = it.message }
                    }
                  },
                )
              }
            }
          }
        }
      }

      // Data Export
      if (session.hasPermission("data:export")) {
        item {
          SfCard {
            SfSectionHeader("Export Business Data")
            Spacer(Modifier.height(8.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
              listOf("json" to "application/json", "csv" to "text/csv", "xlsx" to "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet").forEach { (fmt, mime) ->
                OutlinedButton(
                  onClick = {
                    scope.launch {
                      exporting = true
                      runCatching {
                        val out = File(context.cacheDir, "exports/stockflow-export.$fmt")
                        app.api.downloadExport(fmt, "all", out)
                        InvoicePdfGenerator.shareFile(context, out, mime, "StockFlow Export ($fmt)")
                      }.onFailure { error = it.message }
                      exporting = false
                    }
                  },
                  enabled = !exporting,
                  modifier = Modifier.weight(1f),
                ) { Text(fmt.uppercase()) }
              }
            }
          }
        }
      }

      // Account & Security
      item {
        SfCard {
          SfSectionHeader("Account & Security")
          Spacer(Modifier.height(8.dp))
          Text("${session.user?.name ?: ""} (${session.user?.email ?: ""})", fontWeight = FontWeight.SemiBold)
          Text("Role: ${session.user?.role?.name ?: "Member"}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
          Spacer(Modifier.height(10.dp))
          Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedButton(onClick = { showPasswordDialog = true }, modifier = Modifier.weight(1f)) {
              Text("Change Password")
            }
            Button(
              onClick = { scope.launch { app.logout() } },
              colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.error),
              modifier = Modifier.weight(1f),
            ) {
              Text("Sign Out")
            }
          }
        }
      }
    }
  }

  if (showServerDialog) {
    ServerUrlDialog(
      currentUrl = app.prefs.apiBaseUrl,
      onDismiss = { showServerDialog = false },
      onSave = { url ->
        app.prefs.apiBaseUrl = url
        showServerDialog = false
        statusMsg = "API base URL updated"
      },
    )
  }

  if (showPasswordDialog) {
    var currentPw by remember { mutableStateOf("") }
    var newPw by remember { mutableStateOf("") }
    AlertDialog(
      onDismissRequest = { showPasswordDialog = false },
      title = { Text("Change Password") },
      text = {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
          OutlinedTextField(value = currentPw, onValueChange = { currentPw = it }, label = { Text("Current Password") }, visualTransformation = PasswordVisualTransformation(), singleLine = true)
          OutlinedTextField(value = newPw, onValueChange = { newPw = it }, label = { Text("New Password (min 8)") }, visualTransformation = PasswordVisualTransformation(), singleLine = true)
        }
      },
      confirmButton = {
        Button(
          onClick = {
            scope.launch {
              runCatching { app.api.changePassword(currentPw, newPw) }
                .onSuccess { showPasswordDialog = false; statusMsg = "Password changed" }
                .onFailure { error = it.message }
            }
          },
          enabled = currentPw.isNotBlank() && newPw.length >= 8,
        ) { Text("Update") }
      },
      dismissButton = { TextButton(onClick = { showPasswordDialog = false }) { Text("Cancel") } },
    )
  }

  if (showAddLocation) {
    var name by remember { mutableStateOf("") }
    var type by remember { mutableStateOf("store") }
    AlertDialog(
      onDismissRequest = { showAddLocation = false },
      title = { Text("Add Store / Warehouse") },
      text = {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
          OutlinedTextField(value = name, onValueChange = { name = it }, label = { Text("Location Name *") }, singleLine = true)
          Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            FilterChip(selected = type == "store", onClick = { type = "store" }, label = { Text("Store") })
            FilterChip(selected = type == "warehouse", onClick = { type = "warehouse" }, label = { Text("Warehouse") })
          }
        }
      },
      confirmButton = {
        Button(
          onClick = {
            scope.launch {
              runCatching { app.api.createLocation(LocationCreateRequest(name.trim(), type)) }
                .onSuccess { loc ->
                  locations = locations + loc
                  app.refreshContextData()
                  showAddLocation = false
                }
                .onFailure { error = it.message }
            }
          },
          enabled = name.isNotBlank(),
        ) { Text("Add") }
      },
      dismissButton = { TextButton(onClick = { showAddLocation = false }) { Text("Cancel") } },
    )
  }
}

// ---------------------------------------------------------------------------
// Users & Roles
// ---------------------------------------------------------------------------

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun UsersRolesScreen(app: StockFlowApp, session: SessionState, onBack: () -> Unit) {
  val scope = rememberCoroutineScope()
  var tab by remember { mutableIntStateOf(0) }
  var users by remember { mutableStateOf<List<UserItem>>(emptyList()) }
  var roles by remember { mutableStateOf<List<RoleSummary>>(emptyList()) }
  var error by remember { mutableStateOf<String?>(null) }
  var showAddUser by remember { mutableStateOf(false) }

  suspend fun load() {
    error = null
    runCatching {
      if (session.hasPermission("users:view")) users = app.api.getUsers()
      if (session.hasPermission("roles:view")) roles = app.api.getRoles()
    }.onFailure { error = it.message }
  }

  LaunchedEffect(Unit) { load() }

  Scaffold(
    topBar = {
      TopAppBar(
        title = { Text("Users & Roles", fontWeight = FontWeight.Bold) },
        navigationIcon = { IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back") } },
      )
    },
    floatingActionButton = {
      if (tab == 0 && session.hasPermission("users:manage")) {
        FloatingActionButton(onClick = { showAddUser = true }) { Icon(Icons.Rounded.PersonAdd, contentDescription = "Add User") }
      }
    },
  ) { padding ->
    Column(Modifier.fillMaxSize().padding(padding)) {
      PrimaryTabRow(selectedTabIndex = tab) {
        Tab(selected = tab == 0, onClick = { tab = 0 }, text = { Text("Users (${users.size})") })
        Tab(selected = tab == 1, onClick = { tab = 1 }, text = { Text("Roles (${roles.size})") })
      }
      LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        if (error != null) item { SfErrorBanner(error!!) }
        if (tab == 0) {
          items(users, key = { it.id }) { u ->
            SfCard {
              Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                  Text(u.name, fontWeight = FontWeight.Bold)
                  Text("${u.email} • ${u.role?.name ?: "No role"}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                if (session.hasPermission("users:manage")) {
                  Switch(
                    checked = u.active,
                    onCheckedChange = { active ->
                      scope.launch {
                        runCatching { app.api.updateUser(u.id, UpdateUserRequest(active = active)) }.onSuccess { load() }.onFailure { error = it.message }
                      }
                    },
                  )
                } else {
                  SfBadge(if (u.active) "Active" else "Inactive", if (u.active) BadgeTone.SUCCESS else BadgeTone.NEUTRAL)
                }
              }
            }
          }
        } else {
          items(roles, key = { it.id }) { r ->
            SfCard {
              Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                  Text(r.name, fontWeight = FontWeight.Bold)
                  Text(r.description ?: "${r.permissions.size} permissions", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                SfBadge("${r.permissions.size} perms", BadgeTone.INFO)
              }
            }
          }
        }
      }
    }
  }

  if (showAddUser) {
    var name by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var roleId by remember { mutableStateOf(roles.firstOrNull()?.id.orEmpty()) }
    AlertDialog(
      onDismissRequest = { showAddUser = false },
      title = { Text("Add Staff User") },
      text = {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
          OutlinedTextField(value = name, onValueChange = { name = it }, label = { Text("Name *") }, singleLine = true)
          OutlinedTextField(value = email, onValueChange = { email = it }, label = { Text("Email *") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email), singleLine = true)
          OutlinedTextField(value = password, onValueChange = { password = it }, label = { Text("Password (min 8) *") }, visualTransformation = PasswordVisualTransformation(), singleLine = true)
          LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            items(roles, key = { it.id }) { r ->
              FilterChip(selected = roleId == r.id, onClick = { roleId = r.id }, label = { Text(r.name) })
            }
          }
        }
      },
      confirmButton = {
        Button(
          onClick = {
            scope.launch {
              runCatching { app.api.createUser(CreateUserRequest(name.trim(), email.trim(), password, roleId)) }
                .onSuccess { showAddUser = false; load() }
                .onFailure { error = it.message }
            }
          },
          enabled = name.isNotBlank() && email.isNotBlank() && password.length >= 8 && roleId.isNotBlank(),
        ) { Text("Create") }
      },
      dismissButton = { TextButton(onClick = { showAddUser = false }) { Text("Cancel") } },
    )
  }
}

// ---------------------------------------------------------------------------
// Audit History
// ---------------------------------------------------------------------------

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AuditScreen(app: StockFlowApp, onBack: () -> Unit) {
  var events by remember { mutableStateOf<List<AuditEvent>>(emptyList()) }
  var search by remember { mutableStateOf("") }
  var loading by remember { mutableStateOf(true) }
  var error by remember { mutableStateOf<String?>(null) }

  LaunchedEffect(search) {
    loading = true
    runCatching { app.api.getAuditEvents(search = search, pageSize = 60).data }
      .onSuccess { events = it }
      .onFailure { error = it.message }
    loading = false
  }

  Scaffold(
    topBar = {
      TopAppBar(
        title = { Text("Audit History", fontWeight = FontWeight.Bold) },
        navigationIcon = { IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back") } },
      )
    },
  ) { padding ->
    LazyColumn(
      modifier = Modifier.fillMaxSize().padding(padding),
      contentPadding = PaddingValues(16.dp),
      verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
      item { SfSearchBar(query = search, onQueryChange = { search = it }, placeholder = "Search entity or label...") }
      if (error != null) item { SfErrorBanner(error!!) }
      if (loading && events.isEmpty()) item { SfLoadingState("Loading audit trail...") }
      else items(events, key = { it.id }) { ev ->
        SfCard {
          Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
              Text("${Formatters.formatStatusLabel(ev.action)} • ${Formatters.formatStatusLabel(ev.entityType)}", fontWeight = FontWeight.Bold)
              ev.entityLabel?.takeIf { it.isNotBlank() }?.let { Text(it, style = MaterialTheme.typography.bodySmall) }
              Text("${ev.user?.name ?: "System"} • ${Formatters.formatDateTime(ev.createdAt)}", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            SfBadge(ev.action.uppercase(), BadgeTone.INFO)
          }
        }
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun NotificationsScreen(app: StockFlowApp, onBack: () -> Unit) {
  val scope = rememberCoroutineScope()
  var items by remember { mutableStateOf<List<NotificationItem>>(emptyList()) }
  var unread by remember { mutableIntStateOf(0) }
  var loading by remember { mutableStateOf(true) }
  var error by remember { mutableStateOf<String?>(null) }

  suspend fun load() {
    loading = true
    runCatching { app.api.getNotifications(pageSize = 50) }
      .onSuccess { res ->
        items = res.data
        unread = res.unread
        app.updateUnreadCount(res.unread)
      }
      .onFailure { error = it.message }
    loading = false
  }

  LaunchedEffect(Unit) { load() }

  Scaffold(
    topBar = {
      TopAppBar(
        title = { Text("Notifications ($unread unread)", fontWeight = FontWeight.Bold) },
        navigationIcon = { IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back") } },
        actions = {
          if (unread > 0) {
            TextButton(onClick = { scope.launch { runCatching { app.api.markAllNotificationsRead() }.onSuccess { load() } } }) {
              Text("Mark all read")
            }
          }
        },
      )
    },
  ) { padding ->
    LazyColumn(
      modifier = Modifier.fillMaxSize().padding(padding),
      contentPadding = PaddingValues(16.dp),
      verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
      if (error != null) item { SfErrorBanner(error!!) }
      if (loading && items.isEmpty()) item { SfLoadingState("Loading notifications...") }
      else if (items.isEmpty()) item { SfEmptyState(Icons.Rounded.NotificationsNone, "All caught up", "Stock and payment alerts will appear here.") }
      else items(items, key = { it.id }) { n ->
        val tone = when (n.level) {
          "critical" -> BadgeTone.DANGER
          "warning" -> BadgeTone.WARNING
          else -> BadgeTone.INFO
        }
        SfCard(onClick = {
          if (n.readAt == null) {
            scope.launch { runCatching { app.api.markNotificationRead(n.id) }.onSuccess { load() } }
          }
        }) {
          Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
              Text(n.title, fontWeight = if (n.readAt == null) FontWeight.Bold else FontWeight.Medium)
              n.message?.takeIf { it.isNotBlank() }?.let {
                Text(it, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
              }
              Text(Formatters.formatDateTime(n.createdAt), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            SfBadge(n.level.uppercase(), tone)
          }
        }
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Notes
// ---------------------------------------------------------------------------

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun NotesScreen(app: StockFlowApp, onBack: () -> Unit) {
  val scope = rememberCoroutineScope()
  var notes by remember { mutableStateOf<List<NoteItem>>(emptyList()) }
  var loading by remember { mutableStateOf(true) }
  var error by remember { mutableStateOf<String?>(null) }
  var editing by remember { mutableStateOf<NoteItem?>(null) }
  var showCreate by remember { mutableStateOf(false) }

  suspend fun load() {
    loading = true
    runCatching { app.api.getNotes() }
      .onSuccess { notes = it.sortedByDescending { n -> n.pinned } }
      .onFailure { error = it.message }
    loading = false
  }

  LaunchedEffect(Unit) { load() }

  Scaffold(
    topBar = {
      TopAppBar(
        title = { Text("Quick Notes", fontWeight = FontWeight.Bold) },
        navigationIcon = { IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back") } },
      )
    },
    floatingActionButton = {
      FloatingActionButton(onClick = { showCreate = true }) { Icon(Icons.Rounded.Add, contentDescription = "Add Note") }
    },
  ) { padding ->
    LazyColumn(
      modifier = Modifier.fillMaxSize().padding(padding),
      contentPadding = PaddingValues(16.dp),
      verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
      if (error != null) item { SfErrorBanner(error!!) }
      if (loading && notes.isEmpty()) item { SfLoadingState("Loading notes...") }
      else if (notes.isEmpty()) item { SfEmptyState(Icons.Rounded.EditNote, "No notes yet", "Keep personal reminders and shift handoff notes here.") }
      else items(notes, key = { it.id }) { n ->
        SfCard(onClick = { editing = n }) {
          Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Text(n.title, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
            Row {
              IconButton(onClick = {
                scope.launch { runCatching { app.api.updateNote(n.id, null, null, !n.pinned) }.onSuccess { load() } }
              }) {
                Icon(
                  if (n.pinned) Icons.Rounded.PushPin else Icons.Rounded.OutlinedFlag,
                  contentDescription = "Pin",
                  tint = if (n.pinned) StockFlowBlue else MaterialTheme.colorScheme.onSurfaceVariant,
                )
              }
              IconButton(onClick = {
                scope.launch { runCatching { app.api.deleteNote(n.id) }.onSuccess { load() } }
              }) {
                Icon(Icons.Rounded.DeleteOutline, contentDescription = "Delete")
              }
            }
          }
          if (n.content.isNotBlank()) {
            Text(n.content, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
          }
        }
      }
    }
  }

  if (showCreate || editing != null) {
    var title by remember { mutableStateOf(editing?.title ?: "") }
    var content by remember { mutableStateOf(editing?.content ?: "") }
    var pinned by remember { mutableStateOf(editing?.pinned ?: false) }
    AlertDialog(
      onDismissRequest = { showCreate = false; editing = null },
      title = { Text(if (editing == null) "New Note" else "Edit Note") },
      text = {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
          OutlinedTextField(value = title, onValueChange = { title = it }, label = { Text("Title *") }, singleLine = true)
          OutlinedTextField(value = content, onValueChange = { content = it }, label = { Text("Content") }, minLines = 3)
          Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
            Text("Pin note")
            Switch(checked = pinned, onCheckedChange = { pinned = it })
          }
        }
      },
      confirmButton = {
        Button(
          onClick = {
            scope.launch {
              val res = if (editing == null) runCatching { app.api.createNote(title.trim(), content.trim(), pinned) }
              else runCatching { app.api.updateNote(editing!!.id, title.trim(), content.trim(), pinned) }
              res.onSuccess { showCreate = false; editing = null; load() }.onFailure { error = it.message }
            }
          },
          enabled = title.isNotBlank(),
        ) { Text("Save") }
      },
      dismissButton = { TextButton(onClick = { showCreate = false; editing = null }) { Text("Cancel") } },
    )
  }
}

// ---------------------------------------------------------------------------
// In-App Docs
// ---------------------------------------------------------------------------

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DocsScreen(onBack: () -> Unit) {
  val topics = listOf(
    "Fast POS Billing" to "Use the Billing tab to search products or tap Scan to read barcodes via camera. Adjust quantities with +/- steppers, choose Cash/Card/UPI/Credit/Bank Transfer, and tap Complete Sale. Each sale uses an idempotency key to prevent duplicate invoices.",
    "Invoices & PDF Sharing" to "Open any invoice from Dashboard or Invoices to record partial payments, share a generated A4 GST Tax Invoice PDF, initiate a Sales Return, or cancel with a reason.",
    "Inventory & Multi-Store" to "Track real-time stock per store/warehouse, record stock adjustments (in/out/damage/expiry), inspect the immutable movement ledger, and dispatch or receive inter-store transfers.",
    "Purchases & Suppliers" to "Create purchases to automatically increase stock and update supplier payable balances. Record partial supplier payments or process purchase returns.",
    "GST, Roles & Feature Flags" to "All tax (CGST/SGST/IGST, inclusive or exclusive) and totals are computed server-side. Administrators can toggle modules, email alerts, and manage roles in Settings.",
  )
  Scaffold(
    topBar = {
      TopAppBar(
        title = { Text("StockFlow Guide", fontWeight = FontWeight.Bold) },
        navigationIcon = { IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back") } },
      )
    },
  ) { padding ->
    LazyColumn(
      modifier = Modifier.fillMaxSize().padding(padding),
      contentPadding = PaddingValues(16.dp),
      verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
      items(topics) { (title, body) ->
        SfCard {
          Text(title, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleMedium)
          Spacer(Modifier.height(6.dp))
          Text(body, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
      }
    }
  }
}
