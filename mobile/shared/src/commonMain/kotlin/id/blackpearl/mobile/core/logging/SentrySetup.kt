package id.blackpearl.mobile.core.logging

import io.sentry.kotlin.multiplatform.Sentry

object SentrySetup {
    @kotlin.concurrent.Volatile
    var isInitialized: Boolean = false
        private set

    fun initialize(dsn: String?, isDebug: Boolean) {
        val cleanDsn = dsn?.trim().orEmpty()
        if (cleanDsn.isEmpty() || isInitialized) return

        Sentry.init { options ->
            options.dsn = cleanDsn
            options.environment = if (isDebug) "development" else "production"
            options.logs.enabled = true
            options.tracesSampleRate = if (isDebug) 1.0 else 0.1
            options.sessionReplay.sessionSampleRate = if (isDebug) 1.0 else 0.1
            options.sessionReplay.onErrorSampleRate = 1.0
        }
        isInitialized = true
    }
}

fun initializeSentry(dsn: String?, isDebug: Boolean) {
    SentrySetup.initialize(dsn = dsn, isDebug = isDebug)
}
