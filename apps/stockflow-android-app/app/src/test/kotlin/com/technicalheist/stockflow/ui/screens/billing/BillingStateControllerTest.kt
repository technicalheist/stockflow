package com.technicalheist.stockflow.ui.screens.billing

import com.technicalheist.stockflow.core.model.Customer
import com.technicalheist.stockflow.core.model.Product
import com.technicalheist.stockflow.core.model.TaxRate
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class BillingStateControllerTest {
  private fun sampleProduct(id: String = "p1", price: Long = 10_000L, tax: Double = 18.0) = Product(
    id = id,
    name = "Widget",
    sku = "W-1",
    sellingPrice = price,
    purchasePrice = 5_000L,
    taxRate = TaxRate(id = "t1", name = "GST 18%", rate = tax),
  )

  @Test
  fun addToCart_incrementsAndUpdatesEstimates() {
    val controller = BillingStateController()
    val product = sampleProduct()

    controller.addToCart(product)
    controller.addToCart(product)

    val state = controller.state.value
    assertEquals(1, state.cart.size)
    assertEquals(2.0, state.cart[0].quantity, 0.001)
    assertEquals(20_000L, state.estimatedSubtotalPaise)
    assertEquals(3_600L, state.estimatedTaxPaise)
  }

  @Test
  fun updateLinePricing_updatesSubtotalAndTaxEstimate() {
    val controller = BillingStateController()
    val product = sampleProduct(price = 20_000L, tax = 10.0)
    controller.addToCart(product)
    controller.updateLinePricing(product.id, unitPricePaise = 25_000L, discountPaise = 5_000L)

    val state = controller.state.value
    assertEquals(20_000L, state.estimatedSubtotalPaise)
    assertEquals(2_000L, state.estimatedTaxPaise)
  }

  @Test
  fun customerAndPaymentControls_updateStateCleanly() {
    val controller = BillingStateController()
    val customer = Customer(id = "c1", name = "Acme Retail")
    controller.addCustomerLocally(customer)
    controller.setPaymentMethod("upi")
    controller.setPaymentReference("UTR123")
    controller.setDiscountInput("50")

    val state = controller.state.value
    assertEquals("c1", state.selectedCustomer?.id)
    assertEquals("upi", state.paymentMethod)
    assertEquals("UTR123", state.paymentReference)
    assertEquals("50", state.discountInput)

    controller.selectCustomer(null)
    assertNull(controller.state.value.selectedCustomer)
  }

  @Test
  fun updateQuantityToZero_removesCartLine() {
    val controller = BillingStateController()
    val product = sampleProduct()
    controller.addToCart(product)
    controller.updateQuantity(product.id, 0.0)
    assertTrue(controller.state.value.cart.isEmpty())
  }
}
