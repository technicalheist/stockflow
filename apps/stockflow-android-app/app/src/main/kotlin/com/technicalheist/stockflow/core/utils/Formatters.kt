package com.technicalheist.stockflow.core.utils

import com.technicalheist.stockflow.core.constants.StockFlowConstants
import java.text.NumberFormat
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.math.abs
import kotlin.math.roundToLong

object Formatters {
  private val inrLocale = Locale.Builder().setLanguage("en").setRegion("IN").build()

  private val dateFormatter = DateTimeFormatter.ofPattern("dd MMM yyyy", inrLocale)
    .withZone(ZoneId.systemDefault())

  private val dateTimeFormatter = DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a", inrLocale)
    .withZone(ZoneId.systemDefault())

  /** Formats integer paise as Indian Rupees (e.g. ₹1,24,500.00). */
  fun formatPaise(paise: Long): String {
    val absPaise = abs(paise)
    val whole = absPaise / 100L
    val frac = absPaise % 100L
    val groupedWhole = formatIndianGrouping(whole)
    val formatted = "₹$groupedWhole.${frac.toString().padStart(2, '0')}"
    return if (paise < 0) "-$formatted" else formatted
  }

  private fun formatIndianGrouping(value: Long): String {
    val raw = value.toString()
    if (raw.length <= 3) return raw
    val lastThree = raw.takeLast(3)
    val rest = raw.dropLast(3)
    val sb = StringBuilder()
    var i = rest.length
    while (i > 0) {
      val start = (i - 2).coerceAtLeast(0)
      if (sb.isNotEmpty()) sb.insert(0, ',')
      sb.insert(0, rest.substring(start, i))
      i = start
    }
    return "$sb,$lastThree"
  }

  /** Converts user rupee decimal input (e.g. "125.50") to integer paise. */
  fun rupeesInputToPaise(input: String): Long? {
    val cleaned = input.trim().replace(",", "")
    if (cleaned.isEmpty()) return null
    val value = cleaned.toDoubleOrNull() ?: return null
    if (!value.isFinite() || value < 0.0) return null
    return (value * StockFlowConstants.PAISE_PER_RUPEE).roundToLong()
  }

  /** Converts signed user rupee decimal input (e.g. "-500.00") to integer paise. */
  fun signedRupeesInputToPaise(input: String): Long? {
    val cleaned = input.trim().replace(",", "")
    if (cleaned.isEmpty()) return null
    val value = cleaned.toDoubleOrNull() ?: return null
    if (!value.isFinite()) return null
    return (value * StockFlowConstants.PAISE_PER_RUPEE).roundToLong()
  }

  /** Formats paise for editable numeric text fields (e.g. "125.50"). */
  fun paiseToEditableRupees(paise: Long): String {
    return String.format(Locale.US, "%.2f", paise / 100.0)
  }

  /** Formats API micro-unit quantity (×10,000) to human-readable string. */
  fun formatMicroQty(microUnits: Long, unitShortName: String? = null): String {
    val dec = microUnits / StockFlowConstants.QUANTITY_SCALE.toDouble()
    val nf = NumberFormat.getNumberInstance(inrLocale).apply {
      minimumFractionDigits = 0
      maximumFractionDigits = 2
    }
    val text = nf.format(dec)
    return if (unitShortName.isNullOrBlank()) text else "$text $unitShortName"
  }

  /** Converts micro-units to decimal Double for display estimates. */
  fun microQtyToDecimal(microUnits: Long): Double =
    microUnits / StockFlowConstants.QUANTITY_SCALE.toDouble()

  /** Formats ISO-8601 UTC timestamp to local date string. */
  fun formatDate(iso: String?): String {
    if (iso.isNullOrBlank()) return "—"
    return runCatching { dateFormatter.format(Instant.parse(iso)) }.getOrElse { iso.take(10) }
  }

  /** Formats ISO-8601 UTC timestamp to local date & time string. */
  fun formatDateTime(iso: String?): String {
    if (iso.isNullOrBlank()) return "—"
    return runCatching { dateTimeFormatter.format(Instant.parse(iso)) }.getOrElse { iso.take(16) }
  }

  fun formatMethodLabel(method: String): String =
    StockFlowConstants.PAYMENT_METHOD_LABELS[method]
      ?: method.replace('_', ' ').replaceFirstChar { it.uppercase() }

  fun formatStatusLabel(status: String): String =
    status.replace('_', ' ').split(' ').joinToString(" ") { part ->
      part.replaceFirstChar { it.uppercase() }
    }
}
