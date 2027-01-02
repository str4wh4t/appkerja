package id.blackpearl.mobile.core.session

import id.blackpearl.mobile.PlatformServices
import id.blackpearl.mobile.core.network.ApiFailure
import id.blackpearl.mobile.core.network.AppApi
import id.blackpearl.mobile.core.network.InboxPage
import id.blackpearl.mobile.core.network.Overview
import id.blackpearl.mobile.core.network.Profile
import id.blackpearl.mobile.core.network.ProfileEdit
import id.blackpearl.mobile.core.network.ProfileInput
import id.blackpearl.mobile.core.network.Tokens
import id.blackpearl.mobile.core.network.UpdatedProfile
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.async
import kotlinx.coroutines.delay
import kotlinx.coroutines.test.runTest
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertIs
import kotlin.test.assertNull
import kotlin.test.assertTrue

class SessionRepositoryTest {
    @Test
    fun rejectedRefreshClearsAnExpiredSession() = runTest {
        val device = Device("expired")
        val api = FakeApi().apply { refreshFailure = ApiFailure("Expired", unauthorized = true) }
        val repository = SessionRepository(api, device)
        repository.restore()
        assertEquals(SessionState.SignedOut, repository.state.value)
        assertNull(device.saved)
    }

    @Test
    fun networkFailureDoesNotDeleteSavedSession() = runTest {
        val device = Device("previous")
        val api = FakeApi().apply { refreshFailure = ApiFailure("Offline") }
        val repository = SessionRepository(api, device)
        repository.restore()
        assertIs<SessionState.Retry>(repository.state.value)
        assertEquals("previous", device.saved)
    }

    @Test
    fun failedProfileLoadUsesRotatedTokenOnRetry() = runTest {
        val device = Device("previous")
        val api = FakeApi().apply { profileFailure = ApiFailure("Offline") }
        val repository = SessionRepository(api, device)
        repository.restore()
        assertIs<SessionState.Retry>(repository.state.value)
        assertEquals("refresh-1", device.saved)
        api.profileFailure = null
        repository.restore()
        assertIs<SessionState.SignedIn>(repository.state.value)
        assertEquals(1, api.refreshes)
    }

    @Test
    fun concurrentExpiredRequestsShareOneRefresh() = runTest {
        val api = FakeApi().apply { dashboardNeedsRefresh = true }
        val device = Device()
        val repository = SessionRepository(api, device)
        repository.restore()
        repository.login("person", "example")
        val first = async { repository.overview(1) }
        val second = async { repository.overview(1) }
        assertEquals(0, first.await().unread)
        assertEquals(0, second.await().unread)
        assertEquals(1, api.refreshes)
        assertEquals("refresh-1", device.saved)
    }

    @Test
    fun googleCancellationAndOnboardingUseExistingSessionRules() = runTest {
        val device = Device()
        val api = FakeApi().apply { onboarding = true }
        val repository = SessionRepository(api, device)
        repository.restore()
        repository.loginWithGoogle()
        assertEquals(SessionState.SignedOut, repository.state.value)
        assertNull(device.saved)

        device.googleToken = "test-provider-token"
        repository.loginWithGoogle()
        assertTrue(assertIs<SessionState.SignedIn>(repository.state.value).profile.needsOnboarding)
        repository.completeProfile(ProfileInput("Name", "", "username", "08123456789"))
        assertEquals(false, assertIs<SessionState.SignedIn>(repository.state.value).profile.needsOnboarding)
        assertEquals("full-refresh", device.saved)

        repository.logout()
        assertEquals(SessionState.SignedOut, repository.state.value)
        assertNull(device.saved)
        assertEquals("sid", api.revoked)
    }

    @Test
    fun updatesProfileWithoutReplacingRoleOrSession() = runTest {
        val device = Device()
        val repository = SessionRepository(FakeApi(), device)
        repository.restore()
        repository.login("person", "example")

        repository.updateProfile(ProfileEdit("Nama Baru", null, "08123456789"))

        val profile = assertIs<SessionState.SignedIn>(repository.state.value).profile
        assertEquals("Nama Baru", profile.name)
        assertNull(profile.lastName)
        assertEquals("08123456789", profile.phone)
        assertEquals("guest", profile.role)
        assertEquals("dev@example.invalid", profile.email)
        assertEquals("refresh", device.saved)
    }

    @Test
    fun profileResponseCannotRestoreLoggedOutState() = runTest {
        val started = CompletableDeferred<Unit>()
        val response = CompletableDeferred<Unit>()
        val api = FakeApi().apply {
            beforeProfileUpdate = { started.complete(Unit); response.await() }
        }
        val repository = SessionRepository(api, Device())
        repository.restore()
        repository.login("person", "example")
        val update = async { runCatching { repository.updateProfile(ProfileEdit("Name", null, "08123456789")) } }
        started.await()
        repository.logout()
        response.complete(Unit)
        assertIs<ApiFailure>(update.await().exceptionOrNull())
        assertEquals(SessionState.SignedOut, repository.state.value)
    }

    private class Device(var saved: String? = null) : PlatformServices {
        var googleToken: String? = null
        override suspend fun googleIdToken() = googleToken
        override fun readRefreshToken() = saved
        override fun writeRefreshToken(token: String?) { saved = token }
    }

    private class FakeApi : AppApi {
        var profileFailure: ApiFailure? = null
        var refreshFailure: ApiFailure? = null
        var dashboardNeedsRefresh = false
        var onboarding = false
        var refreshes = 0
        var revoked: String? = null
        var beforeProfileUpdate: suspend () -> Unit = {}
        override suspend fun login(identifier: String, password: String) = Tokens("login", "refresh", "sid")
        override suspend fun google(idToken: String) = Tokens("google", "google-refresh", "sid")
        override suspend fun refresh(token: String): Tokens {
            refreshFailure?.let { throw it }
            delay(10)
            refreshes++
            return Tokens("fresh", "refresh-$refreshes", "sid")
        }
        override suspend fun profile(access: String): Profile {
            profileFailure?.let { throw it }
            return Profile("id", "username", "dev@example.invalid", null, null, null, null, "guest", onboarding)
        }
        override suspend fun updateProfile(access: String, input: ProfileEdit): UpdatedProfile {
            beforeProfileUpdate()
            return UpdatedProfile("id", input.firstName, input.lastName, input.firstName, input.phone)
        }
        override suspend fun inbox(access: String, page: Int) = InboxPage(emptyList(), false)
        override suspend fun requestReset(email: String) = Unit
        override suspend fun completeProfile(access: String, input: ProfileInput): Tokens {
            onboarding = false
            return Tokens("full", "full-refresh", "sid")
        }
        override suspend fun revoke(access: String, sessionId: String) { revoked = sessionId }
        override suspend fun dashboard(access: String, page: Int): Overview {
            if (dashboardNeedsRefresh && access != "fresh") throw ApiFailure("Expired", unauthorized = true)
            return Overview(0, emptyList(), false)
        }
        override suspend fun markRead(access: String, id: String) = Unit
        override suspend fun setActiveRole(access: String, roleCode: String, unitId: String?) = Tokens("role-access", "role-refresh", "sid")
        override suspend fun tenantContext(access: String) =
            id.blackpearl.mobile.core.network.TenantContext(null, emptyList())
        override suspend fun setActiveTenant(access: String, tenantId: String) = Tokens("tenant-access", "tenant-refresh", "sid")
        override suspend fun impersonate(access: String, targetUserId: String) = Tokens("imp-access", "imp-refresh", "sid")
        override suspend fun exitImpersonate(access: String) = Tokens("exit-access", "exit-refresh", "sid")
        override suspend fun users(access: String, page: Int, search: String?, isDeleted: Boolean) =
            id.blackpearl.mobile.core.network.UserDirectoryPage(emptyList(), 0, page, 1, false)
        override suspend fun userDetail(access: String, id: String, isDeleted: Boolean) =
            throw ApiFailure("Not implemented")
        override suspend fun userFormOptions(access: String) =
            id.blackpearl.mobile.core.network.UserFormOptions(emptyList(), emptyList())
        override suspend fun createUser(access: String, input: id.blackpearl.mobile.core.network.UserFormInput) = "new-id"
        override suspend fun updateUser(access: String, id: String, input: id.blackpearl.mobile.core.network.UserFormInput) = Unit
        override suspend fun deleteUser(access: String, id: String) = Unit
        override suspend fun restoreUser(access: String, id: String) = Unit
        override suspend fun forceDeleteUser(access: String, id: String) = Unit
        override suspend fun tenants(access: String) =
            emptyList<id.blackpearl.mobile.core.network.TenantDirectoryItem>()
    }
}
