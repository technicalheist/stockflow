package com.technicalheist.stockflow.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.AssignmentReturn
import androidx.compose.material.icons.automirrored.rounded.KeyboardReturn
import androidx.compose.material.icons.automirrored.rounded.MenuBook
import androidx.compose.material.icons.automirrored.rounded.ReceiptLong
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.navigation3.runtime.NavKey
import com.technicalheist.stockflow.*
import com.technicalheist.stockflow.core.storage.AppThemeMode
import com.technicalheist.stockflow.ui.screens.billing.BillingScreen
import com.technicalheist.stockflow.ui.screens.billing.BillingStateController
import com.technicalheist.stockflow.ui.screens.dashboard.DashboardScreen
import com.technicalheist.stockflow.ui.screens.inventory.InventoryScreen
import com.technicalheist.stockflow.ui.theme.StockFlowBlue
import kotlinx.coroutines.launch

enum class PrimarySection(val title: String) {
  DASHBOARD("Dashboard"),
  BILLING("New Sale (POS)"),
  INVENTORY_STOCK("Stock Overview"),
  INVENTORY_MOVEMENTS("Stock Movements"),
  INVENTORY_TRANSFERS("Stock Transfers"),
}

private sealed interface SidebarAction {
  data class SwitchSection(val section: PrimarySection) : SidebarAction
  data class PushRoute(val route: NavKey) : SidebarAction
}

private data class SidebarItem(
  val label: String,
  val icon: ImageVector,
  val testTag: String,
  val action: SidebarAction,
)

private data class SidebarGroup(
  val title: String?,
  val items: List<SidebarItem>,
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MainShellScreen(
  app: StockFlowApp,
  session: SessionState,
  billingController: BillingStateController,
  onNavigate: (NavKey) -> Unit,
) {
  var currentSection by remember { mutableStateOf(PrimarySection.DASHBOARD) }
  var showLocationMenu by remember { mutableStateOf(false) }
  val drawerState = rememberDrawerState(initialValue = DrawerValue.Closed)
  val scope = rememberCoroutineScope()

  val sidebarGroups = remember(session) { buildSidebarGroups(session) }

  ModalNavigationDrawer(
    drawerState = drawerState,
    drawerContent = {
      ModalDrawerSheet(
        modifier = Modifier
          .widthIn(max = 312.dp)
          .testTag("nav_drawer_sheet"),
      ) {
        SidebarHeader(session = session)
        HorizontalDivider(modifier = Modifier.padding(horizontal = 16.dp, vertical = 6.dp))
        LazyColumn(
          modifier = Modifier
            .weight(1f)
            .testTag("nav_drawer_list"),
          contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
          verticalArrangement = Arrangement.spacedBy(2.dp),
        ) {
          sidebarGroups.forEach { group ->
            if (!group.title.isNullOrBlank()) {
              item(key = "hdr_${group.title}") {
                Text(
                  text = group.title.uppercase(),
                  style = MaterialTheme.typography.labelSmall,
                  fontWeight = FontWeight.Bold,
                  color = MaterialTheme.colorScheme.onSurfaceVariant,
                  modifier = Modifier.padding(start = 14.dp, top = 12.dp, bottom = 4.dp),
                )
              }
            }
            group.items.forEach { item ->
              item(key = item.testTag) {
                val selected = (item.action as? SidebarAction.SwitchSection)?.section == currentSection
                NavigationDrawerItem(
                  label = { Text(item.label, fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Medium) },
                  icon = { Icon(item.icon, contentDescription = item.label) },
                  selected = selected,
                  onClick = {
                    scope.launch { drawerState.close() }
                    when (val action = item.action) {
                      is SidebarAction.SwitchSection -> currentSection = action.section
                      is SidebarAction.PushRoute -> onNavigate(action.route)
                    }
                  },
                  modifier = Modifier
                    .padding(vertical = 1.dp)
                    .testTag(item.testTag),
                )
              }
            }
          }
        }
      }
    },
  ) {
    Scaffold(
      topBar = {
        TopAppBar(
          navigationIcon = {
            IconButton(
              onClick = { scope.launch { drawerState.open() } },
              modifier = Modifier.testTag("drawer_menu_button"),
            ) {
              Icon(Icons.Rounded.Menu, contentDescription = "Open sidebar menu")
            }
          },
          title = {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
              Column {
                Text(
                  text = if (currentSection == PrimarySection.DASHBOARD) {
                    session.business?.name ?: "StockFlow"
                  } else {
                    currentSection.title
                  },
                  style = MaterialTheme.typography.titleMedium,
                  fontWeight = FontWeight.Bold,
                  maxLines = 1,
                  modifier = Modifier.testTag("shell_top_bar_title"),
                )
                if (session.locations.isNotEmpty()) {
                  Box {
                    TextButton(
                      onClick = { if (session.locations.size > 1) showLocationMenu = true },
                      contentPadding = PaddingValues(0.dp),
                      modifier = Modifier.height(20.dp),
                    ) {
                      Text(
                        session.activeLocation?.name ?: "Default Store",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                      )
                      if (session.locations.size > 1) {
                        Icon(Icons.Rounded.ArrowDropDown, contentDescription = null, modifier = Modifier.size(14.dp))
                      }
                    }
                    DropdownMenu(expanded = showLocationMenu, onDismissRequest = { showLocationMenu = false }) {
                      session.locations.forEach { loc ->
                        DropdownMenuItem(
                          text = { Text("${loc.name} (${loc.type})") },
                          onClick = {
                            app.setActiveLocation(loc.id)
                            showLocationMenu = false
                          },
                        )
                      }
                    }
                  }
                }
              }
            }
          },
          actions = {
            if (session.isFeatureEnabled("sales") && session.hasPermission("sales:create") && currentSection != PrimarySection.BILLING) {
              IconButton(onClick = { currentSection = PrimarySection.BILLING }) {
                Icon(Icons.Rounded.PointOfSale, contentDescription = "Quick POS Sale")
              }
            }
            if (session.isFeatureEnabled("notifications") && session.hasPermission("notifications:view")) {
              IconButton(onClick = { onNavigate(NotificationsRoute) }) {
                BadgedBox(
                  badge = {
                    if (session.unreadNotifications > 0) {
                      Badge { Text(session.unreadNotifications.coerceAtMost(99).toString()) }
                    }
                  },
                ) {
                  Icon(Icons.Rounded.Notifications, contentDescription = "Notifications")
                }
              }
            }
            IconButton(onClick = {
              val next = when (session.themeMode) {
                AppThemeMode.SYSTEM -> AppThemeMode.DARK
                AppThemeMode.DARK -> AppThemeMode.LIGHT
                AppThemeMode.LIGHT -> AppThemeMode.SYSTEM
              }
              app.setThemeMode(next)
            }) {
              Icon(
                when (session.themeMode) {
                  AppThemeMode.DARK -> Icons.Rounded.DarkMode
                  AppThemeMode.LIGHT -> Icons.Rounded.LightMode
                  AppThemeMode.SYSTEM -> Icons.Rounded.Contrast
                },
                contentDescription = "Cycle theme",
              )
            }
          },
        )
      },
    ) { padding ->
      Box(
        modifier = Modifier
          .fillMaxSize()
          .padding(padding),
      ) {
        when (currentSection) {
          PrimarySection.DASHBOARD -> DashboardScreen(
            app = app,
            session = session,
            onNewSale = { currentSection = PrimarySection.BILLING },
            onNewPurchase = { onNavigate(NewPurchaseRoute) },
            onOpenProducts = { onNavigate(ProductsRoute) },
            onOpenInventory = { currentSection = PrimarySection.INVENTORY_STOCK },
            onOpenInvoices = { onNavigate(InvoicesRoute) },
            onOpenInvoiceDetail = { onNavigate(InvoiceDetailRoute(it)) },
          )
          PrimarySection.BILLING -> BillingScreen(
            app = app,
            session = session,
            controller = billingController,
            onOpenInvoiceDetail = { onNavigate(InvoiceDetailRoute(it)) },
          )
          PrimarySection.INVENTORY_STOCK -> InventoryScreen(
            app = app,
            session = session,
            initialTab = 0,
          )
          PrimarySection.INVENTORY_MOVEMENTS -> InventoryScreen(
            app = app,
            session = session,
            initialTab = 1,
          )
          PrimarySection.INVENTORY_TRANSFERS -> InventoryScreen(
            app = app,
            session = session,
            initialTab = 2,
          )
        }
      }
    }
  }
}

@Composable
private fun SidebarHeader(session: SessionState) {
  Row(
    modifier = Modifier
      .fillMaxWidth()
      .padding(horizontal = 20.dp, vertical = 16.dp),
    verticalAlignment = Alignment.CenterVertically,
    horizontalArrangement = Arrangement.spacedBy(12.dp),
  ) {
    Box(
      modifier = Modifier
        .size(42.dp)
        .clip(RoundedCornerShape(12.dp))
        .background(StockFlowBlue),
      contentAlignment = Alignment.Center,
    ) {
      Text(
        "SF",
        color = Color.White,
        style = MaterialTheme.typography.titleMedium,
        fontWeight = FontWeight.ExtraBold,
      )
    }
    Column(modifier = Modifier.weight(1f)) {
      Text(
        text = session.business?.name ?: "StockFlow",
        style = MaterialTheme.typography.titleMedium,
        fontWeight = FontWeight.Bold,
        maxLines = 1,
      )
      Text(
        text = "${session.user?.name ?: "Member"} • ${session.user?.role?.name ?: "Staff"}",
        style = MaterialTheme.typography.bodySmall,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
        maxLines = 1,
      )
    }
  }
}

private fun buildSidebarGroups(session: SessionState): List<SidebarGroup> {
  return buildList {
    add(
      SidebarGroup(
        title = null,
        items = listOf(
          SidebarItem(
            label = "Dashboard",
            icon = Icons.Rounded.Dashboard,
            testTag = "nav_item_dashboard",
            action = SidebarAction.SwitchSection(PrimarySection.DASHBOARD),
          ),
        ),
      ),
    )

    val salesItems = buildList {
      if (session.isFeatureEnabled("sales") && session.hasPermission("sales:create")) {
        add(SidebarItem("New Sale (POS)", Icons.Rounded.PointOfSale, "nav_item_billing", SidebarAction.SwitchSection(PrimarySection.BILLING)))
      }
      if (session.isFeatureEnabled("sales") && session.hasPermission("invoices:view")) {
        add(SidebarItem("Invoices", Icons.AutoMirrored.Rounded.ReceiptLong, "nav_item_invoices", SidebarAction.PushRoute(InvoicesRoute)))
      }
      if (session.isFeatureEnabled("returns") && session.hasPermission("sales:view")) {
        add(SidebarItem("Sales Returns", Icons.AutoMirrored.Rounded.AssignmentReturn, "nav_item_sales_returns", SidebarAction.PushRoute(ReturnsRoute)))
      }
    }
    if (salesItems.isNotEmpty()) add(SidebarGroup("Sales", salesItems))

    val purchaseItems = buildList {
      if (session.isFeatureEnabled("purchases") && session.hasPermission("purchases:create")) {
        add(SidebarItem("New Purchase", Icons.Rounded.AddShoppingCart, "nav_item_new_purchase", SidebarAction.PushRoute(NewPurchaseRoute)))
      }
      if (session.isFeatureEnabled("purchases") && session.hasPermission("purchases:view")) {
        add(SidebarItem("Purchases", Icons.Rounded.ShoppingBag, "nav_item_purchases", SidebarAction.PushRoute(PurchasesRoute)))
      }
      if (session.isFeatureEnabled("returns") && session.hasPermission("purchases:view")) {
        add(SidebarItem("Purchase Returns", Icons.AutoMirrored.Rounded.KeyboardReturn, "nav_item_purchase_returns", SidebarAction.PushRoute(ReturnsRoute)))
      }
    }
    if (purchaseItems.isNotEmpty()) add(SidebarGroup("Purchases", purchaseItems))

    val inventoryItems = buildList {
      if (session.isFeatureEnabled("products") && session.hasPermission("products:view")) {
        add(SidebarItem("Products", Icons.Rounded.Inventory2, "nav_item_products", SidebarAction.PushRoute(ProductsRoute)))
      }
      if (session.isFeatureEnabled("inventory") && session.hasPermission("inventory:view")) {
        add(SidebarItem("Stock Overview", Icons.Rounded.Warehouse, "nav_item_inventory", SidebarAction.SwitchSection(PrimarySection.INVENTORY_STOCK)))
        add(SidebarItem("Stock Movements", Icons.Rounded.History, "nav_item_movements", SidebarAction.SwitchSection(PrimarySection.INVENTORY_MOVEMENTS)))
        add(SidebarItem("Transfers", Icons.Rounded.SwapHoriz, "nav_item_transfers", SidebarAction.SwitchSection(PrimarySection.INVENTORY_TRANSFERS)))
      }
    }
    if (inventoryItems.isNotEmpty()) add(SidebarGroup("Inventory", inventoryItems))

    val peopleAndReports = buildList {
      if (session.isFeatureEnabled("customers") && session.hasPermission("customers:view")) {
        add(SidebarItem("Customers", Icons.Rounded.People, "nav_item_customers", SidebarAction.PushRoute(CustomersRoute)))
      }
      if (session.isFeatureEnabled("suppliers") && session.hasPermission("suppliers:view")) {
        add(SidebarItem("Suppliers", Icons.Rounded.LocalShipping, "nav_item_suppliers", SidebarAction.PushRoute(SuppliersRoute)))
      }
      if (session.isFeatureEnabled("reports") && session.hasPermission("reports:view")) {
        add(SidebarItem("Reports", Icons.Rounded.BarChart, "nav_item_reports", SidebarAction.PushRoute(ReportsRoute)))
      }
    }
    if (peopleAndReports.isNotEmpty()) add(SidebarGroup("Contacts & Reports", peopleAndReports))

    val adminItems = buildList {
      if (session.isFeatureEnabled("master_data") && session.hasPermission("products:view")) {
        add(SidebarItem("Master Data", Icons.Rounded.Category, "nav_item_master_data", SidebarAction.PushRoute(MasterDataRoute)))
      }
      if ((session.isFeatureEnabled("users") && session.hasPermission("users:view")) ||
        (session.isFeatureEnabled("roles") && session.hasPermission("roles:view"))
      ) {
        add(SidebarItem("Users & Roles", Icons.Rounded.ManageAccounts, "nav_item_users", SidebarAction.PushRoute(UsersRolesRoute)))
      }
      if (session.isFeatureEnabled("audit") && session.hasPermission("audit:view")) {
        add(SidebarItem("Audit History", Icons.Rounded.Shield, "nav_item_audit", SidebarAction.PushRoute(AuditRoute)))
      }
      add(SidebarItem("Notes", Icons.Rounded.EditNote, "nav_item_notes", SidebarAction.PushRoute(NotesRoute)))
      add(SidebarItem("Docs & Help", Icons.AutoMirrored.Rounded.MenuBook, "nav_item_docs", SidebarAction.PushRoute(DocsRoute)))
      add(SidebarItem("Settings", Icons.Rounded.Settings, "nav_item_settings", SidebarAction.PushRoute(SettingsRoute)))
    }
    add(SidebarGroup("System", adminItems))
  }
}
