package com.technicalheist.stockflow.core.pdf

import android.content.Context
import android.content.Intent
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import androidx.core.content.FileProvider
import com.technicalheist.stockflow.core.model.Business
import com.technicalheist.stockflow.core.model.Sale
import com.technicalheist.stockflow.core.utils.Formatters
import java.io.File
import java.io.FileOutputStream

object InvoicePdfGenerator {
  private const val PAGE_WIDTH = 595 // A4 points at 72 dpi
  private const val PAGE_HEIGHT = 842
  private const val MARGIN = 36f

  fun generateAndShare(context: Context, sale: Sale, business: Business?) {
    val file = generatePdf(context, sale, business)
    shareFile(context, file, "application/pdf", "Invoice ${sale.invoice?.number ?: sale.id}")
  }

  fun shareFile(context: Context, file: File, mimeType: String, title: String) {
    val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
    val intent = Intent(Intent.ACTION_SEND).apply {
      type = mimeType
      putExtra(Intent.EXTRA_STREAM, uri)
      putExtra(Intent.EXTRA_SUBJECT, title)
      addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    }
    context.startActivity(Intent.createChooser(intent, title))
  }

  fun generatePdf(context: Context, sale: Sale, business: Business?): File {
    val dir = File(context.cacheDir, "invoices").apply { mkdirs() }
    val safeName = (sale.invoice?.number ?: sale.id).replace(Regex("[^A-Za-z0-9_-]"), "_")
    val outFile = File(dir, "$safeName.pdf")

    val doc = PdfDocument()
    var pageNum = 1
    var page = doc.startPage(PdfDocument.PageInfo.Builder(PAGE_WIDTH, PAGE_HEIGHT, pageNum).create())
    var canvas = page.canvas

    val titlePaint = Paint().apply {
      color = Color.parseColor("#0F172A")
      textSize = 18f
      typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
    }
    val headerPaint = Paint().apply {
      color = Color.parseColor("#2563EB")
      textSize = 13f
      typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
    }
    val boldPaint = Paint().apply {
      color = Color.parseColor("#0F172A")
      textSize = 10f
      typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
    }
    val bodyPaint = Paint().apply {
      color = Color.parseColor("#334155")
      textSize = 10f
    }
    val mutedPaint = Paint().apply {
      color = Color.parseColor("#64748B")
      textSize = 9f
    }
    val linePaint = Paint().apply {
      color = Color.parseColor("#CBD5E1")
      strokeWidth = 1f
    }

    var y = MARGIN + 10f

    // Header
    canvas.drawText(business?.name ?: "StockFlow", MARGIN, y, titlePaint)
    val invNum = sale.invoice?.number ?: "SALE-${sale.id.takeLast(6)}"
    val rightX = PAGE_WIDTH - MARGIN
    val invWidth = headerPaint.measureText("TAX INVOICE $invNum")
    canvas.drawText("TAX INVOICE $invNum", rightX - invWidth, y, headerPaint)
    y += 16f

    business?.address?.takeIf { it.isNotBlank() }?.let {
      canvas.drawText(it, MARGIN, y, mutedPaint)
      y += 12f
    }
    val bizContact = listOfNotNull(
      business?.phone?.takeIf { it.isNotBlank() }?.let { "Ph: $it" },
      business?.gstin?.takeIf { it.isNotBlank() }?.let { "GSTIN: $it" },
    ).joinToString("  •  ")
    if (bizContact.isNotBlank()) {
      canvas.drawText(bizContact, MARGIN, y, mutedPaint)
      y += 12f
    }

    canvas.drawText("Date: ${Formatters.formatDateTime(sale.invoice?.issuedAt ?: sale.createdAt)}", MARGIN, y, mutedPaint)
    sale.location?.name?.takeIf { it.isNotBlank() }?.let {
      val locText = "Store: $it"
      canvas.drawText(locText, rightX - mutedPaint.measureText(locText), y, mutedPaint)
    }
    y += 14f
    canvas.drawLine(MARGIN, y, rightX, y, linePaint)
    y += 18f

    // Customer block
    canvas.drawText("Bill To:", boldPaint, MARGIN, y)
    y += 13f
    canvas.drawText(sale.customer?.name ?: "Walk-in Customer", bodyPaint, MARGIN, y)
    y += 12f
    val custMeta = listOfNotNull(
      sale.customer?.mobile?.takeIf { it.isNotBlank() },
      sale.customer?.gstin?.takeIf { it.isNotBlank() }?.let { "GSTIN: $it" },
    ).joinToString("  •  ")
    if (custMeta.isNotBlank()) {
      canvas.drawText(custMeta, mutedPaint, MARGIN, y)
      y += 14f
    } else {
      y += 6f
    }

    // Table Header
    canvas.drawLine(MARGIN, y, rightX, y, linePaint)
    y += 14f
    canvas.drawText("Item", boldPaint, MARGIN, y)
    canvas.drawText("Qty", boldPaint, 300f, y)
    canvas.drawText("Rate", boldPaint, 360f, y)
    canvas.drawText("Tax", boldPaint, 430f, y)
    val totalHdr = "Total"
    canvas.drawText(totalHdr, rightX - boldPaint.measureText(totalHdr), y, boldPaint)
    y += 8f
    canvas.drawLine(MARGIN, y, rightX, y, linePaint)
    y += 14f

    // Line items
    for (line in sale.lines) {
      if (y > PAGE_HEIGHT - 120f) {
        doc.finishPage(page)
        pageNum += 1
        page = doc.startPage(PdfDocument.PageInfo.Builder(PAGE_WIDTH, PAGE_HEIGHT, pageNum).create())
        canvas = page.canvas
        y = MARGIN + 20f
      }
      val name = (line.product?.name ?: line.productId).take(38)
      val qtyStr = Formatters.formatMicroQty(line.quantity, line.product?.unit?.shortName)
      val rateStr = Formatters.formatPaise(line.unitPricePaise)
      val taxStr = Formatters.formatPaise(line.taxPaise)
      val totalStr = Formatters.formatPaise(line.lineTotalPaise)

      canvas.drawText(name, bodyPaint, MARGIN, y)
      canvas.drawText(qtyStr, bodyPaint, 300f, y)
      canvas.drawText(rateStr, bodyPaint, 360f, y)
      canvas.drawText(taxStr, bodyPaint, 430f, y)
      canvas.drawText(totalStr, bodyPaint, rightX - bodyPaint.measureText(totalStr), y)
      y += 13f
      line.product?.hsnCode?.takeIf { it.isNotBlank() }?.let { hsn ->
        canvas.drawText("HSN: $hsn • GST ${line.taxRatePercent}%", mutedPaint, MARGIN + 6f, y)
        y += 12f
      }
    }

    y += 8f
    canvas.drawLine(MARGIN, y, rightX, y, linePaint)
    y += 18f

    // Totals summary
    fun drawSummaryRow(label: String, value: String, isBold: Boolean = false) {
      val p = if (isBold) boldPaint else bodyPaint
      canvas.drawText(label, p, 360f, y)
      canvas.drawText(value, p, rightX - p.measureText(value), y)
      y += 15f
    }

    drawSummaryRow("Subtotal", Formatters.formatPaise(sale.subtotalPaise))
    if (sale.discountPaise > 0) {
      drawSummaryRow("Discount", "-${Formatters.formatPaise(sale.discountPaise)}")
    }
    drawSummaryRow("GST / Tax", Formatters.formatPaise(sale.taxPaise))
    drawSummaryRow("Grand Total", Formatters.formatPaise(sale.totalPaise), isBold = true)
    drawSummaryRow("Amount Paid", Formatters.formatPaise(sale.amountPaidPaise))
    if (sale.amountDuePaise > 0) {
      drawSummaryRow("Balance Due", Formatters.formatPaise(sale.amountDuePaise), isBold = true)
    }

    y += 12f
    business?.settings?.invoiceFooter?.takeIf { it.isNotBlank() }?.let {
      canvas.drawText(it, mutedPaint, MARGIN, y)
      y += 12f
    }
    business?.settings?.invoiceTerms?.takeIf { it.isNotBlank() }?.let {
      canvas.drawText("Terms: $it", mutedPaint, MARGIN, y)
    }

    doc.finishPage(page)
    FileOutputStream(outFile).use { doc.writeTo(it) }
    doc.close()
    return outFile
  }

  private fun Canvas.drawText(text: String, paint: Paint, x: Float, y: Float) {
    drawText(text, x, y, paint)
  }
}
