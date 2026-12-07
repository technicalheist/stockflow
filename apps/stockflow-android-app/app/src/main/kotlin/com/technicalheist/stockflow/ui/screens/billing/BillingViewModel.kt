package com.technicalheist.stockflow.ui.screens.billing

import com.technicalheist.stockflow.core.model.*
import com.technicalheist.stockflow.core.network.StockFlowApiClient
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import java.util.UUID
import kotlin.math.roundToLong

data class BillingCartLine(
  val product: Product,
  val quantity: Double = 1.0,
  val unitPricePaise: Long = product.sellingPrice,
  val discountPaise: Long = 0L,
) {
  val lineSubtotalEstimatePaise: Long
    get() = (unitPricePaise * quantity).roundToLong() - discountPaise
}

data class BillingUiState(
  val products: List<Product> = emptyList(),
  val customers: List<Customer> = emptyList(),
  val selectedCustomer: Customer? = null,
  val cart: List<BillingCartLine> = emptyList(),
  val searchQuery: String = "",
  val discountInput: String = "",
  val paymentMethod: String = "cash",
  val paymentAmountInput: String = "",
  val paymentReference: String = "",
  val notes: String = "",
  val isLoadingCatalog: Boolean = false,
  val isSubmitting: Boolean = false,
  val error: String? = null,
  val completedSale: Sale? = null,
  val idempotencyKey: String = UUID.randomUUID().toString(),
) {
  val estimatedSubtotalPaise: Long
    get() = cart.sumOf { (it.unitPricePaise * it.quantity).roundToLong() - it.discountPaise }.coerceAtLeast(0L)

  val estimatedTaxPaise: Long
    get() = cart.sumOf { line ->
      val rate = line.product.taxRate?.rate ?: 0.0
      val base = ((line.unitPricePaise * line.quantity).roundToLong() - line.discountPaise).coerceAtLeast(0L)
      (base * rate / 100.0).roundToLong()
    }
}

class BillingStateController {
  private val _state = MutableStateFlow(BillingUiState())
  val state: StateFlow<BillingUiState> = _state.asStateFlow()

  suspend fun loadInitial(api: StockFlowApiClient) {
    _state.update { it.copy(isLoadingCatalog = true, error = null) }
    try {
      val productsRes = api.getProducts(status = "active", pageSize = 50)
      val customersRes = runCatching { api.getCustomers(pageSize = 50) }.getOrNull()
      _state.update {
        it.copy(
          products = productsRes.data,
          customers = customersRes?.data ?: emptyList(),
          isLoadingCatalog = false,
        )
      }
    } catch (e: Throwable) {
      _state.update {
        it.copy(isLoadingCatalog = false, error = e.localizedMessage ?: "Failed to load catalog")
      }
    }
  }

  suspend fun searchProducts(api: StockFlowApiClient, query: String) {
    _state.update { it.copy(searchQuery = query) }
    runCatching {
      api.getProducts(search = query, status = "active", pageSize = 40)
    }.onSuccess { res ->
      _state.update { it.copy(products = res.data) }
    }
  }

  suspend fun lookupBarcodeAndAdd(api: StockFlowApiClient, code: String, locationId: String?) {
    _state.update { it.copy(error = null) }
    try {
      val product = api.getProductByBarcode(code, locationId)
      addToCart(product)
    } catch (_: Throwable) {
      // Fallback: search by SKU/name
      val searchRes = runCatching { api.getProducts(search = code, status = "active", pageSize = 5) }.getOrNull()
      val match = searchRes?.data?.firstOrNull()
      if (match != null) {
        addToCart(match)
      } else {
        _state.update { it.copy(error = "No active product found for code \"$code\"") }
      }
    }
  }

  fun addToCart(product: Product) {
    _state.update { current ->
      val idx = current.cart.indexOfFirst { it.product.id == product.id }
      val nextCart = if (idx >= 0) {
        current.cart.toMutableList().apply {
          val existing = this[idx]
          this[idx] = existing.copy(quantity = existing.quantity + 1.0)
        }
      } else {
        current.cart + BillingCartLine(product = product)
      }
      current.copy(cart = nextCart, error = null)
    }
  }

  fun updateQuantity(productId: String, newQty: Double) {
    _state.update { current ->
      val nextCart = if (newQty <= 0.0) {
        current.cart.filterNot { it.product.id == productId }
      } else {
        current.cart.map { if (it.product.id == productId) it.copy(quantity = newQty) else it }
      }
      current.copy(cart = nextCart)
    }
  }

  fun updateLinePricing(productId: String, unitPricePaise: Long, discountPaise: Long) {
    _state.update { current ->
      current.copy(
        cart = current.cart.map {
          if (it.product.id == productId) {
            it.copy(unitPricePaise = unitPricePaise.coerceAtLeast(0L), discountPaise = discountPaise.coerceAtLeast(0L))
          } else {
            it
          }
        },
      )
    }
  }

  fun selectCustomer(customer: Customer?) = _state.update { it.copy(selectedCustomer = customer) }
  fun addCustomerLocally(customer: Customer) = _state.update {
    it.copy(customers = listOf(customer) + it.customers, selectedCustomer = customer)
  }

  fun setDiscountInput(value: String) = _state.update { it.copy(discountInput = value) }
  fun setPaymentMethod(method: String) = _state.update { it.copy(paymentMethod = method) }
  fun setPaymentAmountInput(value: String) = _state.update { it.copy(paymentAmountInput = value) }
  fun setPaymentReference(value: String) = _state.update { it.copy(paymentReference = value) }
  fun setNotes(value: String) = _state.update { it.copy(notes = value) }
  fun clearError() = _state.update { it.copy(error = null) }
  fun dismissReceipt() = _state.update { it.copy(completedSale = null) }

  suspend fun submitSale(api: StockFlowApiClient, locationId: String, docDiscountPaise: Long, paymentPaise: Long) {
    val snap = _state.value
    if (snap.isSubmitting || snap.cart.isEmpty()) return
    _state.update { it.copy(isSubmitting = true, error = null) }
    try {
      val payments = if (paymentPaise > 0L && snap.paymentMethod != "credit") {
        listOf(
          PaymentInput(
            method = snap.paymentMethod,
            amountPaise = paymentPaise,
            reference = snap.paymentReference.trim().ifBlank { null },
          ),
        )
      } else {
        null
      }

      val sale = api.createSale(
        CreateSaleRequest(
          customerId = snap.selectedCustomer?.id,
          locationId = locationId,
          lines = snap.cart.map {
            CreateSaleLineRequest(
              productId = it.product.id,
              quantity = it.quantity,
              sellingPrice = it.unitPricePaise,
              discountPaise = it.discountPaise,
            )
          },
          discountPaise = docDiscountPaise.coerceAtLeast(0L),
          notes = snap.notes.trim().ifBlank { null },
          payments = payments,
          idempotencyKey = snap.idempotencyKey,
        ),
      )

      _state.update {
        it.copy(
          isSubmitting = false,
          cart = emptyList(),
          discountInput = "",
          paymentAmountInput = "",
          paymentReference = "",
          notes = "",
          completedSale = sale,
          idempotencyKey = UUID.randomUUID().toString(),
        )
      }
    } catch (e: Throwable) {
      _state.update {
        it.copy(
          isSubmitting = false,
          error = e.message ?: "Failed to complete sale",
        )
      }
    }
  }
}
