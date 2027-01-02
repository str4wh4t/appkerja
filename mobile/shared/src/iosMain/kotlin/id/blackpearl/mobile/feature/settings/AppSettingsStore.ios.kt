package id.blackpearl.mobile.feature.settings

import platform.Foundation.NSBundle
import platform.Foundation.NSUserDefaults

fun createIosAppSettingsStore(): AppSettingsStore {
    val preferences = NSUserDefaults.standardUserDefaults
    val bundle = NSBundle.mainBundle
    return object : AppSettingsStore {
        override fun loadTheme() = ThemeMode.fromKey(preferences.stringForKey(THEME_MODE_KEY))

        override fun saveTheme(mode: ThemeMode) {
            preferences.setObject(mode.key, forKey = THEME_MODE_KEY)
        }

        override val software = SoftwareInfo(
            bundle.objectForInfoDictionaryKey("CFBundleShortVersionString") as? String ?: "—",
            bundle.objectForInfoDictionaryKey("CFBundleVersion") as? String ?: "—",
        )
    }
}
