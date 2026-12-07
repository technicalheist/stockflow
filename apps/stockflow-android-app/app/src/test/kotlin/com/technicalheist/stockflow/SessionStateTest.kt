package com.technicalheist.stockflow

import com.technicalheist.stockflow.core.model.Location
import com.technicalheist.stockflow.core.model.MeUser
import com.technicalheist.stockflow.core.model.RolePermission
import com.technicalheist.stockflow.core.model.RoleSummary
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class SessionStateTest {

  @Test
  fun featureFlagsDefaultTrueAndRespectOverrides() {
    val state = SessionState(featureFlags = mapOf("purchases" to false, "sales" to true))
    assertTrue(state.isFeatureEnabled("sales"))
    assertFalse(state.isFeatureEnabled("purchases"))
    assertTrue(state.isFeatureEnabled("inventory"))
  }

  @Test
  fun permissionsAndActiveLocationResolveProperly() {
    val user = MeUser(
      id = "u1",
      name = "Billing User",
      email = "bill@stockflow.local",
      role = RoleSummary(
        id = "r1",
        name = "billing_staff",
        permissions = listOf(RolePermission(permission = "sales:create"), RolePermission(permission = "invoices:view")),
      ),
    )
    val loc1 = Location(id = "l1", name = "Main Store", isDefault = true)
    val loc2 = Location(id = "l2", name = "Warehouse", isDefault = false)
    val state = SessionState(
      isAuthenticated = true,
      user = user,
      locations = listOf(loc1, loc2),
      activeLocationId = "l2",
    )

    assertTrue(state.hasPermission("sales:create"))
    assertFalse(state.hasPermission("purchases:create"))
    assertEquals("l2", state.activeLocation?.id)
    assertEquals("l1", state.copy(activeLocationId = null).activeLocation?.id)
  }
}
