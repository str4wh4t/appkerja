package id.blackpearl.mobile.feature.settings

enum class ThemeMode(val key: String, val label: String) {
    Light("light", "Terang"),
    Dark("dark", "Gelap"),
    System("system", "Sistem");

    fun isDark(systemDark: Boolean): Boolean = when (this) {
        Light -> false
        Dark -> true
        System -> systemDark
    }

    companion object {
        fun fromKey(key: String?): ThemeMode = entries.firstOrNull { it.key == key } ?: System
    }
}

const val THEME_MODE_KEY = "blackpearl.themeMode"

data class SoftwareInfo(val version: String, val build: String)

interface AppSettingsStore {
    fun loadTheme(): ThemeMode
    fun saveTheme(mode: ThemeMode)
    val software: SoftwareInfo
}
