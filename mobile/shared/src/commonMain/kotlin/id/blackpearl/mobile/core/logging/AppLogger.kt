package id.blackpearl.mobile.core.logging

import io.sentry.kotlin.multiplatform.Sentry
import io.sentry.kotlin.multiplatform.SentryLevel
import io.sentry.kotlin.multiplatform.protocol.Breadcrumb

enum class LogLevel {
    INFO,
    WARN,
    ERROR,
}

expect object AppLogger {
    fun log(level: LogLevel, tag: String, message: String, throwable: Throwable? = null)
}

private fun forwardToSentry(level: LogLevel, tag: String, message: String, throwable: Throwable?) {
    if (!SentrySetup.isInitialized) return
    val formatted = "[$tag] $message"
    when (level) {
        LogLevel.INFO -> {
            Sentry.logger.info(formatted)
            Sentry.addBreadcrumb(Breadcrumb(level = SentryLevel.INFO, category = tag, message = message))
        }
        LogLevel.WARN -> {
            Sentry.logger.warn(formatted)
            Sentry.addBreadcrumb(Breadcrumb(level = SentryLevel.WARNING, category = tag, message = message))
        }
        LogLevel.ERROR -> {
            Sentry.logger.error(formatted)
            Sentry.addBreadcrumb(Breadcrumb(level = SentryLevel.ERROR, category = tag, message = message))
            if (throwable != null) {
                Sentry.captureException(throwable)
            } else {
                Sentry.captureMessage(formatted) { it.level = SentryLevel.ERROR }
            }
        }
    }
}

fun AppLogger.info(tag: String, message: String) {
    log(LogLevel.INFO, tag, message, null)
    forwardToSentry(LogLevel.INFO, tag, message, null)
}

fun AppLogger.warn(tag: String, message: String, throwable: Throwable? = null) {
    log(LogLevel.WARN, tag, message, throwable)
    forwardToSentry(LogLevel.WARN, tag, message, throwable)
}

fun AppLogger.error(tag: String, message: String, throwable: Throwable? = null) {
    log(LogLevel.ERROR, tag, message, throwable)
    forwardToSentry(LogLevel.ERROR, tag, message, throwable)
}
