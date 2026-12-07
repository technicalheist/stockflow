package com.technicalheist.stockflow.ui.components

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Inventory
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableDoubleStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import com.technicalheist.stockflow.core.model.StockStatusCounts
import com.technicalheist.stockflow.core.model.TrendPoint
import com.technicalheist.stockflow.ui.theme.StockFlowTheme
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test

class SfComponentsTest {

  @get:Rule
  val composeRule = createComposeRule()

  @Test
  fun kpiCardAndStatusBadges_renderCorrectly() {
    composeRule.setContent {
      StockFlowTheme {
        Column(modifier = Modifier.verticalScroll(rememberScrollState())) {
          SfKpiCard(
            title = "Today's Sales",
            value = "₹12,500.00",
            subtitle = "8 invoices",
            icon = Icons.Rounded.Inventory,
          )
          SfStockBadge("healthy")
          SfStockBadge("low")
          SfStockBadge("out_of_stock")
        }
      }
    }

    composeRule.onNodeWithText("Today's Sales").assertIsDisplayed()
    composeRule.onNodeWithText("₹12,500.00").assertIsDisplayed()
    composeRule.onNodeWithText("8 invoices").assertIsDisplayed()
    composeRule.onNodeWithText("Healthy").assertIsDisplayed()
    composeRule.onNodeWithText("Low Stock").assertIsDisplayed()
    composeRule.onNodeWithText("Out of Stock").assertIsDisplayed()
  }

  @Test
  fun quantityStepper_incrementsAndDecrements() {
    var qty by mutableDoubleStateOf(2.0)
    composeRule.setContent {
      StockFlowTheme {
        SfQuantityStepper(
          quantity = qty,
          onDecrement = { qty -= 1.0 },
          onIncrement = { qty += 1.0 },
        )
      }
    }

    composeRule.onNodeWithText("2").assertIsDisplayed()
    composeRule.onNodeWithContentDescription("Increase quantity").performClick()
    assertEquals(3.0, qty, 0.01)
    composeRule.onNodeWithContentDescription("Decrease quantity").performClick()
    assertEquals(2.0, qty, 0.01)
  }

  @Test
  fun errorBannerAndEmptyState_triggerActions() {
    var retried = false
    var actioned = false
    composeRule.setContent {
      StockFlowTheme {
        Column(modifier = Modifier.verticalScroll(rememberScrollState())) {
          SfErrorBanner(message = "Network error", onRetry = { retried = true })
          SfEmptyState(
            title = "No items",
            subtitle = "Add your first record",
            actionLabel = "Create",
            onAction = { actioned = true },
          )
          SfTrendBarChart(
            trend = listOf(TrendPoint("2026-12-06", 10_000L, 5_000L)),
          )
          SfStockHealthBar(StockStatusCounts(healthy = 5, low = 2, outOfStock = 1))
        }
      }
    }

    composeRule.onNodeWithText("Network error").assertIsDisplayed()
    composeRule.onNodeWithText("Retry").performClick()
    assertTrue(retried)

    composeRule.onNodeWithText("Create").performScrollTo().performClick()
    assertTrue(actioned)
    composeRule.onNodeWithText("Healthy (5)").performScrollTo().assertIsDisplayed()
  }
}
