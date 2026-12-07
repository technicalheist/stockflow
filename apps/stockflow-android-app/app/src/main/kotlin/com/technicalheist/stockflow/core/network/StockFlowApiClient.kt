package com.technicalheist.stockflow.core.network

import com.technicalheist.stockflow.core.model.*
import com.technicalheist.stockflow.core.storage.TokenStore
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import kotlinx.serialization.KSerializer
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import kotlinx.serialization.serializer
import okhttp3.Cookie
import okhttp3.CookieJar
import okhttp3.HttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.File
import java.io.IOException
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.TimeUnit

class ApiException(
  val statusCode: Int,
  val code: String,
  override val message: String,
) : Exception(message)

/**
 * Single-source-of-truth client for apps/api.
 * - Sends Authorization: Bearer <accessToken> (accessToken kept strictly in memory).
 * - Persists only refreshToken in EncryptedSharedPreferences.
 * - Uses single-flight Mutex refresh on 401 and retries once.
 * - Maintains an in-memory CookieJar so POST /auth/logout clears server sessions cleanly too.
 */
class StockFlowApiClient(
  private val prefs: TokenStore,
  private val onSessionExpired: () -> Unit = {},
) {
  val json = Json {
    ignoreUnknownKeys = true
    coerceInputValues = true
    encodeDefaults = true
    isLenient = true
  }

  private val jsonMediaType = "application/json; charset=utf-8".toMediaType()
  private val refreshMutex = Mutex()

  @Volatile
  private var accessToken: String? = null

  private val cookieStore = ConcurrentHashMap<String, MutableList<Cookie>>()
  private val inMemoryCookieJar = object : CookieJar {
    override fun saveFromResponse(url: HttpUrl, cookies: List<Cookie>) {
      val list = cookieStore.getOrPut(url.host) { mutableListOf() }
      synchronized(list) {
        cookies.forEach { cookie ->
          list.removeAll { it.name == cookie.name }
          if (cookie.expiresAt > System.currentTimeMillis()) {
            list.add(cookie)
          }
        }
      }
    }

    override fun loadForRequest(url: HttpUrl): List<Cookie> {
      val list = cookieStore[url.host] ?: return emptyList()
      val now = System.currentTimeMillis()
      return synchronized(list) {
        list.removeAll { it.expiresAt <= now }
        list.toList()
      }
    }
  }

  private val client: OkHttpClient = OkHttpClient.Builder()
    .cookieJar(inMemoryCookieJar)
    .connectTimeout(20, TimeUnit.SECONDS)
    .readTimeout(30, TimeUnit.SECONDS)
    .writeTimeout(30, TimeUnit.SECONDS)
    .build()

  fun hasStoredRefreshToken(): Boolean = !prefs.refreshToken.isNullOrBlank()

  fun clearLocalSession() {
    accessToken = null
    prefs.clearSession()
    cookieStore.clear()
  }

  // -------------------------------------------------------------------------
  // Auth
  // -------------------------------------------------------------------------

  suspend fun login(email: String, password: String): LoginResponseData {
    val body = json.encodeToString(LoginRequest(email.trim(), password))
    val res = executeRaw("POST", "/auth/login", body, authRequired = false, allowRefresh = false)
    val parsed = decode(res, ApiDataResponse.serializer(LoginResponseData.serializer())).data
    accessToken = parsed.accessToken
    prefs.refreshToken = parsed.refreshToken
    return parsed
  }

  suspend fun register(name: String, email: String, password: String, businessName: String): RegisterResponseData {
    val body = json.encodeToString(RegisterRequest(name.trim(), email.trim(), password, businessName.trim()))
    val res = executeRaw("POST", "/auth/register", body, authRequired = false, allowRefresh = false)
    return decode(res, ApiDataResponse.serializer(RegisterResponseData.serializer())).data
  }

  suspend fun refreshSession(): Boolean = refreshMutex.withLock {
    val storedRefresh = prefs.refreshToken
    return@withLock try {
      val body = if (!storedRefresh.isNullOrBlank()) {
        json.encodeToString(RefreshRequest(storedRefresh))
      } else {
        "{}"
      }
      val res = executeRaw("POST", "/auth/refresh", body, authRequired = false, allowRefresh = false)
      val parsed = decode(res, ApiDataResponse.serializer(RefreshResponseData.serializer())).data
      accessToken = parsed.accessToken
      prefs.refreshToken = parsed.refreshToken
      true
    } catch (_: Throwable) {
      clearLocalSession()
      false
    }
  }

  suspend fun logout() {
    runCatching {
      executeRaw("POST", "/auth/logout", "{}", authRequired = true, allowRefresh = false)
    }
    clearLocalSession()
  }

  suspend fun me(): MeUser {
    if (accessToken == null && hasStoredRefreshToken()) {
      if (!refreshSession()) throw ApiException(401, "UNAUTHORIZED", "Session expired")
    }
    return getData("/auth/me")
  }

  suspend fun changePassword(currentPassword: String, newPassword: String) {
    postData<ChangePasswordRequest, OkResponse>("/auth/change-password", ChangePasswordRequest(currentPassword, newPassword))
  }

  // -------------------------------------------------------------------------
  // Dashboard
  // -------------------------------------------------------------------------

  suspend fun getDashboard(): DashboardData = getData("/dashboard")

  // -------------------------------------------------------------------------
  // Sales & Invoices
  // -------------------------------------------------------------------------

  suspend fun getSales(
    search: String = "",
    status: String = "",
    customerId: String = "",
    page: Int = 1,
    pageSize: Int = 30,
  ): PaginatedResponse<Sale> = getPaginated(
    "/sales",
    mapOf("search" to search, "status" to status, "customerId" to customerId, "page" to page.toString(), "pageSize" to pageSize.toString()),
  )

  suspend fun getSale(id: String): Sale = getData("/sales/$id")

  suspend fun createSale(request: CreateSaleRequest): Sale = postData("/sales", request)

  suspend fun addSalePayment(saleId: String, payment: PaymentInput): Sale =
    postData("/sales/$saleId/payments", payment)

  suspend fun cancelSale(saleId: String, reason: String) {
    postDataRaw("/sales/$saleId/cancel", CancelReasonRequest(reason))
  }

  // -------------------------------------------------------------------------
  // Purchases
  // -------------------------------------------------------------------------

  suspend fun getPurchases(
    search: String = "",
    status: String = "",
    supplierId: String = "",
    page: Int = 1,
    pageSize: Int = 30,
  ): PaginatedResponse<Purchase> = getPaginated(
    "/purchases",
    mapOf("search" to search, "status" to status, "supplierId" to supplierId, "page" to page.toString(), "pageSize" to pageSize.toString()),
  )

  suspend fun getPurchase(id: String): Purchase = getData("/purchases/$id")

  suspend fun createPurchase(request: CreatePurchaseRequest): Purchase = postData("/purchases", request)

  suspend fun addPurchasePayment(purchaseId: String, payment: PaymentInput): Purchase =
    postData("/purchases/$purchaseId/payments", payment)

  suspend fun cancelPurchase(purchaseId: String, reason: String) {
    postDataRaw("/purchases/$purchaseId/cancel", CancelReasonRequest(reason))
  }

  // -------------------------------------------------------------------------
  // Returns
  // -------------------------------------------------------------------------

  suspend fun getSalesReturns(): List<SalesReturn> = getData("/returns/sales")

  suspend fun createSalesReturn(request: CreateSalesReturnRequest): SalesReturn =
    postData("/returns/sales", request)

  suspend fun getPurchaseReturns(): List<PurchaseReturn> = getData("/returns/purchases")

  suspend fun createPurchaseReturn(request: CreatePurchaseReturnRequest): PurchaseReturn =
    postData("/returns/purchases", request)

  // -------------------------------------------------------------------------
  // Catalog & Master Data
  // -------------------------------------------------------------------------

  suspend fun getProducts(
    search: String = "",
    status: String = "all",
    categoryId: String = "",
    brandId: String = "",
    page: Int = 1,
    pageSize: Int = 40,
  ): PaginatedResponse<Product> = getPaginated(
    "/catalog/products",
    mapOf(
      "search" to search,
      "status" to status,
      "categoryId" to categoryId,
      "brandId" to brandId,
      "page" to page.toString(),
      "pageSize" to pageSize.toString(),
    ),
  )

  suspend fun getProduct(id: String): Product = getData("/catalog/products/$id")

  suspend fun getProductByBarcode(barcode: String, locationId: String? = null): Product =
    getData("/catalog/products/barcode/${barcode.trim()}", mapOf("locationId" to (locationId ?: "")))

  suspend fun createProduct(request: ProductCreateRequest): Product =
    postData("/catalog/products", request)

  suspend fun updateProduct(id: String, request: ProductUpdateRequest): Product =
    patchData("/catalog/products/$id", request)

  suspend fun toggleProductActive(id: String, activate: Boolean): Product =
    postDataRaw("/catalog/products/$id/${if (activate) "activate" else "deactivate"}", OkResponse())
      .let { decode(it, ApiDataResponse.serializer(Product.serializer())).data }

  suspend fun bulkUpdatePrice(request: BulkPriceRequest) {
    postDataRaw("/catalog/products/bulk-price", request)
  }

  suspend fun getCategories(): List<Category> = getData("/catalog/categories")
  suspend fun createCategory(name: String): Category = postData("/catalog/categories", NameOnlyRequest(name))
  suspend fun deleteCategory(id: String) = delete("/catalog/categories/$id")

  suspend fun getBrands(): List<Brand> = getData("/catalog/brands")
  suspend fun createBrand(name: String): Brand = postData("/catalog/brands", NameOnlyRequest(name))
  suspend fun deleteBrand(id: String) = delete("/catalog/brands/$id")

  suspend fun getUnits(): List<UnitItem> = getData("/catalog/units")
  suspend fun createUnit(name: String, shortName: String): UnitItem =
    postData("/catalog/units", UnitCreateRequest(name, shortName))
  suspend fun deleteUnit(id: String) = delete("/catalog/units/$id")

  suspend fun getTaxRates(): List<TaxRate> = getData("/catalog/tax-rates")
  suspend fun createTaxRate(name: String, rate: Double, type: String, isDefault: Boolean): TaxRate =
    postData("/catalog/tax-rates", TaxRateCreateRequest(name, rate, type, isDefault))
  suspend fun deleteTaxRate(id: String) = delete("/catalog/tax-rates/$id")

  // -------------------------------------------------------------------------
  // Inventory
  // -------------------------------------------------------------------------

  suspend fun getInventoryStock(
    locationId: String = "",
    status: String = "all",
    search: String = "",
    page: Int = 1,
    pageSize: Int = 50,
  ): InventoryStockResponse {
    val raw = executeRaw(
      "GET",
      buildUrl(
        "/inventory/stock",
        mapOf(
          "locationId" to locationId,
          "status" to status,
          "search" to search,
          "page" to page.toString(),
          "pageSize" to pageSize.toString(),
        ),
      ),
    )
    return decode(raw, InventoryStockResponse.serializer())
  }

  suspend fun getInventoryMovements(
    productId: String = "",
    locationId: String = "",
    type: String = "",
    page: Int = 1,
    pageSize: Int = 40,
  ): PaginatedResponse<InventoryMovement> = getPaginated(
    "/inventory/movements",
    mapOf(
      "productId" to productId,
      "locationId" to locationId,
      "type" to type,
      "page" to page.toString(),
      "pageSize" to pageSize.toString(),
    ),
  )

  suspend fun createAdjustment(request: StockAdjustmentRequest) {
    postDataRaw("/inventory/adjustments", request)
  }

  suspend fun recordOpeningStock(request: OpeningStockRequest) {
    postDataRaw("/inventory/opening-stock", request)
  }

  suspend fun getTransfers(): List<StockTransfer> = getData("/inventory/transfers")

  suspend fun createTransfer(request: StockTransferCreateRequest): StockTransfer =
    postData("/inventory/transfers", request)

  suspend fun receiveTransfer(id: String): StockTransfer =
    postDataRaw("/inventory/transfers/$id/receive", OkResponse())
      .let { decode(it, ApiDataResponse.serializer(StockTransfer.serializer())).data }

  suspend fun cancelTransfer(id: String, reason: String) {
    postDataRaw("/inventory/transfers/$id/cancel", CancelReasonRequest(reason))
  }

  // -------------------------------------------------------------------------
  // Contacts
  // -------------------------------------------------------------------------

  suspend fun getCustomers(search: String = "", page: Int = 1, pageSize: Int = 40): PaginatedResponse<Customer> =
    getPaginated("/contacts/customers", mapOf("search" to search, "page" to page.toString(), "pageSize" to pageSize.toString()))

  suspend fun getCustomerProfile(id: String): CustomerProfile = getData("/contacts/customers/$id")

  suspend fun createCustomer(request: CustomerCreateRequest): Customer =
    postData("/contacts/customers", request)

  suspend fun updateCustomer(id: String, request: CustomerCreateRequest): Customer =
    patchData("/contacts/customers/$id", request)

  suspend fun getSuppliers(search: String = "", page: Int = 1, pageSize: Int = 40): PaginatedResponse<Supplier> =
    getPaginated("/contacts/suppliers", mapOf("search" to search, "page" to page.toString(), "pageSize" to pageSize.toString()))

  suspend fun getSupplierProfile(id: String): SupplierProfile = getData("/contacts/suppliers/$id")

  suspend fun createSupplier(request: SupplierCreateRequest): Supplier =
    postData("/contacts/suppliers", request)

  suspend fun updateSupplier(id: String, request: SupplierCreateRequest): Supplier =
    patchData("/contacts/suppliers/$id", request)

  // -------------------------------------------------------------------------
  // Reports
  // -------------------------------------------------------------------------

  suspend fun getSalesSummary(from: String = "", to: String = ""): ReportSalesSummary =
    getData("/reports/sales/summary", mapOf("from" to from, "to" to to))

  suspend fun getPurchasesSummary(from: String = "", to: String = ""): ReportPurchasesSummary =
    getData("/reports/purchases/summary", mapOf("from" to from, "to" to to))

  suspend fun getProfitReport(from: String = "", to: String = ""): ReportProfit =
    getData("/reports/business/profit", mapOf("from" to from, "to" to to))

  suspend fun getTaxReport(from: String = "", to: String = ""): ReportTax =
    getData("/reports/business/tax", mapOf("from" to from, "to" to to))

  suspend fun getReturnsSummary(from: String = "", to: String = ""): ReportReturnsSummary =
    getData("/reports/returns/summary", mapOf("from" to from, "to" to to))

  suspend fun getInventoryReport(): InventoryReportResponse {
    val raw = executeRaw("GET", "/reports/inventory/stock")
    return decode(raw, InventoryReportResponse.serializer())
  }

  suspend fun getCustomerDues(): DuesResponse {
    val raw = executeRaw("GET", "/reports/dues/customers")
    return decode(raw, DuesResponse.serializer())
  }

  suspend fun getSupplierDues(): DuesResponse {
    val raw = executeRaw("GET", "/reports/dues/suppliers")
    return decode(raw, DuesResponse.serializer())
  }

  // -------------------------------------------------------------------------
  // Business, Settings, Users, Audit, Notifications & Notes
  // -------------------------------------------------------------------------

  suspend fun getBusiness(): Business = getData("/business")
  suspend fun updateBusiness(request: BusinessUpdateRequest): Business = patchData("/business", request)

  suspend fun getBusinessSettings(): BusinessSettings = getData("/business/settings")
  suspend fun updateBusinessSettings(request: BusinessSettingsUpdateRequest): BusinessSettings =
    patchData("/business/settings", request)

  suspend fun getLocations(): List<Location> = getData("/business/locations")
  suspend fun createLocation(request: LocationCreateRequest): Location = postData("/business/locations", request)
  suspend fun updateLocation(id: String, request: LocationUpdateRequest): Location =
    patchData("/business/locations/$id", request)

  suspend fun getFeatures(): List<FeatureFlag> = getData("/business/features")
  suspend fun updateFeature(key: String, enabled: Boolean): FeatureFlag =
    patchData("/business/features/$key", FeatureToggleRequest(enabled))

  suspend fun getSystemSettings(): SystemSettings = getData("/business/system-settings")
  suspend fun updateSystemSettings(publicRegistration: Boolean) {
    patchData<SystemSettings, OkResponse>("/business/system-settings", SystemSettings(publicRegistration))
  }

  suspend fun getEmailNotifications(): List<EmailNotificationSetting> = getData("/business/email-notifications")
  suspend fun updateEmailNotification(feature: String, enabled: Boolean?, email: String?): EmailNotificationSetting =
    patchData("/business/email-notifications/$feature", EmailNotificationUpdateRequest(enabled, email))

  suspend fun downloadExport(format: String, scope: String, targetFile: File): File = withContext(Dispatchers.IO) {
    val path = "/business/export/$format?scope=$scope"
    val fullUrl = "${prefs.apiBaseUrl}$path"
    val request = Request.Builder()
      .url(fullUrl)
      .apply { accessToken?.let { header("Authorization", "Bearer $it") } }
      .get()
      .build()
    client.newCall(request).execute().use { response ->
      if (response.code == 401 && refreshSession()) {
        val retryReq = Request.Builder()
          .url(fullUrl)
          .apply { accessToken?.let { header("Authorization", "Bearer $it") } }
          .get()
          .build()
        client.newCall(retryReq).execute().use { retryRes ->
          if (!retryRes.isSuccessful) throw ApiException(retryRes.code, "EXPORT_FAILED", retryRes.message)
          targetFile.parentFile?.mkdirs()
          targetFile.writeBytes(retryRes.body?.bytes() ?: ByteArray(0))
          return@withContext targetFile
        }
      }
      if (!response.isSuccessful) throw ApiException(response.code, "EXPORT_FAILED", response.message)
      targetFile.parentFile?.mkdirs()
      targetFile.writeBytes(response.body?.bytes() ?: ByteArray(0))
      targetFile
    }
  }

  suspend fun getUsers(): List<UserItem> = getData("/users")
  suspend fun createUser(request: CreateUserRequest) {
    postDataRaw("/users", request)
  }
  suspend fun updateUser(id: String, request: UpdateUserRequest) {
    patchDataRaw("/users/$id", request)
  }

  suspend fun getRoles(): List<RoleSummary> = getData("/users/roles")
  suspend fun createRole(request: CreateRoleRequest): RoleSummary = postData("/users/roles", request)
  suspend fun updateRole(id: String, request: UpdateRoleRequest): RoleSummary = patchData("/users/roles/$id", request)

  suspend fun getAuditEvents(search: String = "", page: Int = 1, pageSize: Int = 40): PaginatedResponse<AuditEvent> =
    getPaginated("/audit", mapOf("search" to search, "page" to page.toString(), "pageSize" to pageSize.toString()))

  suspend fun getNotifications(unreadOnly: Boolean = false, page: Int = 1, pageSize: Int = 40): NotificationsResponse {
    val raw = executeRaw(
      "GET",
      buildUrl(
        "/notifications",
        mapOf(
          "unreadOnly" to (if (unreadOnly) "true" else ""),
          "page" to page.toString(),
          "pageSize" to pageSize.toString(),
        ),
      ),
    )
    return decode(raw, NotificationsResponse.serializer())
  }

  suspend fun markNotificationRead(id: String) {
    postDataRaw("/notifications/$id/read", OkResponse())
  }

  suspend fun markAllNotificationsRead() {
    postDataRaw("/notifications/read-all", OkResponse())
  }

  suspend fun getNotes(): List<NoteItem> = getData("/notes")
  suspend fun createNote(title: String, content: String, pinned: Boolean): NoteItem =
    postData("/notes", NoteUpsertRequest(title = title, content = content, pinned = pinned))
  suspend fun updateNote(id: String, title: String?, content: String?, pinned: Boolean?): NoteItem =
    patchData("/notes/$id", NoteUpsertRequest(title = title, content = content, pinned = pinned))
  suspend fun deleteNote(id: String) = delete("/notes/$id")

  // -------------------------------------------------------------------------
  // Generic HTTP Helpers
  // -------------------------------------------------------------------------

  private suspend inline fun <reified T> getData(
    path: String,
    query: Map<String, String> = emptyMap(),
  ): T {
    val raw = executeRaw("GET", buildUrl(path, query))
    return decode(raw, ApiDataResponse.serializer(serializer<T>())).data
  }

  private suspend inline fun <reified T> getPaginated(
    path: String,
    query: Map<String, String> = emptyMap(),
  ): PaginatedResponse<T> {
    val raw = executeRaw("GET", buildUrl(path, query))
    return decode(raw, PaginatedResponse.serializer(serializer<T>()))
  }

  private suspend inline fun <reified Req, reified Res> postData(path: String, body: Req): Res {
    val raw = executeRaw("POST", path, json.encodeToString(body))
    return decode(raw, ApiDataResponse.serializer(serializer<Res>())).data
  }

  private suspend inline fun <reified Req> postDataRaw(path: String, body: Req): String =
    executeRaw("POST", path, json.encodeToString(body))

  private suspend inline fun <reified Req, reified Res> patchData(path: String, body: Req): Res {
    val raw = executeRaw("PATCH", path, json.encodeToString(body))
    return decode(raw, ApiDataResponse.serializer(serializer<Res>())).data
  }

  private suspend inline fun <reified Req> patchDataRaw(path: String, body: Req): String =
    executeRaw("PATCH", path, json.encodeToString(body))

  private suspend fun delete(path: String) {
    executeRaw("DELETE", path)
  }

  private fun buildUrl(path: String, query: Map<String, String>): String {
    val base = "${prefs.apiBaseUrl}$path".toHttpUrlOrNull() ?: return "$path"
    val builder = base.newBuilder()
    query.forEach { (k, v) ->
      if (v.isNotBlank()) builder.addQueryParameter(k, v)
    }
    return builder.build().toString().removePrefix(prefs.apiBaseUrl)
  }

  private fun <T> decode(raw: String, serializer: KSerializer<T>): T {
    return json.decodeFromString(serializer, raw)
  }

  private suspend fun executeRaw(
    method: String,
    path: String,
    jsonBody: String? = null,
    authRequired: Boolean = true,
    allowRefresh: Boolean = true,
  ): String = withContext(Dispatchers.IO) {
    val fullUrl = if (path.startsWith("http")) path else "${prefs.apiBaseUrl}$path"
    val body = jsonBody?.toRequestBody(jsonMediaType)
      ?: if (method == "POST" || method == "PATCH") "{}".toRequestBody(jsonMediaType) else null

    val reqBuilder = Request.Builder()
      .url(fullUrl)
      .method(method, body)
      .header("Accept", "application/json")
    if (authRequired) {
      accessToken?.let { reqBuilder.header("Authorization", "Bearer $it") }
    }

    val response = try {
      client.newCall(reqBuilder.build()).execute()
    } catch (e: IOException) {
      throw ApiException(0, "NETWORK_ERROR", e.localizedMessage ?: "Network unavailable")
    }

    val responseText = response.use { res ->
      val text = res.body?.string().orEmpty()
      if (res.code == 401 && allowRefresh && !path.startsWith("/auth/")) {
        null to res.code
      } else if (!res.isSuccessful) {
        throw parseError(res.code, text, res.message)
      } else {
        text to res.code
      }
    }

    if (responseText.first != null) {
      return@withContext responseText.first!!
    }

    // Attempt single-flight refresh and retry once
    val refreshed = refreshSession()
    if (!refreshed) {
      onSessionExpired()
      throw ApiException(401, "UNAUTHORIZED", "Session expired. Please sign in again.")
    }

    val retryReq = Request.Builder()
      .url(fullUrl)
      .method(method, body)
      .header("Accept", "application/json")
      .apply { accessToken?.let { header("Authorization", "Bearer $it") } }
      .build()

    val retryResponse = try {
      client.newCall(retryReq).execute()
    } catch (e: IOException) {
      throw ApiException(0, "NETWORK_ERROR", e.localizedMessage ?: "Network unavailable")
    }

    retryResponse.use { res ->
      val text = res.body?.string().orEmpty()
      if (!res.isSuccessful) {
        if (res.code == 401) {
          clearLocalSession()
          onSessionExpired()
        }
        throw parseError(res.code, text, res.message)
      }
      return@withContext text
    }
  }

  private fun parseError(status: Int, body: String, fallback: String): ApiException {
    val envelope = runCatching { json.decodeFromString(ApiErrorEnvelope.serializer(), body) }.getOrNull()
    val err = envelope?.error
    return ApiException(
      statusCode = status,
      code = err?.code ?: "HTTP_$status",
      message = err?.message ?: fallback.ifBlank { "Request failed ($status)" },
    )
  }
}
