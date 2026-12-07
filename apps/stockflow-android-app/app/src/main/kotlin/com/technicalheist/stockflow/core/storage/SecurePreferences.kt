package com.technicalheist.stockflow.core.storage

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKeys
import com.technicalheist.stockflow.BuildConfig

enum class AppThemeMode(val key: String, val label: String) {
  SYSTEM("system", "System"),
  LIGHT("light", "Light"),
  DARK("dark", "Dark");

  companion object {
    fun fromKey(key: String?): AppThemeMode =
      entries.firstOrNull { it.key == key } ?: SYSTEM
  }
}

interface TokenStore {
  var refreshToken: String?
  var apiBaseUrl: String
  var themeMode: AppThemeMode
  var activeLocationId: String?
  var biometricLockEnabled: Boolean
  fun clearSession()
}

/**
 * Keystore-backed encrypted preference store for refresh tokens & client configuration.
 * Access tokens remain strictly in-memory inside StockFlowApiClient.
 */
class SecurePreferences(context: Context) : TokenStore {
  private val prefs: SharedPreferences = createEncryptedPrefs(context)

  override var refreshToken: String?
    get() = prefs.getString(KEY_REFRESH_TOKEN, null)
    set(value) {
      prefs.edit().apply {
        if (value == null) remove(KEY_REFRESH_TOKEN) else putString(KEY_REFRESH_TOKEN, value)
      }.apply()
    }

  override var apiBaseUrl: String
    get() = normalizeUrl(prefs.getString(KEY_API_BASE_URL, null) ?: BuildConfig.DEFAULT_API_BASE_URL)
    set(value) {
      val normalized = normalizeUrl(value)
      prefs.edit().putString(KEY_API_BASE_URL, normalized).apply()
    }

  override var themeMode: AppThemeMode
    get() = AppThemeMode.fromKey(prefs.getString(KEY_THEME_MODE, AppThemeMode.SYSTEM.key))
    set(value) {
      prefs.edit().putString(KEY_THEME_MODE, value.key).apply()
    }

  override var activeLocationId: String?
    get() = prefs.getString(KEY_ACTIVE_LOCATION_ID, null)
    set(value) {
      prefs.edit().apply {
        if (value == null) remove(KEY_ACTIVE_LOCATION_ID) else putString(KEY_ACTIVE_LOCATION_ID, value)
      }.apply()
    }

  override var biometricLockEnabled: Boolean
    get() = prefs.getBoolean(KEY_BIOMETRIC_LOCK, false)
    set(value) {
      prefs.edit().putBoolean(KEY_BIOMETRIC_LOCK, value).apply()
    }

  override fun clearSession() {
    prefs.edit().remove(KEY_REFRESH_TOKEN).apply()
  }

  private fun normalizeUrl(raw: String): String {
    val trimmed = raw.trim().trimEnd('/')
    return if (trimmed.isEmpty()) BuildConfig.DEFAULT_API_BASE_URL else trimmed
  }

  private fun createEncryptedPrefs(context: Context): SharedPreferences {
    return try {
      val masterKeyAlias = MasterKeys.getOrCreate(MasterKeys.AES256_GCM_SPEC)
      EncryptedSharedPreferences.create(
        FILE_NAME,
        masterKeyAlias,
        context,
        EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
        EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM,
      )
    } catch (_: Throwable) {
      context.getSharedPreferences(FILE_NAME, Context.MODE_PRIVATE)
    }
  }

  companion object {
    private const val FILE_NAME = "stockflow_secure_prefs"
    private const val KEY_REFRESH_TOKEN = "refresh_token"
    private const val KEY_API_BASE_URL = "api_base_url"
    private const val KEY_THEME_MODE = "theme_mode"
    private const val KEY_ACTIVE_LOCATION_ID = "active_location_id"
    private const val KEY_BIOMETRIC_LOCK = "biometric_lock"
  }
}
