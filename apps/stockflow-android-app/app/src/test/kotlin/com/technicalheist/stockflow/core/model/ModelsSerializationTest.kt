package com.technicalheist.stockflow.core.model

import kotlinx.serialization.json.Json
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class ModelsSerializationTest {
  private val json = Json {
    ignoreUnknownKeys = true
    coerceInputValues = true
  }

  @Test
  fun loginResponse_deserializesBearerTokens() {
    val raw = """
      {
        "data": {
          "ok": true,
          "accessToken": "access.jwt.token",
          "refreshToken": "refresh.jwt.token",
          "sessionId": "sess_123"
        }
      }
    """.trimIndent()
    val parsed = json.decodeFromString(ApiDataResponse.serializer(LoginResponseData.serializer()), raw)
    assertTrue(parsed.data.ok)
    assertEquals("access.jwt.token", parsed.data.accessToken)
    assertEquals("refresh.jwt.token", parsed.data.refreshToken)
    assertEquals("sess_123", parsed.data.sessionId)
  }

  @Test
  fun product_deserializesPaiseAndMicroStock() {
    val raw = """
      {
        "data": [
          {
            "id": "prod_1",
            "name": "USB-C Cable",
            "sku": "SKU-001",
            "purchasePrice": 15000,
            "sellingPrice": 29900,
            "mrp": 39900,
            "minimumStock": 50000,
            "currentStock": 120000,
            "stockStatus": "healthy",
            "active": true
          }
        ],
        "pagination": { "page": 1, "pageSize": 20, "total": 1, "pages": 1 }
      }
    """.trimIndent()
    val parsed = json.decodeFromString(PaginatedResponse.serializer(Product.serializer()), raw)
    assertEquals(1, parsed.data.size)
    assertEquals(29900L, parsed.data[0].sellingPrice)
    assertEquals(120000L, parsed.data[0].currentStock)
    assertEquals("healthy", parsed.data[0].stockStatus)
  }

  @Test
  fun dashboardAndReports_deserializeNestedAnalytics() {
    val raw = """
      {
        "data": {
          "stats": {
            "todaySales": 500000,
            "todaySalesCount": 4,
            "todayPurchases": 200000,
            "todayInvoices": 4,
            "totalProducts": 42,
            "totalInventoryValue": 1200000,
            "lowStockProducts": 3,
            "outOfStockProducts": 1,
            "pendingCustomerPayments": 45000,
            "pendingSupplierPayments": 10000,
            "totalCustomers": 18,
            "totalSuppliers": 6
          },
          "analytics": {
            "grossProfitPaise": 180000,
            "grossMargin": 36.5,
            "byPaymentMethod": [{ "method": "upi", "_sum": { "amountPaise": 300000 } }]
          },
          "trend": [{ "date": "2026-12-06", "salesPaise": 500000, "purchasesPaise": 200000 }],
          "stockStatusCounts": { "healthy": 38, "low": 3, "outOfStock": 1 }
        }
      }
    """.trimIndent()
    val dash = json.decodeFromString(ApiDataResponse.serializer(DashboardData.serializer()), raw).data
    assertEquals(500_000L, dash.stats.todaySales)
    assertEquals(36.5, dash.analytics.grossMargin, 0.01)
    assertEquals("upi", dash.analytics.byPaymentMethod[0].method)
    assertEquals(38, dash.stockStatusCounts.healthy)
  }

  @Test
  fun inventoryStockAndNotifications_deserializeCustomEnvelopes() {
    val stockRaw = """
      {
        "data": [{ "productId": "p1", "name": "Mouse", "sku": "M-1", "unit": "pcs", "quantity": 50000, "minimumStock": 10000, "sellingPrice": 75000, "purchasePrice": 45000, "stockValue": 225000, "status": "healthy" }],
        "pagination": { "page": 1, "pageSize": 50, "total": 1, "pages": 1 },
        "summary": { "totalProducts": 1, "lowStock": 0, "outOfStock": 0, "totalValue": 225000 }
      }
    """.trimIndent()
    val stock = json.decodeFromString(InventoryStockResponse.serializer(), stockRaw)
    assertEquals(225_000L, stock.summary.totalValue)
    assertEquals(50_000L, stock.data[0].quantity)

    val notifRaw = """
      {
        "data": [{ "id": "n1", "type": "low_stock", "level": "warning", "title": "Low stock: Mouse" }],
        "unread": 1,
        "pagination": { "page": 1, "pageSize": 40, "total": 1, "pages": 1 }
      }
    """.trimIndent()
    val notif = json.decodeFromString(NotificationsResponse.serializer(), notifRaw)
    assertEquals(1, notif.unread)
    assertEquals("warning", notif.data[0].level)
  }

  @Test
  fun meUser_permissionChecksWork() {
    val user = MeUser(
      id = "u1",
      name = "Admin",
      email = "admin@stockflow.local",
      role = RoleSummary(
        id = "r1",
        name = "administrator",
        permissions = listOf(RolePermission(permission = "sales:create")),
      ),
    )
    assertTrue(user.hasPermission("sales:create"))
    assertTrue(user.hasAnyPermission("purchases:create", "sales:create"))
    assertFalse(user.hasPermission("users:manage"))
  }

  @Test
  fun apiErrorEnvelope_deserializesStandardErrorShape() {
    val raw = """{"error":{"code":"INSUFFICIENT_STOCK","message":"Not enough stock available"}}"""
    val parsed = json.decodeFromString(ApiErrorEnvelope.serializer(), raw)
    assertEquals("INSUFFICIENT_STOCK", parsed.error?.code)
    assertEquals("Not enough stock available", parsed.error?.message)
  }
}
