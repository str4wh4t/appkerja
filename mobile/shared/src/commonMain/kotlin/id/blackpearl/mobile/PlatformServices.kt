package id.blackpearl.mobile

/** Implemented by the platform launchers. Only the refresh token is persisted. */
interface PlatformServices {
    suspend fun googleIdToken(): String?
    fun readRefreshToken(): String?
    fun writeRefreshToken(token: String?)
}
