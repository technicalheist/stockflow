package com.technicalheist.stockflow.ui.screens

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertTextEquals
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollToNode
import androidx.navigation3.runtime.NavKey
import androidx.test.core.app.ApplicationProvider
import com.technicalheist.stockflow.SessionState
import com.technicalheist.stockflow.StockFlowApp
import com.technicalheist.stockflow.core.constants.StockFlowConstants
import com.technicalheist.stockflow.core.model.Business
import com.technicalheist.stockflow.core.model.Location
import com.technicalheist.stockflow.core.model.MeUser
import com.technicalheist.stockflow.core.model.RolePermission
import com.technicalheist.stockflow.core.model.RoleSummary
import com.technicalheist.stockflow.ui.screens.billing.BillingStateController
import com.technicalheist.stockflow.ui.theme.StockFlowTheme
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test

class MainShellDrawerTest {

  @get:Rule
  val composeRule = createComposeRule()

  private fun adminSession(featureFlags: Map<String, Boolean> = emptyMap()): SessionState {
    val perms = StockFlowConstants.ALL_PERMISSIONS.map { RolePermission(permission = it) }
    val user = MeUser(
      id = "u1",
      name = "Admin",
      email = "admin@stockflow.local",
      role = RoleSummary(id = "r1", name = "Administrator", permissions = perms),
    )
    return SessionState(
      isBootstrapping = false,
      isAuthenticated = true,
      user = user,
      business = Business(id = "b1", name = "Acme Mart"),
      locations = listOf(Location(id = "l1", name = "Main Store", isDefault = true)),
      activeLocationId = "l1",
      featureFlags = featureFlags,
    )
  }

  @Test
  fun sidebarDrawer_opensNavigatesAndRespectsFeatureFlags() {
    val app = ApplicationProvider.getApplicationContext<StockFlowApp>()
    val billingController = BillingStateController()
    val navigated = mutableListOf<NavKey>()

    composeRule.setContent {
      StockFlowTheme {
        MainShellScreen(
          app = app,
          session = adminSession(featureFlags = mapOf("purchases" to false)),
          billingController = billingController,
          onNavigate = { navigated.add(it) },
        )
      }
    }

    // Open sidebar drawer via hamburger button
    composeRule.onNodeWithTag("drawer_menu_button").performClick()
    composeRule.onNodeWithTag("nav_drawer_sheet").assertIsDisplayed()
    composeRule.onNodeWithTag("nav_item_dashboard").assertIsDisplayed()
    composeRule.onNodeWithTag("nav_item_billing").assertIsDisplayed()
    composeRule.onNodeWithTag("nav_item_inventory").assertIsDisplayed()

    // Purchases disabled via feature flag must not appear
    composeRule.onNodeWithTag("nav_item_purchases").assertDoesNotExist()

    // Scroll down to verify bottom drawer items exist and are reachable
    composeRule.onNodeWithTag("nav_drawer_list").performScrollToNode(hasTestTag("nav_item_settings"))
    composeRule.onNodeWithTag("nav_item_settings").assertIsDisplayed()

    // Scroll back up and switch to Billing workspace via sidebar
    composeRule.onNodeWithTag("nav_drawer_list").performScrollToNode(hasTestTag("nav_item_billing"))
    composeRule.onNodeWithTag("nav_item_billing").performClick()
    composeRule.onNodeWithTag("shell_top_bar_title").assertTextEquals("New Sale (POS)")

    // Open drawer again and push Invoices route
    composeRule.onNodeWithTag("drawer_menu_button").performClick()
    composeRule.onNodeWithTag("nav_drawer_list").performScrollToNode(hasTestTag("nav_item_invoices"))
    composeRule.onNodeWithTag("nav_item_invoices").performClick()
    assertTrue(navigated.isNotEmpty())
  }
}
