package com.technicalheist.stockflow.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.technicalheist.stockflow.core.model.StockStatusCounts
import com.technicalheist.stockflow.core.model.TrendPoint
import com.technicalheist.stockflow.core.utils.Formatters
import com.technicalheist.stockflow.ui.theme.*
import kotlin.math.max

enum class BadgeTone { NEUTRAL, INFO, SUCCESS, WARNING, DANGER }

@Composable
fun SfBadge(
  text: String,
  tone: BadgeTone = BadgeTone.NEUTRAL,
  modifier: Modifier = Modifier,
) {
  val (bg, fg) = when (tone) {
    BadgeTone.NEUTRAL -> MaterialTheme.colorScheme.surfaceVariant to MaterialTheme.colorScheme.onSurfaceVariant
    BadgeTone.INFO -> StockFlowBlueSoft to StockFlowBlueDark
    BadgeTone.SUCCESS -> Emerald100 to Color(0xFF065F46)
    BadgeTone.WARNING -> Amber100 to Color(0xFF92400E)
    BadgeTone.DANGER -> Rose100 to Color(0xFF9F1239)
  }
  Surface(
    modifier = modifier,
    shape = RoundedCornerShape(999.dp),
    color = bg,
  ) {
    Text(
      text = text,
      color = fg,
      style = MaterialTheme.typography.labelSmall,
      fontWeight = FontWeight.SemiBold,
      maxLines = 1,
      overflow = TextOverflow.Ellipsis,
      modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
    )
  }
}

@Composable
fun SfStockBadge(status: String, modifier: Modifier = Modifier) {
  val (label, tone) = when (status) {
    "healthy" -> "Healthy" to BadgeTone.SUCCESS
    "low" -> "Low Stock" to BadgeTone.WARNING
    "out_of_stock" -> "Out of Stock" to BadgeTone.DANGER
    else -> Formatters.formatStatusLabel(status) to BadgeTone.NEUTRAL
  }
  SfBadge(text = label, tone = tone, modifier = modifier)
}

@Composable
fun SfDocStatusBadge(status: String, modifier: Modifier = Modifier) {
  val tone = when (status) {
    "completed", "active", "received", "paid" -> BadgeTone.SUCCESS
    "partially_returned", "partial", "dispatched" -> BadgeTone.WARNING
    "cancelled", "unpaid" -> BadgeTone.DANGER
    "returned", "refunded" -> BadgeTone.INFO
    else -> BadgeTone.NEUTRAL
  }
  SfBadge(text = Formatters.formatStatusLabel(status), tone = tone, modifier = modifier)
}

@Composable
fun SfCard(
  modifier: Modifier = Modifier,
  onClick: (() -> Unit)? = null,
  content: @Composable ColumnScope.() -> Unit,
) {
  val shape = RoundedCornerShape(16.dp)
  val border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
  val colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
  if (onClick != null) {
    Card(
      onClick = onClick,
      modifier = modifier,
      shape = shape,
      border = border,
      colors = colors,
    ) {
      Column(modifier = Modifier.padding(16.dp), content = content)
    }
  } else {
    Card(
      modifier = modifier,
      shape = shape,
      border = border,
      colors = colors,
    ) {
      Column(modifier = Modifier.padding(16.dp), content = content)
    }
  }
}

@Composable
fun SfKpiCard(
  title: String,
  value: String,
  subtitle: String? = null,
  icon: ImageVector,
  accent: Color = MaterialTheme.colorScheme.primary,
  modifier: Modifier = Modifier,
  onClick: (() -> Unit)? = null,
) {
  SfCard(modifier = modifier, onClick = onClick) {
    Row(
      modifier = Modifier.fillMaxWidth(),
      horizontalArrangement = Arrangement.SpaceBetween,
      verticalAlignment = Alignment.CenterVertically,
    ) {
      Text(
        text = title,
        style = MaterialTheme.typography.labelMedium,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
        maxLines = 1,
        overflow = TextOverflow.Ellipsis,
        modifier = Modifier.weight(1f),
      )
      Box(
        modifier = Modifier
          .size(32.dp)
          .clip(RoundedCornerShape(10.dp))
          .background(accent.copy(alpha = 0.12f)),
        contentAlignment = Alignment.Center,
      ) {
        Icon(icon, contentDescription = null, tint = accent, modifier = Modifier.size(18.dp))
      }
    }
    Spacer(Modifier.height(10.dp))
    Text(
      text = value,
      style = MaterialTheme.typography.titleLarge,
      fontWeight = FontWeight.Bold,
      maxLines = 1,
      overflow = TextOverflow.Ellipsis,
    )
    if (!subtitle.isNullOrBlank()) {
      Spacer(Modifier.height(4.dp))
      Text(
        text = subtitle,
        style = MaterialTheme.typography.bodySmall,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
        maxLines = 1,
        overflow = TextOverflow.Ellipsis,
      )
    }
  }
}

@Composable
fun SfSectionHeader(
  title: String,
  actionLabel: String? = null,
  onAction: (() -> Unit)? = null,
  modifier: Modifier = Modifier,
) {
  Row(
    modifier = modifier.fillMaxWidth(),
    horizontalArrangement = Arrangement.SpaceBetween,
    verticalAlignment = Alignment.CenterVertically,
  ) {
    Text(
      text = title,
      style = MaterialTheme.typography.titleMedium,
      fontWeight = FontWeight.Bold,
    )
    if (actionLabel != null && onAction != null) {
      TextButton(onClick = onAction, contentPadding = PaddingValues(horizontal = 8.dp, vertical = 2.dp)) {
        Text(actionLabel)
      }
    }
  }
}

@Composable
fun SfSearchBar(
  query: String,
  onQueryChange: (String) -> Unit,
  placeholder: String = "Search...",
  modifier: Modifier = Modifier,
  trailingAction: (@Composable () -> Unit)? = null,
) {
  OutlinedTextField(
    value = query,
    onValueChange = onQueryChange,
    placeholder = { Text(placeholder) },
    leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null) },
    trailingIcon = {
      Row(verticalAlignment = Alignment.CenterVertically) {
        if (query.isNotEmpty()) {
          IconButton(onClick = { onQueryChange("") }) {
            Icon(Icons.Rounded.Close, contentDescription = "Clear search")
          }
        }
        trailingAction?.invoke()
      }
    },
    singleLine = true,
    shape = RoundedCornerShape(14.dp),
    modifier = modifier.fillMaxWidth(),
  )
}

@Composable
fun SfLoadingState(label: String = "Loading...", modifier: Modifier = Modifier) {
  Box(
    modifier = modifier
      .fillMaxWidth()
      .padding(32.dp),
    contentAlignment = Alignment.Center,
  ) {
    Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp)) {
      CircularProgressIndicator(strokeWidth = 3.dp)
      Text(label, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
  }
}

@Composable
fun SfErrorBanner(
  message: String,
  onRetry: (() -> Unit)? = null,
  modifier: Modifier = Modifier,
) {
  Card(
    modifier = modifier.fillMaxWidth(),
    shape = RoundedCornerShape(14.dp),
    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.error.copy(alpha = 0.1f)),
    border = BorderStroke(1.dp, MaterialTheme.colorScheme.error.copy(alpha = 0.35f)),
  ) {
    Row(
      modifier = Modifier
        .fillMaxWidth()
        .padding(14.dp),
      verticalAlignment = Alignment.CenterVertically,
      horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
      Icon(Icons.Rounded.ErrorOutline, contentDescription = null, tint = MaterialTheme.colorScheme.error)
      Text(
        text = message,
        style = MaterialTheme.typography.bodyMedium,
        color = MaterialTheme.colorScheme.error,
        modifier = Modifier.weight(1f),
      )
      if (onRetry != null) {
        TextButton(onClick = onRetry) {
          Text("Retry")
        }
      }
    }
  }
}

@Composable
fun SfEmptyState(
  icon: ImageVector = Icons.Rounded.Inbox,
  title: String,
  subtitle: String,
  actionLabel: String? = null,
  onAction: (() -> Unit)? = null,
  modifier: Modifier = Modifier,
) {
  SfCard(modifier = modifier.fillMaxWidth()) {
    Column(
      modifier = Modifier
        .fillMaxWidth()
        .padding(vertical = 20.dp),
      horizontalAlignment = Alignment.CenterHorizontally,
      verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
      Box(
        modifier = Modifier
          .size(48.dp)
          .clip(CircleShape)
          .background(MaterialTheme.colorScheme.primary.copy(alpha = 0.1f)),
        contentAlignment = Alignment.Center,
      ) {
        Icon(icon, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
      }
      Text(title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
      Text(
        subtitle,
        style = MaterialTheme.typography.bodySmall,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
      )
      if (actionLabel != null && onAction != null) {
        Spacer(Modifier.height(4.dp))
        Button(onClick = onAction) {
          Text(actionLabel)
        }
      }
    }
  }
}

@Composable
fun SfQuantityStepper(
  quantity: Double,
  onDecrement: () -> Unit,
  onIncrement: () -> Unit,
  modifier: Modifier = Modifier,
) {
  Surface(
    modifier = modifier,
    shape = RoundedCornerShape(12.dp),
    color = MaterialTheme.colorScheme.surfaceVariant,
  ) {
    Row(verticalAlignment = Alignment.CenterVertically) {
      IconButton(
        onClick = onDecrement,
        modifier = Modifier.size(40.dp),
      ) {
        Icon(Icons.Rounded.Remove, contentDescription = "Decrease quantity", modifier = Modifier.size(18.dp))
      }
      Text(
        text = if (quantity % 1.0 == 0.0) quantity.toInt().toString() else String.format("%.2f", quantity),
        style = MaterialTheme.typography.titleSmall,
        fontWeight = FontWeight.Bold,
        modifier = Modifier.padding(horizontal = 6.dp),
      )
      IconButton(
        onClick = onIncrement,
        modifier = Modifier.size(40.dp),
      ) {
        Icon(Icons.Rounded.Add, contentDescription = "Increase quantity", modifier = Modifier.size(18.dp))
      }
    }
  }
}

@Composable
fun SfMoneyRow(
  label: String,
  amountPaise: Long,
  bold: Boolean = false,
  valueColor: Color = MaterialTheme.colorScheme.onSurface,
) {
  Row(
    modifier = Modifier.fillMaxWidth(),
    horizontalArrangement = Arrangement.SpaceBetween,
    verticalAlignment = Alignment.CenterVertically,
  ) {
    Text(
      text = label,
      style = if (bold) MaterialTheme.typography.titleSmall else MaterialTheme.typography.bodyMedium,
      fontWeight = if (bold) FontWeight.Bold else FontWeight.Normal,
      color = if (bold) MaterialTheme.colorScheme.onSurface else MaterialTheme.colorScheme.onSurfaceVariant,
    )
    Text(
      text = Formatters.formatPaise(amountPaise),
      style = if (bold) MaterialTheme.typography.titleMedium else MaterialTheme.typography.bodyMedium,
      fontWeight = if (bold) FontWeight.Bold else FontWeight.Medium,
      color = valueColor,
    )
  }
}

@Composable
fun SfTrendBarChart(
  trend: List<TrendPoint>,
  modifier: Modifier = Modifier,
) {
  if (trend.isEmpty()) return
  val maxVal = max(1L, trend.maxOf { max(it.salesPaise, it.purchasesPaise) })
  val salesColor = StockFlowBlue
  val purchaseColor = Emerald600

  Column(modifier = modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
    Row(horizontalArrangement = Arrangement.spacedBy(16.dp), verticalAlignment = Alignment.CenterVertically) {
      LegendDot(color = salesColor, label = "Sales")
      LegendDot(color = purchaseColor, label = "Purchases")
    }
    Canvas(
      modifier = Modifier
        .fillMaxWidth()
        .height(140.dp),
    ) {
      val groupWidth = size.width / trend.size.coerceAtLeast(1)
      val barWidth = (groupWidth * 0.28f).coerceAtMost(24f)
      val gap = 6f
      trend.forEachIndexed { idx, point ->
        val centerX = groupWidth * idx + groupWidth / 2f
        val salesH = (point.salesPaise.toFloat() / maxVal.toFloat()) * (size.height - 12f)
        val purchH = (point.purchasesPaise.toFloat() / maxVal.toFloat()) * (size.height - 12f)
        drawRoundRect(
          color = salesColor,
          topLeft = Offset(centerX - barWidth - gap / 2f, size.height - salesH),
          size = Size(barWidth, salesH.coerceAtLeast(4f)),
          cornerRadius = CornerRadius(6f, 6f),
        )
        drawRoundRect(
          color = purchaseColor,
          topLeft = Offset(centerX + gap / 2f, size.height - purchH),
          size = Size(barWidth, purchH.coerceAtLeast(4f)),
          cornerRadius = CornerRadius(6f, 6f),
        )
      }
    }
    Row(
      modifier = Modifier.fillMaxWidth(),
      horizontalArrangement = Arrangement.SpaceBetween,
    ) {
      trend.forEach { pt ->
        Text(
          text = pt.date.takeLast(5),
          style = MaterialTheme.typography.labelSmall,
          color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
      }
    }
  }
}

@Composable
fun SfStockHealthBar(counts: StockStatusCounts) {
  val total = (counts.healthy + counts.low + counts.outOfStock).coerceAtLeast(1)
  Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
    Row(
      modifier = Modifier
        .fillMaxWidth()
        .height(12.dp)
        .clip(RoundedCornerShape(999.dp)),
    ) {
      if (counts.healthy > 0) {
        Box(
          Modifier
            .weight(counts.healthy.toFloat() / total)
            .fillMaxHeight()
            .background(Emerald600),
        )
      }
      if (counts.low > 0) {
        Box(
          Modifier
            .weight(counts.low.toFloat() / total)
            .fillMaxHeight()
            .background(Amber600),
        )
      }
      if (counts.outOfStock > 0) {
        Box(
          Modifier
            .weight(counts.outOfStock.toFloat() / total)
            .fillMaxHeight()
            .background(Rose600),
        )
      }
      if (counts.healthy + counts.low + counts.outOfStock == 0) {
        Box(
          Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.surfaceVariant),
        )
      }
    }
    Row(
      modifier = Modifier.fillMaxWidth(),
      horizontalArrangement = Arrangement.SpaceBetween,
    ) {
      LegendDot(Emerald600, "Healthy (${counts.healthy})")
      LegendDot(Amber600, "Low (${counts.low})")
      LegendDot(Rose600, "Out (${counts.outOfStock})")
    }
  }
}

@Composable
private fun LegendDot(color: Color, label: String) {
  Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
    Box(
      modifier = Modifier
        .size(9.dp)
        .clip(CircleShape)
        .background(color),
    )
    Text(label, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
  }
}
