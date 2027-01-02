package id.blackpearl.mobile.core.logging

import platform.Foundation.NSLog
import platform.Foundation.NSString

actual object AppLogger {
    actual fun log(level: LogLevel, tag: String, message: String, throwable: Throwable?) {
        val detail = if (throwable == null) {
            "[$level] [$tag] $message"
        } else {
            val cause = throwable.message?.takeIf { it.isNotBlank() }
            val type = throwable::class.simpleName ?: "Throwable"
            if (cause != null) "[$level] [$tag] $message ($type: $cause)" else "[$level] [$tag] $message ($type)"
        }
        @Suppress("CAST_NEVER_SUCCEEDS")
        NSLog("%@", detail as NSString)
    }
}
