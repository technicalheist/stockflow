package com.technicalheist.stockflow.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import com.technicalheist.stockflow.core.storage.AppThemeMode

private val DarkColorScheme = darkColorScheme(
  primary = StockFlowBlueLight,
  onPrimary = Slate950,
  primaryContainer = Color(0xFF1E3A8A),
  onPrimaryContainer = StockFlowBlueSoft,
  secondary = Emerald400,
  onSecondary = Slate950,
  secondaryContainer = Color(0xFF064E3B),
  onSecondaryContainer = Emerald100,
  tertiary = Amber400,
  background = Slate950,
  onBackground = Slate50,
  surface = Slate900,
  onSurface = Slate50,
  surfaceVariant = Slate800,
  onSurfaceVariant = Slate400,
  outline = Slate700,
  outlineVariant = Slate800,
  error = Rose400,
  onError = Slate950,
)

private val LightColorScheme = lightColorScheme(
  primary = StockFlowBlue,
  onPrimary = Color.White,
  primaryContainer = StockFlowBlueSoft,
  onPrimaryContainer = Color(0xFF1E3A8A),
  secondary = Emerald600,
  onSecondary = Color.White,
  secondaryContainer = Emerald100,
  onSecondaryContainer = Color(0xFF064E3B),
  tertiary = Amber600,
  background = Slate50,
  onBackground = Slate900,
  surface = Color.White,
  onSurface = Slate900,
  surfaceVariant = Slate100,
  onSurfaceVariant = Slate600,
  outline = Slate200,
  outlineVariant = Slate100,
  error = Rose600,
  onError = Color.White,
)

@Composable
fun StockFlowTheme(
  themeMode: AppThemeMode = AppThemeMode.SYSTEM,
  content: @Composable () -> Unit,
) {
  val darkTheme = when (themeMode) {
    AppThemeMode.SYSTEM -> isSystemInDarkTheme()
    AppThemeMode.LIGHT -> false
    AppThemeMode.DARK -> true
  }
  val colorScheme = if (darkTheme) DarkColorScheme else LightColorScheme

  MaterialTheme(
    colorScheme = colorScheme,
    typography = Typography,
    content = content,
  )
}
