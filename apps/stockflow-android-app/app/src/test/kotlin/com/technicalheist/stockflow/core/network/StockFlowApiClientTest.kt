package com.technicalheist.stockflow.core.network

import com.sun.net.httpserver.HttpServer
import com.technicalheist.stockflow.core.model.CreateSaleLineRequest
import com.technicalheist.stockflow.core.model.CreateSaleRequest
import com.technicalheist.stockflow.core.storage.AppThemeMode
import com.technicalheist.stockflow.core.storage.TokenStore
import kotlinx.coroutines.test.runTest
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import java.net.InetSocketAddress

class StockFlowApiClientTest {
  private lateinit var server: HttpServer
  private lateinit var tokenStore: InMemoryTokenStore
  private lateinit var api: StockFlowApiClient
  private var sessionExpiredCalls = 0

  private class InMemoryTokenStore(override var apiBaseUrl: String) : TokenStore {
    override var refreshToken: String? = null
    override var themeMode: AppThemeMode = AppThemeMode.SYSTEM
    override var activeLocationId: String? = null
    override var biometricLockEnabled: Boolean = false
    override fun clearSession() {
      refreshToken = null
    }
  }

  @Before
  fun setUp() {
    server = HttpServer.create(InetSocketAddress("127.0.0.1", 0), 0)
    server.start()
    val baseUrl = "http://127.0.0.1:${server.address.port}/api"
    tokenStore = InMemoryTokenStore(baseUrl)
    sessionExpiredCalls = 0
    api = StockFlowApiClient(tokenStore, onSessionExpired = { sessionExpiredCalls += 1 })
  }

  @After
  fun tearDown() {
    server.stop(0)
  }

  @Test
  fun loginAndRefreshOn401_rotatesTokensAndRetriesRequest() = runTest {
    var dashboardCalls = 0
    server.createContext("/api/auth/login") { ex ->
      val body = """{"data":{"ok":true,"accessToken":"acc_1","refreshToken":"ref_1","sessionId":"s_1"}}"""
      ex.sendResponseHeaders(200, body.toByteArray().size.toLong())
      ex.responseBody.use { it.write(body.toByteArray()) }
    }
    server.createContext("/api/auth/refresh") { ex ->
      val req = ex.requestBody.bufferedReader().readText()
      assertTrue(req.contains("ref_1"))
      val body = """{"data":{"userId":"u_1","sessionId":"s_1","accessToken":"acc_2","refreshToken":"ref_2"}}"""
      ex.sendResponseHeaders(200, body.toByteArray().size.toLong())
      ex.responseBody.use { it.write(body.toByteArray()) }
    }
    server.createContext("/api/dashboard") { ex ->
      dashboardCalls += 1
      val auth = ex.requestHeaders.getFirst("Authorization")
      if (auth == "Bearer acc_1") {
        val err = """{"error":{"code":"UNAUTHORIZED","message":"Expired"}}"""
        ex.sendResponseHeaders(401, err.toByteArray().size.toLong())
        ex.responseBody.use { it.write(err.toByteArray()) }
      } else {
        assertEquals("Bearer acc_2", auth)
        val ok = """{"data":{"stats":{"todaySales":150000,"todayInvoices":2}}}"""
        ex.sendResponseHeaders(200, ok.toByteArray().size.toLong())
        ex.responseBody.use { it.write(ok.toByteArray()) }
      }
    }

    api.login("admin@stockflow.local", "admin12345")
    assertEquals("ref_1", tokenStore.refreshToken)

    val dash = api.getDashboard()
    assertEquals(2, dashboardCalls)
    assertEquals(150_000L, dash.stats.todaySales)
    assertEquals("ref_2", tokenStore.refreshToken)
    assertEquals(0, sessionExpiredCalls)
  }

  @Test
  fun createSale_parsesApiErrorsAndSuccess() = runTest {
    server.createContext("/api/auth/login") { ex ->
      val body = """{"data":{"ok":true,"accessToken":"acc_ok","refreshToken":"ref_ok","sessionId":"s_1"}}"""
      ex.sendResponseHeaders(200, body.toByteArray().size.toLong())
      ex.responseBody.use { it.write(body.toByteArray()) }
    }
    server.createContext("/api/sales") { ex ->
      val req = ex.requestBody.bufferedReader().readText()
      if (req.contains("idem_fail")) {
        val err = """{"error":{"code":"INSUFFICIENT_STOCK","message":"Only 1 left"}}"""
        ex.sendResponseHeaders(409, err.toByteArray().size.toLong())
        ex.responseBody.use { it.write(err.toByteArray()) }
      } else {
        val ok = """{"data":{"id":"sale_1","totalPaise":25000,"amountPaidPaise":25000,"amountDuePaise":0,"status":"completed"}}"""
        ex.sendResponseHeaders(201, ok.toByteArray().size.toLong())
        ex.responseBody.use { it.write(ok.toByteArray()) }
      }
    }
    server.createContext("/api/auth/logout") { ex ->
      val ok = """{"data":{"ok":true}}"""
      ex.sendResponseHeaders(200, ok.toByteArray().size.toLong())
      ex.responseBody.use { it.write(ok.toByteArray()) }
    }

    api.login("admin@stockflow.local", "admin12345")

    var caught: ApiException? = null
    try {
      api.createSale(
        CreateSaleRequest(
          locationId = "loc_1",
          lines = listOf(CreateSaleLineRequest("p1", 5.0)),
          idempotencyKey = "idem_fail",
        ),
      )
    } catch (e: ApiException) {
      caught = e
    }
    assertEquals("INSUFFICIENT_STOCK", caught?.code)
    assertEquals("Only 1 left", caught?.message)

    val sale = api.createSale(
      CreateSaleRequest(
        locationId = "loc_1",
        lines = listOf(CreateSaleLineRequest("p1", 1.0)),
        idempotencyKey = "idem_ok",
      ),
    )
    assertEquals("sale_1", sale.id)
    assertEquals(25_000L, sale.totalPaise)

    api.logout()
    assertNull(tokenStore.refreshToken)
  }
}
