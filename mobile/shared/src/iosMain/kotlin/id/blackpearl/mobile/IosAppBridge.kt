package id.blackpearl.mobile

import id.blackpearl.mobile.core.network.MobileApi
import id.blackpearl.mobile.core.session.SessionRepository
import id.blackpearl.mobile.core.session.SessionState
import id.blackpearl.mobile.feature.auth.AuthUiState
import id.blackpearl.mobile.feature.auth.AuthViewModel
import id.blackpearl.mobile.feature.dashboard.DashboardState
import id.blackpearl.mobile.feature.dashboard.DashboardViewModel
import id.blackpearl.mobile.feature.dashboard.InboxState
import id.blackpearl.mobile.feature.dashboard.InboxViewModel
import id.blackpearl.mobile.feature.dashboard.currentJakartaClock
import id.blackpearl.mobile.feature.dashboard.formatDate
import id.blackpearl.mobile.feature.dashboard.formatDay
import id.blackpearl.mobile.feature.dashboard.formatTime
import id.blackpearl.mobile.feature.profile.ProfileEditState
import id.blackpearl.mobile.feature.profile.ProfileViewModel
import id.blackpearl.mobile.feature.tenants.TenantsState
import id.blackpearl.mobile.feature.tenants.TenantsViewModel
import id.blackpearl.mobile.feature.users.UsersState
import id.blackpearl.mobile.feature.users.UsersViewModel
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

interface IosGoogleSignInCallback {
    fun complete(token: String?, error: String?)
}

interface IosGoogleSignIn {
    fun signIn(callback: IosGoogleSignInCallback)
}

class IosRefreshTokenRead(val token: String?, val succeeded: Boolean)

interface IosRefreshTokenStore {
    fun read(): IosRefreshTokenRead
    fun write(token: String?): Boolean
}

interface FlowSubscription {
    fun cancel()
}

data class JakartaDisplay(val date: String, val day: String, val time: String)

fun currentJakartaDisplay(): JakartaDisplay {
    val parts = currentJakartaClock()
    return JakartaDisplay(parts.formatDate(), parts.formatDay(), parts.formatTime())
}

fun createIosPlatformServices(
    googleSignIn: IosGoogleSignIn,
    refreshTokens: IosRefreshTokenStore,
): PlatformServices = object : PlatformServices {
    override suspend fun googleIdToken(): String? = suspendCancellableCoroutine { continuation ->
        googleSignIn.signIn(object : IosGoogleSignInCallback {
            override fun complete(token: String?, error: String?) {
                if (!continuation.isActive) return
                if (error == null) {
                    continuation.resume(token)
                } else {
                    continuation.resumeWithException(IllegalStateException(error))
                }
            }
        })
    }

    override fun readRefreshToken(): String? {
        val result = refreshTokens.read()
        check(result.succeeded) { "The saved session could not be read." }
        return result.token
    }

    override fun writeRefreshToken(token: String?) {
        check(refreshTokens.write(token)) { "The saved session could not be updated." }
    }
}

fun createMobileApiOrNull(baseUrl: String, isDebug: Boolean): MobileApi? =
    runCatching { MobileApi(baseUrl, isDebug) }.getOrNull()

fun watchSessionState(flow: StateFlow<SessionState>, onEach: (SessionState) -> Unit): FlowSubscription =
    watchStateFlow(flow, onEach)

fun watchAuthUiState(flow: StateFlow<AuthUiState>, onEach: (AuthUiState) -> Unit): FlowSubscription =
    watchStateFlow(flow, onEach)

fun watchDashboardState(flow: StateFlow<DashboardState>, onEach: (DashboardState) -> Unit): FlowSubscription =
    watchStateFlow(flow, onEach)

fun watchInboxState(flow: StateFlow<InboxState>, onEach: (InboxState) -> Unit): FlowSubscription =
    watchStateFlow(flow, onEach)

fun watchProfileEditState(flow: StateFlow<ProfileEditState>, onEach: (ProfileEditState) -> Unit): FlowSubscription =
    watchStateFlow(flow, onEach)

fun watchUsersState(flow: StateFlow<UsersState>, onEach: (UsersState) -> Unit): FlowSubscription =
    watchStateFlow(flow, onEach)

fun watchTenantsState(flow: StateFlow<TenantsState>, onEach: (TenantsState) -> Unit): FlowSubscription =
    watchStateFlow(flow, onEach)

private fun <T : Any> watchStateFlow(flow: StateFlow<T>, onEach: (T) -> Unit): FlowSubscription {
    val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    onEach(flow.value)
    scope.launch {
        flow.collect { onEach(it) }
    }
    return object : FlowSubscription {
        override fun cancel() {
            scope.cancel()
        }
    }
}
