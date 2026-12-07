package com.technicalheist.stockflow.core.constants

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class StockFlowConstantsTest {

  @Test
  fun financialAndQuantityScalesMatchBackend() {
    assertEquals(100L, StockFlowConstants.PAISE_PER_RUPEE)
    assertEquals(10_000L, StockFlowConstants.QUANTITY_SCALE)
  }

  @Test
  fun featureKeysAndEmailKeysContainExpectedModules() {
    assertTrue(StockFlowConstants.FEATURE_KEYS.containsAll(listOf("products", "sales", "purchases", "returns", "inventory", "customers", "suppliers", "reports", "users", "roles", "audit")))
    assertEquals(15, StockFlowConstants.FEATURE_KEYS.size)
    assertEquals(9, StockFlowConstants.EMAIL_FEATURE_KEYS.size)
  }

  @Test
  fun paymentMethodsAndPermissionsComplete() {
    assertEquals(listOf("cash", "card", "upi", "credit", "bank_transfer"), StockFlowConstants.PAYMENT_METHODS)
    assertTrue(StockFlowConstants.ALL_PERMISSIONS.contains("sales:create"))
    assertTrue(StockFlowConstants.ALL_PERMISSIONS.contains("inventory:adjust"))
    assertTrue(StockFlowConstants.ALL_PERMISSIONS.contains("data:export"))
  }
}
