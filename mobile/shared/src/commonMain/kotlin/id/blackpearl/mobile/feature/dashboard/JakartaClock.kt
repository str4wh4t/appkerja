package id.blackpearl.mobile.feature.dashboard

/**
 * Calendar parts in Asia/Jakarta (WIB).
 * [month] is 1..12, [dayOfWeek] follows Gregorian 1 (Sunday) .. 7 (Saturday).
 */
data class JakartaClockParts(
    val year: Int,
    val month: Int,
    val dayOfMonth: Int,
    val dayOfWeek: Int,
    val hour: Int,
    val minute: Int,
    val second: Int,
)

expect fun currentJakartaClock(): JakartaClockParts

private val IndonesianDays = listOf(
    "Minggu",
    "Senin",
    "Selasa",
    "Rabu",
    "Kamis",
    "Jumat",
    "Sabtu",
)

private val IndonesianMonths = listOf(
    "Januari",
    "Februari",
    "Maret",
    "April",
    "Mei",
    "Juni",
    "Juli",
    "Agustus",
    "September",
    "Oktober",
    "November",
    "Desember",
)

fun JakartaClockParts.formatDate(): String {
    val monthName = IndonesianMonths.getOrNull(month - 1).orEmpty()
    return "$dayOfMonth $monthName $year"
}

fun JakartaClockParts.formatDay(): String = IndonesianDays.getOrNull(dayOfWeek - 1).orEmpty()

fun JakartaClockParts.formatTime(): String =
    "${hour.twoDigits()}.${minute.twoDigits()}.${second.twoDigits()}"

private fun Int.twoDigits(): String = toString().padStart(2, '0')

fun formatUserInitials(displayName: String): String {
    val parts = displayName.trim().split(Regex("\\s+")).filter(String::isNotEmpty)
    return when {
        parts.isEmpty() -> "U"
        parts.size == 1 -> parts[0].take(2).uppercase()
        else -> "${parts[0].first()}${parts[1].first()}".uppercase()
    }
}

fun formatRoleLabel(roleCode: String?): String {
    val raw = roleCode?.trim().orEmpty()
    if (raw.isEmpty()) return "Authenticated User"
    if (raw.equals("superadmin", ignoreCase = true)) return "Super Admin"
    return raw.split('_', '-', ' ')
        .filter(String::isNotEmpty)
        .joinToString(" ") { word ->
            word.lowercase().replaceFirstChar { it.uppercase() }
        }
}
