package id.blackpearl.mobile.core.session

import id.blackpearl.mobile.PlatformServices
import id.blackpearl.mobile.core.logging.AppLogger
import id.blackpearl.mobile.core.logging.error
import id.blackpearl.mobile.core.logging.warn
import id.blackpearl.mobile.core.network.ApiFailure
import id.blackpearl.mobile.core.network.AppApi
import id.blackpearl.mobile.core.network.Profile
import id.blackpearl.mobile.core.network.ProfileEdit
import id.blackpearl.mobile.core.network.ProfileInput
import id.blackpearl.mobile.core.network.Tokens
import id.blackpearl.mobile.core.network.UserFormInput
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlin.io.encoding.Base64
import kotlin.io.encoding.ExperimentalEncodingApi

sealed interface SessionState {
    data object Starting : SessionState
    data class Retry(val message: String) : SessionState
    data object SignedOut : SessionState
    data class SignedIn(val profile: Profile) : SessionState
}

class SessionRepository(private val api: AppApi, private val platform: PlatformServices) {
    private val lock = Mutex()
    private var tokens: Tokens? = null
    private var generation = 0L
    private val mutableState = MutableStateFlow<SessionState>(SessionState.Starting)
    val state = mutableState.asStateFlow()

    suspend fun restore() = lock.withLock {
        mutableState.value = SessionState.Starting
        try {
            val saved = platform.readRefreshToken()
            if (saved.isNullOrBlank()) {
                mutableState.value = SessionState.SignedOut
            } else {
                // Use the already rotated token in memory if a previous profile request failed.
                val current = tokens ?: api.refresh(saved).also(::store)
                loadProfile(current.access)
            }
        } catch (error: CancellationException) {
            throw error
        } catch (error: ApiFailure) {
            AppLogger.warn("SessionRepository", "Session restore failed unauthorized=${error.unauthorized} message=${error.message}")
            if (error.unauthorized) {
                try {
                    clear()
                } catch (clearError: Exception) {
                    AppLogger.error("SessionRepository", "Failed to clear unauthorized session", clearError)
                    mutableState.value = SessionState.Retry("Sesi lama tidak dapat dihapus. Coba lagi.")
                }
            } else mutableState.value = SessionState.Retry(error.message.orEmpty())
        } catch (error: Exception) {
            AppLogger.error("SessionRepository", "Unexpected error during session restore", error)
            mutableState.value = SessionState.Retry("Sesi belum dapat dipulihkan. Coba lagi.")
        }
    }

    suspend fun login(identifier: String, password: String) = lock.withLock {
        requireSignedOut()
        establish(api.login(identifier, password))
    }

    suspend fun loginWithGoogle() {
        val proof = platform.googleIdToken() ?: return
        lock.withLock {
            requireSignedOut()
            establish(api.google(proof))
        }
    }

    suspend fun requestReset(email: String) = api.requestReset(email)

    suspend fun completeProfile(input: ProfileInput) = authorized { access ->
        // The successful mutation replaces the restricted session on the backend.
        val newTokens = api.completeProfile(access, input)
        lock.withLock {
            if (tokens?.access != access) throw ApiFailure("Sesi telah berubah.")
            establish(newTokens)
        }
    }

    suspend fun overview(page: Int) = authorized { api.dashboard(it, page) }
    suspend fun markRead(id: String) = authorized { api.markRead(it, id) }
    suspend fun inbox(page: Int) = authorized { api.inbox(it, page) }
    suspend fun users(page: Int, search: String?, isDeleted: Boolean) = authorized { api.users(it, page, search, isDeleted) }
    suspend fun userDetail(id: String, isDeleted: Boolean) = authorized { api.userDetail(it, id, isDeleted) }
    suspend fun userFormOptions() = authorized { api.userFormOptions(it) }
    suspend fun createUser(input: UserFormInput) = authorized { api.createUser(it, input) }
    suspend fun updateUser(id: String, input: UserFormInput) = authorized { api.updateUser(it, id, input) }
    suspend fun deleteUser(id: String) = authorized { api.deleteUser(it, id) }
    suspend fun restoreUser(id: String) = authorized { api.restoreUser(it, id) }
    suspend fun forceDeleteUser(id: String) = authorized { api.forceDeleteUser(it, id) }
    suspend fun tenants() = authorized { api.tenants(it) }

    suspend fun setActiveRole(roleCode: String, unitId: String?) = authorized { access ->
        val newTokens = api.setActiveRole(access, roleCode, unitId)
        lock.withLock {
            if (tokens?.access != access) throw ApiFailure("Sesi telah berubah.")
            establish(newTokens)
        }
    }

    suspend fun setActiveTenant(tenantId: String) = authorized { access ->
        val newTokens = api.setActiveTenant(access, tenantId)
        lock.withLock {
            if (tokens?.access != access) throw ApiFailure("Sesi telah berubah.")
            establish(newTokens)
        }
    }

    suspend fun impersonate(targetUserId: String) = authorized { access ->
        val newTokens = api.impersonate(access, targetUserId)
        lock.withLock {
            if (tokens?.access != access) throw ApiFailure("Sesi telah berubah.")
            establish(newTokens)
        }
    }

    suspend fun exitImpersonate() = authorized { access ->
        val newTokens = api.exitImpersonate(access)
        lock.withLock {
            if (tokens?.access != access) throw ApiFailure("Sesi telah berubah.")
            establish(newTokens)
        }
    }

    suspend fun updateProfile(input: ProfileEdit) {
        val revision = lock.withLock {
            if (mutableState.value !is SessionState.SignedIn) throw ApiFailure("Silakan masuk lagi.")
            generation
        }
        val saved = authorized(expectedGeneration = revision) { api.updateProfile(it, input) }
        lock.withLock {
            val current = mutableState.value as? SessionState.SignedIn
            if (revision != generation || current == null || current.profile.id != saved.id) {
                throw ApiFailure("Sesi telah berubah.")
            }
            mutableState.value = SessionState.SignedIn(current.profile.copy(
                firstName = saved.firstName,
                lastName = saved.lastName,
                name = saved.name,
                phone = saved.phone,
                authorProfileUrl = saved.authorProfileUrl,
                authorBio = saved.authorBio,
                authorInstagramHandle = saved.authorInstagramHandle,
                authorXHandle = saved.authorXHandle,
                authorFacebookHandle = saved.authorFacebookHandle,
                authorYouTubeHandle = saved.authorYouTubeHandle,
                authorTikTokHandle = saved.authorTikTokHandle,
            ))
        }
    }

    suspend fun logout() {
        val old = lock.withLock {
            val previous = tokens
            clear()
            previous
        }
        // Local sign-out must work offline; revocation is attempted when the server is reachable.
        if (old?.sessionId != null) {
            try {
                api.revoke(old.access, old.sessionId)
            } catch (error: CancellationException) {
                throw error
            } catch (_: Exception) {
                // The device no longer stores this session.
            }
        }
    }

    private fun requireSignedOut() {
        if (mutableState.value != SessionState.SignedOut) throw ApiFailure("Sesi telah berubah.")
    }

    private fun store(value: Tokens) {
        platform.writeRefreshToken(value.refresh)
        tokens = value
    }

    private fun clear() {
        platform.writeRefreshToken(null)
        generation += 1
        tokens = null
        mutableState.value = SessionState.SignedOut
    }

    private suspend fun establish(value: Tokens) {
        store(value)
        generation += 1
        try {
            loadProfile(value.access)
        } catch (error: CancellationException) {
            throw error
        } catch (error: Exception) {
            mutableState.value = SessionState.Retry(
                (error as? ApiFailure)?.message ?: "Profil belum dapat dimuat. Coba lagi.",
            )
        }
    }

    private suspend fun loadProfile(access: String) {
        val base = api.profile(access)
        val tenantCtx = if (!base.needsOnboarding) runCatching { api.tenantContext(access) }.getOrNull() else null
        mutableState.value = SessionState.SignedIn(
            base.copy(
                activeTenantId = tenantCtx?.activeTenant?.id ?: base.activeTenantId,
                activeTenantName = tenantCtx?.activeTenant?.name,
                tenants = tenantCtx?.myTenants.orEmpty(),
                isImpersonating = isImpersonatedToken(access),
            ),
        )
    }

    @OptIn(ExperimentalEncodingApi::class)
    private fun isImpersonatedToken(access: String): Boolean = runCatching {
        val payloadSegment = access.split(".").getOrNull(1) ?: return false
        val padded = payloadSegment.padEnd(payloadSegment.length + ((4 - (payloadSegment.length % 4)) % 4), '=')
        val decoded = Base64.UrlSafe.decode(padded).decodeToString()
        val obj = Json.parseToJsonElement(decoded).jsonObject
        !obj["impersonatedByUserId"]?.jsonPrimitive?.contentOrNull.isNullOrBlank()
    }.getOrDefault(false)

    private suspend fun <T> authorized(expectedGeneration: Long? = null, action: suspend (String) -> T): T {
        val (original, revision) = lock.withLock {
            if (expectedGeneration != null && expectedGeneration != generation) throw ApiFailure("Sesi telah berubah.")
            (tokens ?: throw ApiFailure("Silakan masuk lagi.", unauthorized = true)) to generation
        }
        try {
            return action(original.access)
        } catch (error: ApiFailure) {
            if (!error.unauthorized) throw error
        }
        val next = lock.withLock {
            if (revision != generation) throw ApiFailure("Sesi telah berubah.")
            val current = tokens ?: throw ApiFailure("Silakan masuk lagi.", unauthorized = true)
            if (current.access != original.access) current else {
                try {
                    api.refresh(current.refresh).also(::store)
                } catch (error: ApiFailure) {
                    if (error.unauthorized) clear()
                    throw error
                }
            }
        }
        return action(next.access)
    }
}
