package id.blackpearl.mobile.core.logging

import android.util.Log

actual object AppLogger {
    actual fun log(level: LogLevel, tag: String, message: String, throwable: Throwable?) {
        try {
            when (level) {
                LogLevel.INFO -> Log.i(tag, message, throwable)
                LogLevel.WARN -> Log.w(tag, message, throwable)
                LogLevel.ERROR -> Log.e(tag, message, throwable)
            }
        } catch (_: Throwable) {
            val suffix = throwable?.let { " (${it::class.simpleName}: ${it.message})" }.orEmpty()
            println("[$level] [$tag] $message$suffix")
        }
    }
}
