package id.blackpearl.mobile.feature.dashboard

import platform.Foundation.NSCalendar
import platform.Foundation.NSCalendarIdentifierGregorian
import platform.Foundation.NSCalendarUnitDay
import platform.Foundation.NSCalendarUnitHour
import platform.Foundation.NSCalendarUnitMinute
import platform.Foundation.NSCalendarUnitMonth
import platform.Foundation.NSCalendarUnitSecond
import platform.Foundation.NSCalendarUnitWeekday
import platform.Foundation.NSCalendarUnitYear
import platform.Foundation.NSDate
import platform.Foundation.NSTimeZone
import platform.Foundation.timeZoneWithName

private val jakartaTimeZone = NSTimeZone.timeZoneWithName("Asia/Jakarta")

actual fun currentJakartaClock(): JakartaClockParts {
    val calendar = NSCalendar(calendarIdentifier = NSCalendarIdentifierGregorian)
    if (jakartaTimeZone != null) {
        calendar.timeZone = jakartaTimeZone
    }
    val units = NSCalendarUnitYear or NSCalendarUnitMonth or NSCalendarUnitDay or
        NSCalendarUnitWeekday or NSCalendarUnitHour or NSCalendarUnitMinute or NSCalendarUnitSecond
    val components = calendar.components(units, fromDate = NSDate())
    return JakartaClockParts(
        year = components.year.toInt(),
        month = components.month.toInt(),
        dayOfMonth = components.day.toInt(),
        dayOfWeek = components.weekday.toInt(),
        hour = components.hour.toInt(),
        minute = components.minute.toInt(),
        second = components.second.toInt(),
    )
}
