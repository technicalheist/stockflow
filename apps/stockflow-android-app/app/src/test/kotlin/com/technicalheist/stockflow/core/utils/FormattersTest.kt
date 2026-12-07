package com.technicalheist.stockflow.core.utils

import com.technicalheist.stockflow.core.constants.StockFlowConstants
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class FormattersTest {

  @Test
  fun formatPaise_formatsInrWithIndianGrouping() {
    assertEquals("₹0.00", Formatters.formatPaise(0L))
    assertEquals("₹100.00", Formatters.formatPaise(10_000L))
    assertEquals("₹1,24,500.50", Formatters.formatPaise(12_450_050L))
    assertEquals("₹1,00,00,000.00", Formatters.formatPaise(1_000_000_000L))
    assertEquals("-₹50.25", Formatters.formatPaise(-5_025L))
  }

  @Test
  fun rupeesInputToPaise_parsesValidAndRejectsInvalid() {
    assertEquals(10_000L, Formatters.rupeesInputToPaise("100"))
    assertEquals(12_550L, Formatters.rupeesInputToPaise("125.50"))
    assertEquals(100_000L, Formatters.rupeesInputToPaise("1,000"))
    assertNull(Formatters.rupeesInputToPaise(""))
    assertNull(Formatters.rupeesInputToPaise("-10"))
    assertNull(Formatters.rupeesInputToPaise("abc"))
  }

  @Test
  fun signedRupeesAndEditableRupees_roundTrip() {
    assertEquals(-50_000L, Formatters.signedRupeesInputToPaise("-500"))
    assertEquals("125.50", Formatters.paiseToEditableRupees(12_550L))
  }

  @Test
  fun formatMicroQty_scalesByTenThousand() {
    assertEquals("1", Formatters.formatMicroQty(1L * StockFlowConstants.QUANTITY_SCALE))
    assertEquals("2.5 pcs", Formatters.formatMicroQty(25_000L, "pcs"))
    assertEquals("0", Formatters.formatMicroQty(0L))
    assertEquals(1.5, Formatters.microQtyToDecimal(15_000L), 0.0001)
  }

  @Test
  fun formatLabelsAndDates_handleEdgeCases() {
    assertEquals("UPI", Formatters.formatMethodLabel("upi"))
    assertEquals("Bank Transfer", Formatters.formatMethodLabel("bank_transfer"))
    assertEquals("Out Of Stock", Formatters.formatStatusLabel("out_of_stock"))
    assertEquals("—", Formatters.formatDate(null))
    assertEquals("—", Formatters.formatDateTime(""))
    assertTrue(Formatters.formatDate("2026-12-06T10:15:00Z").contains("2026"))
  }
}
