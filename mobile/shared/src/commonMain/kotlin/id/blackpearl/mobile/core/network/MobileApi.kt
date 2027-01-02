package id.blackpearl.mobile.core.network

import com.apollographql.apollo.ApolloCall
import com.apollographql.apollo.ApolloClient
import com.apollographql.apollo.api.Operation
import com.apollographql.apollo.api.Optional
import com.apollographql.apollo.exception.ApolloHttpException
import com.apollographql.apollo.network.http.DefaultHttpEngine
import id.blackpearl.mobile.core.logging.AppLogger
import id.blackpearl.mobile.core.logging.error
import id.blackpearl.mobile.core.logging.warn
import id.blackpearl.mobile.graphql.ActiveAndMyTenantsQuery
import id.blackpearl.mobile.graphql.CompleteProfileMutation
import id.blackpearl.mobile.graphql.CreateUserMutation
import id.blackpearl.mobile.graphql.DashboardQuery
import id.blackpearl.mobile.graphql.DeleteUserMutation
import id.blackpearl.mobile.graphql.ExitImpersonateUserMutation
import id.blackpearl.mobile.graphql.ForceDeleteUserMutation
import id.blackpearl.mobile.graphql.ImpersonateUserMutation
import id.blackpearl.mobile.graphql.InboxQuery
import id.blackpearl.mobile.graphql.LoginMutation
import id.blackpearl.mobile.graphql.ProfileQuery
import id.blackpearl.mobile.graphql.ReadNotificationMutation
import id.blackpearl.mobile.graphql.RefreshMutation
import id.blackpearl.mobile.graphql.RequestResetMutation
import id.blackpearl.mobile.graphql.RestoreUserMutation
import id.blackpearl.mobile.graphql.RevokeSessionMutation
import id.blackpearl.mobile.graphql.SetActiveRoleMutation
import id.blackpearl.mobile.graphql.SetActiveTenantMutation
import id.blackpearl.mobile.graphql.TenantsQuery
import id.blackpearl.mobile.graphql.UpdateProfileMutation
import id.blackpearl.mobile.graphql.UpdateUserMutation
import id.blackpearl.mobile.graphql.UserDetailQuery
import id.blackpearl.mobile.graphql.UserFormOptionsQuery
import id.blackpearl.mobile.graphql.UsersQuery
import id.blackpearl.mobile.graphql.type.AuthCompleteSsoOnboardingInput
import id.blackpearl.mobile.graphql.type.AuthEmailInput
import id.blackpearl.mobile.graphql.type.AuthLoginInput
import id.blackpearl.mobile.graphql.type.AuthRefreshTokenInput
import id.blackpearl.mobile.graphql.type.AuthRevokeSessionInput
import id.blackpearl.mobile.graphql.type.AuthSetActiveRoleInput
import id.blackpearl.mobile.graphql.type.AuthSetActiveTenantInput
import id.blackpearl.mobile.graphql.type.NotificationFindAllPaginationInput
import id.blackpearl.mobile.graphql.type.MessageThreadPaginationInput
import id.blackpearl.mobile.graphql.type.UserCreateInput
import id.blackpearl.mobile.graphql.type.UserPaginationInput
import id.blackpearl.mobile.graphql.type.UserUpdateInput
import id.blackpearl.mobile.graphql.type.UsersOwnUpdateProfileInput
import io.ktor.client.HttpClient
import io.ktor.client.call.body
import io.ktor.client.plugins.HttpTimeout
import io.ktor.client.plugins.contentnegotiation.ContentNegotiation
import io.ktor.client.request.post
import io.ktor.client.request.setBody
import io.ktor.http.ContentType
import io.ktor.http.Url
import io.ktor.http.URLProtocol
import io.ktor.http.contentType
import io.ktor.serialization.kotlinx.json.json
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.withTimeout
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlin.time.TimeSource

data class Tokens(val access: String, val refresh: String, val sessionId: String?)
data class RoleScopeOption(val unitId: String, val label: String)
data class UserRoleOption(
    val code: String,
    val name: String,
    val permissions: List<String>,
    val unitScopes: List<RoleScopeOption>,
)
data class TenantOption(val id: String, val code: String, val name: String)
data class TenantContext(val activeTenant: TenantOption?, val myTenants: List<TenantOption>)
data class Profile(
    val id: String,
    val username: String,
    val email: String,
    val firstName: String?,
    val lastName: String?,
    val name: String?,
    val phone: String?,
    val role: String?,
    val needsOnboarding: Boolean,
    val activeUnitId: String? = null,
    val roles: List<UserRoleOption> = emptyList(),
    val activeTenantId: String? = null,
    val activeTenantName: String? = null,
    val tenants: List<TenantOption> = emptyList(),
    val isImpersonating: Boolean = false,
    val authorProfileUrl: String? = null,
    val authorBio: String? = null,
    val authorInstagramHandle: String? = null,
    val authorXHandle: String? = null,
    val authorFacebookHandle: String? = null,
    val authorYouTubeHandle: String? = null,
    val authorTikTokHandle: String? = null,
) {
    fun hasPermission(code: String): Boolean {
        if (role == "superadmin") return true
        val current = roles.firstOrNull { it.code == role } ?: return false
        return current.permissions.contains("*") || current.permissions.contains(code)
    }
}
data class UserDirectoryRole(val id: Int, val code: String, val name: String)
data class UserStatusOption(val id: Int, val code: String, val name: String)
data class UserFormOptions(val roles: List<UserDirectoryRole>, val statuses: List<UserStatusOption>)
data class UserDirectoryItem(
    val id: String,
    val username: String,
    val email: String,
    val fullname: String?,
    val isEmailVerified: Boolean,
    val statusName: String?,
    val roles: List<UserDirectoryRole>,
)
data class UserDetail(
    val id: String,
    val username: String,
    val email: String,
    val firstName: String?,
    val lastName: String?,
    val fullname: String?,
    val phone: String?,
    val isEmailVerified: Boolean,
    val lastLoginAt: String?,
    val statusId: Int?,
    val statusName: String?,
    val roles: List<UserDirectoryRole>,
    val authorProfileUrl: String?,
    val authorBio: String?,
    val authorInstagramHandle: String?,
    val authorXHandle: String?,
    val authorFacebookHandle: String?,
    val authorYouTubeHandle: String?,
    val authorTikTokHandle: String?,
)
data class UserFormInput(
    val username: String,
    val email: String,
    val firstName: String,
    val lastName: String?,
    val phone: String,
    val statusId: Int,
    val roleIds: List<Int>,
    val authorProfileUrl: String? = null,
    val authorBio: String? = null,
    val authorInstagramHandle: String? = null,
    val authorXHandle: String? = null,
    val authorFacebookHandle: String? = null,
    val authorYouTubeHandle: String? = null,
    val authorTikTokHandle: String? = null,
)
data class UserDirectoryPage(
    val items: List<UserDirectoryItem>,
    val total: Int,
    val page: Int,
    val totalPages: Int,
    val hasMore: Boolean,
)
data class TenantDirectoryItem(
    val id: String,
    val code: String,
    val name: String,
    val summary: String?,
    val siteName: String?,
    val publicContactEmail: String?,
    val publicContactPhone: String?,
)
data class ProfileInput(val firstName: String, val lastName: String, val username: String, val phone: String)
data class ProfileEdit(
    val firstName: String,
    val lastName: String?,
    val phone: String,
    val authorProfileUrl: String? = null,
    val authorBio: String? = null,
    val authorInstagramHandle: String? = null,
    val authorXHandle: String? = null,
    val authorFacebookHandle: String? = null,
    val authorYouTubeHandle: String? = null,
    val authorTikTokHandle: String? = null,
)
data class UpdatedProfile(
    val id: String,
    val firstName: String?,
    val lastName: String?,
    val name: String?,
    val phone: String?,
    val authorProfileUrl: String? = null,
    val authorBio: String? = null,
    val authorInstagramHandle: String? = null,
    val authorXHandle: String? = null,
    val authorFacebookHandle: String? = null,
    val authorYouTubeHandle: String? = null,
    val authorTikTokHandle: String? = null,
)
data class Notice(val id: String, val title: String, val body: String?, val unread: Boolean)
data class Overview(val unread: Int, val notices: List<Notice>, val hasMore: Boolean)
data class InboxItem(val id: String, val subject: String, val sender: String, val preview: String?, val unread: Int)
data class InboxPage(val items: List<InboxItem>, val hasMore: Boolean)

class ApiFailure(message: String, val unauthorized: Boolean = false) : Exception(message)

private const val CONNECTION_ERROR = "Tidak bisa terhubung ke server. Periksa koneksi dan coba lagi."
private const val API_CONNECT_TIMEOUT_MS = 10_000L
private const val API_REQUEST_TIMEOUT_MS = 15_000L

@Serializable
private data class GoogleInput(val idToken: String)

@Serializable
private data class GoogleSession(
    @SerialName("access_token") val access: String,
    @SerialName("refresh_token") val refresh: String,
    val sessionId: String? = null,
)

interface AppApi {
    suspend fun login(identifier: String, password: String): Tokens
    suspend fun google(idToken: String): Tokens
    suspend fun refresh(token: String): Tokens
    suspend fun profile(access: String): Profile
    suspend fun updateProfile(access: String, input: ProfileEdit): UpdatedProfile
    suspend fun inbox(access: String, page: Int): InboxPage
    suspend fun requestReset(email: String)
    suspend fun completeProfile(access: String, input: ProfileInput): Tokens
    suspend fun revoke(access: String, sessionId: String)
    suspend fun dashboard(access: String, page: Int): Overview
    suspend fun markRead(access: String, id: String)
    suspend fun setActiveRole(access: String, roleCode: String, unitId: String?): Tokens
    suspend fun tenantContext(access: String): TenantContext
    suspend fun setActiveTenant(access: String, tenantId: String): Tokens
    suspend fun impersonate(access: String, targetUserId: String): Tokens
    suspend fun exitImpersonate(access: String): Tokens
    suspend fun users(access: String, page: Int, search: String?, isDeleted: Boolean): UserDirectoryPage
    suspend fun userDetail(access: String, id: String, isDeleted: Boolean): UserDetail
    suspend fun userFormOptions(access: String): UserFormOptions
    suspend fun createUser(access: String, input: UserFormInput): String
    suspend fun updateUser(access: String, id: String, input: UserFormInput)
    suspend fun deleteUser(access: String, id: String)
    suspend fun restoreUser(access: String, id: String)
    suspend fun forceDeleteUser(access: String, id: String)
    suspend fun tenants(access: String): List<TenantDirectoryItem>
}

class MobileApi(baseUrl: String, isDebug: Boolean) : AppApi {
    private val base = baseUrl.trim().trimEnd('/').also {
        require(it.substringAfter("://", "").substringBefore('/').isNotBlank())
        val url = Url(it)
        require(it.startsWith("https://") || (isDebug && it.startsWith("http://")))
        require(url.protocol == URLProtocol.HTTPS || (isDebug && url.protocol == URLProtocol.HTTP))
        require(url.host.isNotBlank() && url.user == null && url.password == null)
        require(url.parameters.isEmpty() && url.fragment.isEmpty())
    }

    private val apollo = ApolloClient.Builder()
        .serverUrl("$base/graphql")
        .httpEngine(DefaultHttpEngine(timeoutMillis = API_REQUEST_TIMEOUT_MS))
        .build()
    private val rest = HttpClient {
        followRedirects = false
        install(HttpTimeout) {
            requestTimeoutMillis = API_REQUEST_TIMEOUT_MS
            connectTimeoutMillis = API_CONNECT_TIMEOUT_MS
        }
        install(ContentNegotiation) { json(Json { ignoreUnknownKeys = true }) }
    }

    override suspend fun login(identifier: String, password: String): Tokens =
        apollo.mutation(LoginMutation(AuthLoginInput(identifier, password))).read()
            .authLogin.fullSession.let { Tokens(it.access_token, it.refresh_token, it.sessionId) }

    override suspend fun google(idToken: String): Tokens {
        val started = TimeSource.Monotonic.markNow()
        val response = try {
            rest.post("$base/auth/google/native") {
                contentType(ContentType.Application.Json)
                setBody(GoogleInput(idToken))
            }
        } catch (error: CancellationException) {
            throw error
        } catch (error: Exception) {
            AppLogger.error("MobileApi", "REST network failure path=/auth/google/native elapsedMs=${started.elapsedNow().inWholeMilliseconds}", error)
            throw ApiFailure(CONNECTION_ERROR)
        }
        if (response.status.value !in 200..299) {
            AppLogger.warn("MobileApi", "REST error path=/auth/google/native status=${response.status.value} elapsedMs=${started.elapsedNow().inWholeMilliseconds}")
            throw ApiFailure(when (response.status.value) {
                429 -> "Terlalu banyak percobaan masuk. Coba lagi nanti."
                401, 403 -> "Tidak bisa masuk dengan Google. Periksa akun dan verifikasi email Anda."
                else -> "Login Google belum tersedia. Coba lagi nanti."
            })
        }
        return response.body<GoogleSession>().let { Tokens(it.access, it.refresh, it.sessionId) }
    }

    override suspend fun refresh(token: String): Tokens =
        apollo.mutation(RefreshMutation(AuthRefreshTokenInput(token))).read()
            .authRefreshToken.let { Tokens(it.access_token, it.refresh_token, it.sessionId) }

    override suspend fun profile(access: String): Profile =
        apollo.query(ProfileQuery()).read(access).usersMe?.let {
            Profile(
                id = it.id,
                username = it.username,
                email = it.email,
                firstName = it.firstName,
                lastName = it.lastName,
                name = it.fullname,
                phone = it.phone,
                role = it.activeRoleCode,
                needsOnboarding = it.needsGoogleProfileCompletion,
                activeUnitId = it.activeUnitId,
                activeTenantId = it.activeTenantId,
                authorProfileUrl = it.authorProfileUrl,
                authorBio = it.authorBio,
                authorInstagramHandle = it.authorInstagramHandle,
                authorXHandle = it.authorXHandle,
                authorFacebookHandle = it.authorFacebookHandle,
                authorYouTubeHandle = it.authorYouTubeHandle,
                authorTikTokHandle = it.authorTikTokHandle,
                roles = it.roles.map { r ->
                    UserRoleOption(
                        code = r.code,
                        name = r.name,
                        permissions = r.permissions.orEmpty().map { p -> p.code },
                        unitScopes = r.unitScopes.orEmpty().map { s -> RoleScopeOption(s.unitId, s.label) },
                    )
                },
            )
        } ?: throw ApiFailure("Sesi Anda sudah berakhir. Silakan masuk lagi.", unauthorized = true)

    override suspend fun updateProfile(access: String, input: ProfileEdit): UpdatedProfile =
        apollo.mutation(UpdateProfileMutation(UsersOwnUpdateProfileInput(
            firstName = input.firstName,
            lastName = Optional.present(input.lastName),
            phone = input.phone,
            authorProfileUrl = Optional.present(input.authorProfileUrl),
            authorBio = Optional.present(input.authorBio),
            authorInstagramHandle = Optional.present(input.authorInstagramHandle),
            authorXHandle = Optional.present(input.authorXHandle),
            authorFacebookHandle = Optional.present(input.authorFacebookHandle),
            authorYouTubeHandle = Optional.present(input.authorYouTubeHandle),
            authorTikTokHandle = Optional.present(input.authorTikTokHandle),
        ))).read(access).usersOwnUpdateProfile?.let {
            UpdatedProfile(
                id = it.id,
                firstName = it.firstName,
                lastName = it.lastName,
                name = it.fullname,
                phone = it.phone,
                authorProfileUrl = it.authorProfileUrl,
                authorBio = it.authorBio,
                authorInstagramHandle = it.authorInstagramHandle,
                authorXHandle = it.authorXHandle,
                authorFacebookHandle = it.authorFacebookHandle,
                authorYouTubeHandle = it.authorYouTubeHandle,
                authorTikTokHandle = it.authorTikTokHandle,
            )
        } ?: throw ApiFailure("Profil belum dapat diperbarui.")

    override suspend fun inbox(access: String, page: Int): InboxPage =
        apollo.query(InboxQuery(MessageThreadPaginationInput(
            page = Optional.present(page), limit = Optional.present(15),
        ))).read(access).messagesFindAllPaginated.let { result ->
            InboxPage(result.data.map {
                InboxItem(it.id, it.subject, it.counterpart.fullname?.takeIf(String::isNotBlank)
                    ?: it.counterpart.username, it.preview, it.unreadCount)
            }, result.hasNextPage)
        }

    override suspend fun requestReset(email: String) {
        if (!apollo.mutation(RequestResetMutation(AuthEmailInput(email))).read().authRequestPasswordReset) {
            throw ApiFailure("Permintaan belum dapat diproses. Coba lagi.")
        }
    }

    override suspend fun completeProfile(access: String, input: ProfileInput): Tokens =
        apollo.mutation(CompleteProfileMutation(AuthCompleteSsoOnboardingInput(
            firstName = input.firstName,
            lastName = Optional.present(input.lastName.ifBlank { null }),
            username = input.username,
            phone = input.phone,
        ))).read(access).authCompleteSsoOnboarding.fullSession
            .let { Tokens(it.access_token, it.refresh_token, it.sessionId) }

    override suspend fun revoke(access: String, sessionId: String) {
        apollo.mutation(RevokeSessionMutation(AuthRevokeSessionInput(sessionId))).read(access)
    }

    override suspend fun dashboard(access: String, page: Int): Overview =
        apollo.query(DashboardQuery(NotificationFindAllPaginationInput(
            page = Optional.present(page), limit = Optional.present(15),
        ))).read(access).let {
            val notifications = it.notificationsFindAllPaginated
            Overview(it.notificationsCountUnread, notifications.data.map { item ->
                Notice(item.id, item.title, item.body, item.readAt == null)
            }, notifications.hasNextPage)
        }

    override suspend fun markRead(access: String, id: String) {
        apollo.mutation(ReadNotificationMutation(id)).read(access)
    }

    override suspend fun setActiveRole(access: String, roleCode: String, unitId: String?): Tokens =
        apollo.mutation(
            SetActiveRoleMutation(
                AuthSetActiveRoleInput(
                    activeRoleCode = roleCode,
                    activeUnitId = Optional.presentIfNotNull(unitId),
                ),
            ),
        ).read(access).authSetActiveRole.fullSession
            .let { Tokens(it.access_token, it.refresh_token, it.sessionId) }

    override suspend fun tenantContext(access: String): TenantContext =
        apollo.query(ActiveAndMyTenantsQuery()).read(access).let { res ->
            TenantContext(
                activeTenant = res.authActiveTenant?.let { TenantOption(it.id, it.code, it.name) },
                myTenants = res.authMyTenants.map { TenantOption(it.id, it.code, it.name) },
            )
        }

    override suspend fun setActiveTenant(access: String, tenantId: String): Tokens =
        apollo.mutation(SetActiveTenantMutation(AuthSetActiveTenantInput(activeTenantId = tenantId)))
            .read(access).authSetActiveTenant.fullSession
            .let { Tokens(it.access_token, it.refresh_token, it.sessionId) }

    override suspend fun impersonate(access: String, targetUserId: String): Tokens =
        apollo.mutation(ImpersonateUserMutation(targetUserId))
            .read(access).usersImpersonate.fullSession
            .let { Tokens(it.access_token, it.refresh_token, it.sessionId) }

    override suspend fun exitImpersonate(access: String): Tokens =
        apollo.mutation(ExitImpersonateUserMutation())
            .read(access).usersExitImpersonate.fullSession
            .let { Tokens(it.access_token, it.refresh_token, it.sessionId) }

    override suspend fun users(access: String, page: Int, search: String?, isDeleted: Boolean): UserDirectoryPage =
        apollo.query(
            UsersQuery(
                Optional.present(
                    UserPaginationInput(
                        page = Optional.present(page),
                        limit = Optional.present(20),
                        search = Optional.presentIfNotNull(search?.trim()?.takeIf { it.isNotEmpty() }),
                        sortBy = Optional.present("createdAt"),
                        descending = Optional.present(true),
                        isDeleted = Optional.present(isDeleted),
                    ),
                ),
            ),
        ).read(access).usersFindAllPaginated.let { res ->
            UserDirectoryPage(
                items = res.data.map { u ->
                    UserDirectoryItem(
                        id = u.id,
                        username = u.username,
                        email = u.email,
                        fullname = u.fullname,
                        isEmailVerified = u.isEmailVerified,
                        statusName = u.status.name,
                        roles = u.roles.map { r -> UserDirectoryRole(r.id, r.code, r.name) },
                    )
                },
                total = res.total,
                page = res.page,
                totalPages = res.totalPages,
                hasMore = res.hasNextPage,
            )
        }

    override suspend fun userDetail(access: String, id: String, isDeleted: Boolean): UserDetail =
        apollo.query(UserDetailQuery(id = id, isDeleted = Optional.present(isDeleted)))
            .read(access).usersFindOne?.let { u ->
                UserDetail(
                    id = u.id,
                    username = u.username,
                    email = u.email,
                    firstName = u.firstName,
                    lastName = u.lastName,
                    fullname = u.fullname,
                    phone = u.phone,
                    isEmailVerified = u.isEmailVerified,
                    lastLoginAt = u.lastLoginAt?.toString(),
                    statusId = u.status.id,
                    statusName = u.status.name,
                    roles = u.roles.map { r -> UserDirectoryRole(r.id, r.code, r.name) },
                    authorProfileUrl = u.authorProfileUrl,
                    authorBio = u.authorBio,
                    authorInstagramHandle = u.authorInstagramHandle,
                    authorXHandle = u.authorXHandle,
                    authorFacebookHandle = u.authorFacebookHandle,
                    authorYouTubeHandle = u.authorYouTubeHandle,
                    authorTikTokHandle = u.authorTikTokHandle,
                )
            } ?: throw ApiFailure("Data user tidak ditemukan.")

    override suspend fun userFormOptions(access: String): UserFormOptions =
        apollo.query(UserFormOptionsQuery()).read(access).let { res ->
            UserFormOptions(
                roles = res.rolesFindAll.map { UserDirectoryRole(it.id, it.code, it.name) },
                statuses = res.usersStatusesFindAll.map { UserStatusOption(it.id, it.code, it.name) },
            )
        }

    override suspend fun createUser(access: String, input: UserFormInput): String =
        apollo.mutation(
            CreateUserMutation(
                UserCreateInput(
                    username = input.username,
                    email = input.email,
                    firstName = input.firstName,
                    lastName = Optional.present(input.lastName),
                    phone = input.phone,
                    statusId = Optional.present(input.statusId.toDouble()),
                    roleIds = Optional.present(input.roleIds.map { it.toDouble() }),
                    authorProfileUrl = Optional.present(input.authorProfileUrl),
                    authorBio = Optional.present(input.authorBio),
                    authorInstagramHandle = Optional.present(input.authorInstagramHandle),
                    authorXHandle = Optional.present(input.authorXHandle),
                    authorFacebookHandle = Optional.present(input.authorFacebookHandle),
                    authorYouTubeHandle = Optional.present(input.authorYouTubeHandle),
                    authorTikTokHandle = Optional.present(input.authorTikTokHandle),
                ),
            ),
        ).read(access).usersCreate.id

    override suspend fun updateUser(access: String, id: String, input: UserFormInput) {
        apollo.mutation(
            UpdateUserMutation(
                id = id,
                input = UserUpdateInput(
                    firstName = Optional.present(input.firstName),
                    lastName = Optional.present(input.lastName),
                    phone = Optional.present(input.phone),
                    statusId = Optional.present(input.statusId.toDouble()),
                    roleIds = Optional.present(input.roleIds.map { it.toDouble() }),
                    authorProfileUrl = Optional.present(input.authorProfileUrl),
                    authorBio = Optional.present(input.authorBio),
                    authorInstagramHandle = Optional.present(input.authorInstagramHandle),
                    authorXHandle = Optional.present(input.authorXHandle),
                    authorFacebookHandle = Optional.present(input.authorFacebookHandle),
                    authorYouTubeHandle = Optional.present(input.authorYouTubeHandle),
                    authorTikTokHandle = Optional.present(input.authorTikTokHandle),
                ),
            ),
        ).read(access)
    }

    override suspend fun deleteUser(access: String, id: String) {
        if (!apollo.mutation(DeleteUserMutation(id)).read(access).usersDelete) {
            throw ApiFailure("User belum dapat dihapus.")
        }
    }

    override suspend fun restoreUser(access: String, id: String) {
        apollo.mutation(RestoreUserMutation(id)).read(access)
    }

    override suspend fun forceDeleteUser(access: String, id: String) {
        if (!apollo.mutation(ForceDeleteUserMutation(id)).read(access).usersForceDelete) {
            throw ApiFailure("User belum dapat dihapus permanen.")
        }
    }

    override suspend fun tenants(access: String): List<TenantDirectoryItem> =
        apollo.query(TenantsQuery(Optional.present(false))).read(access).tenantsFindAll.map { t ->
            TenantDirectoryItem(
                id = t.id,
                code = t.code,
                name = t.name,
                summary = t.description,
                siteName = t.siteName,
                publicContactEmail = t.publicContactEmail,
                publicContactPhone = t.publicContactPhone,
            )
        }

    private suspend fun <D : Operation.Data> ApolloCall<D>.read(access: String? = null): D {
        val operationName = operation.name()
        val started = TimeSource.Monotonic.markNow()
        val call = if (access == null) this else addHttpHeader("Authorization", "Bearer $access")
        val response = try {
            withTimeout(API_REQUEST_TIMEOUT_MS) { call.execute() }
        } catch (error: TimeoutCancellationException) {
            AppLogger.error("MobileApi", "GraphQL timeout op=$operationName elapsedMs=${started.elapsedNow().inWholeMilliseconds}", error)
            throw ApiFailure(CONNECTION_ERROR)
        }
        response.exception?.let {
            val httpStatus = (it as? ApolloHttpException)?.statusCode
            AppLogger.error("MobileApi", "GraphQL network failure op=$operationName status=${httpStatus ?: "-"} elapsedMs=${started.elapsedNow().inWholeMilliseconds}", it)
            if (httpStatus == 401) {
                throw ApiFailure("Sesi tidak valid.", unauthorized = true)
            }
            if (httpStatus == 429) {
                throw ApiFailure("Terlalu banyak permintaan. Coba lagi nanti.")
            }
            throw ApiFailure(CONNECTION_ERROR)
        }
        response.errors?.firstOrNull()?.let { error ->
            // BlackPearl's GraphQL formatter currently puts `code` beside `message`.
            val code = (error.extensions?.get("code") ?: error.nonStandardFields?.get("code"))?.toString()
            val status = error.extensions?.get("statusCode")?.toString()
            val unauthorized = code == "UNAUTHENTICATED" || status == "401"
            AppLogger.warn("MobileApi", "GraphQL error op=$operationName code=${code ?: "-"} status=${status ?: "-"} message=${error.message}")
            val message = when {
                code == "INTERNAL_SERVER_ERROR" || status?.startsWith("5") == true ->
                    "Server belum dapat memproses permintaan. Coba lagi nanti."
                code == "TOO_MANY_REQUESTS" || status == "429" ->
                    "Terlalu banyak permintaan. Coba lagi nanti."
                else -> error.message
            }
            throw ApiFailure(message, unauthorized)
        }
        return response.data ?: run {
            AppLogger.error("MobileApi", "GraphQL empty data op=$operationName elapsedMs=${started.elapsedNow().inWholeMilliseconds}")
            throw ApiFailure("Server tidak mengembalikan data.")
        }
    }

    fun close() {
        apollo.close()
        rest.close()
    }
}
