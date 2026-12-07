package com.technicalheist.stockflow.ui.screens.auth

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.test.core.app.ApplicationProvider
import com.technicalheist.stockflow.StockFlowApp
import com.technicalheist.stockflow.ui.theme.StockFlowTheme
import org.junit.Rule
import org.junit.Test

class AuthScreensTest {

  @get:Rule
  val composeRule = createComposeRule()

  @Test
  fun loginScreen_fillDemoAdminEnablesSignInAndSwitchesToRegister() {
    val app = ApplicationProvider.getApplicationContext<StockFlowApp>()
    composeRule.setContent {
      StockFlowTheme {
        AuthFlowScreen(app = app)
      }
    }

    composeRule.onNodeWithText("Sign In").assertIsNotEnabled()
    composeRule.onNodeWithText("Fill demo admin").performClick()
    composeRule.onNodeWithText("Sign In").assertIsEnabled()

    composeRule.onNodeWithText("Create business").performClick()
    composeRule.onNodeWithText("Register Business").assertIsDisplayed()
    composeRule.onNodeWithText("Already have an account? Sign in").performClick()
    composeRule.onNodeWithText("Sign in").assertIsDisplayed()
  }
}
