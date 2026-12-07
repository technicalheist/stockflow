package com.technicalheist.stockflow.ui.screens.auth

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import com.technicalheist.stockflow.BuildConfig
import com.technicalheist.stockflow.StockFlowApp
import com.technicalheist.stockflow.core.network.ApiException
import com.technicalheist.stockflow.ui.components.SfCard
import com.technicalheist.stockflow.ui.components.SfErrorBanner
import com.technicalheist.stockflow.ui.theme.StockFlowBlue
import kotlinx.coroutines.launch

@Composable
fun AuthFlowScreen(app: StockFlowApp) {
  var showRegister by remember { mutableStateOf(false) }
  if (showRegister) {
    RegisterScreen(app = app, onNavigateToLogin = { showRegister = false })
  } else {
    LoginScreen(app = app, onNavigateToRegister = { showRegister = true })
  }
}

@Composable
fun LoginScreen(
  app: StockFlowApp,
  onNavigateToRegister: () -> Unit,
) {
  val scope = rememberCoroutineScope()
  var email by remember { mutableStateOf("") }
  var password by remember { mutableStateOf("") }
  var showPassword by remember { mutableStateOf(false) }
  var loading by remember { mutableStateOf(false) }
  var error by remember { mutableStateOf<String?>(null) }
  var showServerSheet by remember { mutableStateOf(false) }
  var currentApiUrl by remember { mutableStateOf(app.prefs.apiBaseUrl) }

  Column(
    modifier = Modifier
      .fillMaxSize()
      .background(MaterialTheme.colorScheme.background)
      .verticalScroll(rememberScrollState())
      .padding(horizontal = 24.dp, vertical = 32.dp),
    horizontalAlignment = Alignment.CenterHorizontally,
    verticalArrangement = Arrangement.Center,
  ) {
    Spacer(Modifier.height(24.dp))
    Box(
      modifier = Modifier
        .size(64.dp)
        .clip(RoundedCornerShape(18.dp))
        .background(StockFlowBlue),
      contentAlignment = Alignment.Center,
    ) {
      Text(
        "SF",
        color = Color.White,
        style = MaterialTheme.typography.headlineSmall,
        fontWeight = FontWeight.ExtraBold,
      )
    }
    Spacer(Modifier.height(14.dp))
    Text("StockFlow", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold)
    Text(
      "Inventory Management & Billing",
      style = MaterialTheme.typography.bodyMedium,
      color = MaterialTheme.colorScheme.onSurfaceVariant,
    )

    Spacer(Modifier.height(28.dp))

    SfCard(modifier = Modifier.fillMaxWidth()) {
      Text("Sign in", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
      Spacer(Modifier.height(4.dp))
      Text(
        "Access your store inventory, POS billing, and reports",
        style = MaterialTheme.typography.bodySmall,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
      )
      Spacer(Modifier.height(16.dp))

      if (error != null) {
        SfErrorBanner(message = error!!)
        Spacer(Modifier.height(12.dp))
      }

      OutlinedTextField(
        value = email,
        onValueChange = { email = it; error = null },
        label = { Text("Email") },
        leadingIcon = { Icon(Icons.Rounded.Email, contentDescription = null) },
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
        singleLine = true,
        modifier = Modifier.fillMaxWidth(),
      )
      Spacer(Modifier.height(12.dp))

      OutlinedTextField(
        value = password,
        onValueChange = { password = it; error = null },
        label = { Text("Password") },
        leadingIcon = { Icon(Icons.Rounded.Lock, contentDescription = null) },
        trailingIcon = {
          IconButton(onClick = { showPassword = !showPassword }) {
            Icon(
              if (showPassword) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility,
              contentDescription = "Toggle password visibility",
            )
          }
        },
        visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
        singleLine = true,
        modifier = Modifier.fillMaxWidth(),
      )

      Spacer(Modifier.height(18.dp))

      Button(
        onClick = {
          scope.launch {
            loading = true
            error = null
            try {
              app.api.login(email, password)
              app.refreshContextData()
            } catch (e: ApiException) {
              error = e.message
            } catch (e: Throwable) {
              error = e.localizedMessage ?: "Unable to sign in"
            } finally {
              loading = false
            }
          }
        },
        enabled = !loading && email.isNotBlank() && password.isNotBlank(),
        modifier = Modifier
          .fillMaxWidth()
          .height(50.dp),
        shape = RoundedCornerShape(12.dp),
      ) {
        if (loading) {
          CircularProgressIndicator(modifier = Modifier.size(20.dp), strokeWidth = 2.dp, color = Color.White)
        } else {
          Text("Sign In", fontWeight = FontWeight.SemiBold)
        }
      }

      Spacer(Modifier.height(10.dp))

      Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
      ) {
        TextButton(onClick = {
          email = "admin@stockflow.local"
          password = "admin12345"
        }) {
          Text("Fill demo admin")
        }
        TextButton(onClick = onNavigateToRegister) {
          Text("Create business")
        }
      }
    }

    Spacer(Modifier.height(16.dp))

    TextButton(onClick = { showServerSheet = true }) {
      Icon(Icons.Rounded.Dns, contentDescription = null, modifier = Modifier.size(16.dp))
      Spacer(Modifier.width(6.dp))
      Text("API: $currentApiUrl", style = MaterialTheme.typography.labelSmall)
    }
  }

  if (showServerSheet) {
    ServerUrlDialog(
      currentUrl = currentApiUrl,
      onDismiss = { showServerSheet = false },
      onSave = { newUrl ->
        app.prefs.apiBaseUrl = newUrl
        currentApiUrl = app.prefs.apiBaseUrl
        showServerSheet = false
      },
    )
  }
}

@Composable
fun RegisterScreen(
  app: StockFlowApp,
  onNavigateToLogin: () -> Unit,
) {
  val scope = rememberCoroutineScope()
  var name by remember { mutableStateOf("") }
  var businessName by remember { mutableStateOf("") }
  var email by remember { mutableStateOf("") }
  var password by remember { mutableStateOf("") }
  var loading by remember { mutableStateOf(false) }
  var error by remember { mutableStateOf<String?>(null) }

  Column(
    modifier = Modifier
      .fillMaxSize()
      .background(MaterialTheme.colorScheme.background)
      .verticalScroll(rememberScrollState())
      .padding(24.dp),
    verticalArrangement = Arrangement.Center,
  ) {
    SfCard(modifier = Modifier.fillMaxWidth()) {
      Text("Register Business", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
      Spacer(Modifier.height(4.dp))
      Text(
        "Creates your workspace, default store, and admin account",
        style = MaterialTheme.typography.bodySmall,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
      )
      Spacer(Modifier.height(16.dp))

      if (error != null) {
        SfErrorBanner(message = error!!)
        Spacer(Modifier.height(12.dp))
      }

      OutlinedTextField(
        value = name,
        onValueChange = { name = it },
        label = { Text("Your Full Name") },
        singleLine = true,
        modifier = Modifier.fillMaxWidth(),
      )
      Spacer(Modifier.height(10.dp))
      OutlinedTextField(
        value = businessName,
        onValueChange = { businessName = it },
        label = { Text("Business / Store Name") },
        singleLine = true,
        modifier = Modifier.fillMaxWidth(),
      )
      Spacer(Modifier.height(10.dp))
      OutlinedTextField(
        value = email,
        onValueChange = { email = it },
        label = { Text("Email") },
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
        singleLine = true,
        modifier = Modifier.fillMaxWidth(),
      )
      Spacer(Modifier.height(10.dp))
      OutlinedTextField(
        value = password,
        onValueChange = { password = it },
        label = { Text("Password (min 8 chars)") },
        visualTransformation = PasswordVisualTransformation(),
        singleLine = true,
        modifier = Modifier.fillMaxWidth(),
      )
      Spacer(Modifier.height(18.dp))

      Button(
        onClick = {
          scope.launch {
            loading = true
            error = null
            try {
              app.api.register(name, email, password, businessName)
              app.api.login(email, password)
              app.refreshContextData()
            } catch (e: ApiException) {
              error = e.message
            } catch (e: Throwable) {
              error = e.localizedMessage ?: "Registration failed"
            } finally {
              loading = false
            }
          }
        },
        enabled = !loading && name.isNotBlank() && businessName.isNotBlank() && email.isNotBlank() && password.length >= 8,
        modifier = Modifier
          .fillMaxWidth()
          .height(50.dp),
        shape = RoundedCornerShape(12.dp),
      ) {
        if (loading) {
          CircularProgressIndicator(modifier = Modifier.size(20.dp), strokeWidth = 2.dp, color = Color.White)
        } else {
          Text("Create Account", fontWeight = FontWeight.SemiBold)
        }
      }

      Spacer(Modifier.height(8.dp))
      TextButton(onClick = onNavigateToLogin, modifier = Modifier.align(Alignment.CenterHorizontally)) {
        Text("Already have an account? Sign in")
      }
    }
  }
}

@Composable
fun ServerUrlDialog(
  currentUrl: String,
  onDismiss: () -> Unit,
  onSave: (String) -> Unit,
) {
  var url by remember { mutableStateOf(currentUrl) }
  AlertDialog(
    onDismissRequest = onDismiss,
    title = { Text("API Endpoint Configuration") },
    text = {
      Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        OutlinedTextField(
          value = url,
          onValueChange = { url = it },
          label = { Text("API Base URL") },
          singleLine = true,
          modifier = Modifier.fillMaxWidth(),
        )
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
          AssistChip(
            onClick = { url = BuildConfig.DEFAULT_API_BASE_URL },
            label = { Text("Production") },
          )
          AssistChip(
            onClick = { url = "http://10.0.2.2:4004/api" },
            label = { Text("Emulator Local") },
          )
        }
      }
    },
    confirmButton = {
      Button(onClick = { onSave(url) }) { Text("Save") }
    },
    dismissButton = {
      TextButton(onClick = onDismiss) { Text("Cancel") }
    },
  )
}
