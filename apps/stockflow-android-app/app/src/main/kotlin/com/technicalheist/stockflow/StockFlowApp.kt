package com.technicalheist.stockflow

import android.app.Application
import com.technicalheist.stockflow.core.model.Business
import com.technicalheist.stockflow.core.model.FeatureFlag
import com.technicalheist.stockflow.core.model.Location
import com.technicalheist.stockflow.core.model.MeUser
import com.technicalheist.stockflow.core.network.StockFlowApiClient
import com.technicalheist.stockflow.core.storage.AppThemeMode
import com.technicalheist.stockflow.core.storage.SecurePreferences
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

data class SessionState(
  val isBootstrapping: Boolean = true,
  val isAuthenticated: Boolean = false,
  val user: MeUser? = null,
  val business: Business? = null,
  val locations: List<Location> = emptyList(),
  val activeLocationId: String? = null,
  val featureFlags: Map<String, Boolean> = emptyMap(),
  val unreadNotifications: Int = 0,
  val themeMode: AppThemeMode = AppThemeMode.SYSTEM,
) {
  fun isFeatureEnabled(key: String): Boolean = featureFlags[key] ?: true

  fun hasPermission(permission: String): Boolean = user?.hasPermission(permission) == true

  val activeLocation: Location?
    get() = locations.firstOrNull { it.id == activeLocationId }
      ?: locations.firstOrNull { it.isDefault }
      ?: locations.firstOrNull()
}

class StockFlowApp : Application() {
  lateinit var prefs: SecurePreferences
    private set

  lateinit var api: StockFlowApiClient
    private set

  private val _session = MutableStateFlow(SessionState())
  val session: StateFlow<SessionState> = _session.asStateFlow()

  override fun onCreate() {
    super.onCreate()
    prefs = SecurePreferences(this)
    _session.update { it.copy(themeMode = prefs.themeMode, activeLocationId = prefs.activeLocationId) }
    api = StockFlowApiClient(
      prefs = prefs,
      onSessionExpired = {
        _session.update {
          it.copy(
            isBootstrapping = false,
            isAuthenticated = false,
            user = null,
            business = null,
            locations = emptyList(),
            featureFlags = emptyMap(),
            unreadNotifications = 0,
          )
        }
      },
    )
  }

  suspend fun bootstrapSession() {
    if (!api.hasStoredRefreshToken()) {
      _session.update { it.copy(isBootstrapping = false, isAuthenticated = false) }
      return
    }
    try {
      refreshContextData()
    } catch (_: Throwable) {
      api.clearLocalSession()
      _session.update { it.copy(isBootstrapping = false, isAuthenticated = false, user = null) }
    }
  }

  suspend fun refreshContextData() {
    val me = api.me()
    val locations = runCatching {
      if (me.hasPermission("locations:view")) api.getLocations() else me.business?.locations.orEmpty()
    }.getOrDefault(me.business?.locations.orEmpty())

    val flags = runCatching {
      if (me.hasPermission("business:settings")) {
        api.getFeatures().associate { it.key to it.enabled }
      } else {
        emptyMap()
      }
    }.getOrDefault(emptyMap())

    val unread = runCatching {
      if (me.hasPermission("notifications:view")) api.getNotifications(unreadOnly = true, pageSize = 1).unread else 0
    }.getOrDefault(0)

    val resolvedLocId = prefs.activeLocationId?.takeIf { id -> locations.any { it.id == id } }
      ?: locations.firstOrNull { it.isDefault }?.id
      ?: locations.firstOrNull()?.id

    if (resolvedLocId != null) prefs.activeLocationId = resolvedLocId

    _session.update {
      it.copy(
        isBootstrapping = false,
        isAuthenticated = true,
        user = me,
        business = me.business,
        locations = locations,
        activeLocationId = resolvedLocId,
        featureFlags = flags,
        unreadNotifications = unread,
      )
    }
  }

  fun setActiveLocation(locationId: String) {
    prefs.activeLocationId = locationId
    _session.update { it.copy(activeLocationId = locationId) }
  }

  fun setThemeMode(mode: AppThemeMode) {
    prefs.themeMode = mode
    _session.update { it.copy(themeMode = mode) }
  }

  fun updateUnreadCount(count: Int) {
    _session.update { it.copy(unreadNotifications = count.coerceAtLeast(0)) }
  }

  fun updateFeatureFlagLocal(flag: FeatureFlag) {
    _session.update { state ->
      state.copy(featureFlags = state.featureFlags + (flag.key to flag.enabled))
    }
  }

  suspend fun logout() {
    api.logout()
    _session.update {
      it.copy(
        isBootstrapping = false,
        isAuthenticated = false,
        user = null,
        business = null,
        locations = emptyList(),
        featureFlags = emptyMap(),
        unreadNotifications = 0,
      )
    }
  }
}
