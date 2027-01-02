package id.blackpearl.mobile.feature.settings

import android.content.Context
import android.os.Build

fun createAndroidAppSettingsStore(context: Context): AppSettingsStore {
    val appContext = context.applicationContext
    val preferences = appContext.getSharedPreferences("blackpearl.settings", Context.MODE_PRIVATE)
    @Suppress("DEPRECATION")
    val info = appContext.packageManager.getPackageInfo(appContext.packageName, 0)
    val buildNumber = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
        info.longVersionCode
    } else {
        @Suppress("DEPRECATION")
        info.versionCode.toLong()
    }
    return object : AppSettingsStore {
        override fun loadTheme() = ThemeMode.fromKey(preferences.getString(THEME_MODE_KEY, null))

        override fun saveTheme(mode: ThemeMode) {
            preferences.edit().putString(THEME_MODE_KEY, mode.key).apply()
        }

        override val software = SoftwareInfo(
            info.versionName ?: "—",
            buildNumber.toString(),
        )
    }
}
