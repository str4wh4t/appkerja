package id.blackpearl.mobile.feature.dashboard

import java.util.Calendar
import java.util.TimeZone

private val jakartaZone: TimeZone = TimeZone.getTimeZone("Asia/Jakarta")

actual fun currentJakartaClock(): JakartaClockParts {
    val calendar = Calendar.getInstance(jakartaZone)
    return JakartaClockParts(
        year = calendar.get(Calendar.YEAR),
        month = calendar.get(Calendar.MONTH) + 1,
        dayOfMonth = calendar.get(Calendar.DAY_OF_MONTH),
        dayOfWeek = calendar.get(Calendar.DAY_OF_WEEK),
        hour = calendar.get(Calendar.HOUR_OF_DAY),
        minute = calendar.get(Calendar.MINUTE),
        second = calendar.get(Calendar.SECOND),
    )
}
