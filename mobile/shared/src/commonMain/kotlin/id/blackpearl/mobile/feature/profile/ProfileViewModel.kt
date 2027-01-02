package id.blackpearl.mobile.feature.profile

import id.blackpearl.mobile.core.network.ApiFailure
import id.blackpearl.mobile.core.network.ProfileEdit
import id.blackpearl.mobile.core.session.SessionRepository
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

data class ProfileEditState(
    val saving: Boolean = false,
    val saved: Boolean = false,
    val error: String? = null,
    val switchingRole: Boolean = false,
    val roleError: String? = null,
    val switchingTenant: Boolean = false,
    val tenantError: String? = null,
    val switchingSession: Boolean = false,
    val sessionError: String? = null,
)

class ProfileViewModel(private val repository: SessionRepository) {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private val mutableUi = MutableStateFlow(ProfileEditState())
    val ui: StateFlow<ProfileEditState> = mutableUi.asStateFlow()

    fun reset() {
        if (!mutableUi.value.saving && !mutableUi.value.switchingRole &&
            !mutableUi.value.switchingTenant && !mutableUi.value.switchingSession
        ) {
            mutableUi.value = ProfileEditState()
        }
    }

    fun switchRole(roleCode: String, unitId: String? = null) {
        if (mutableUi.value.switchingRole || mutableUi.value.switchingSession) return
        mutableUi.value = mutableUi.value.copy(switchingRole = true, roleError = null)
        scope.launch {
            try {
                repository.setActiveRole(roleCode, unitId)
                mutableUi.value = mutableUi.value.copy(switchingRole = false, roleError = null)
            } catch (error: CancellationException) {
                throw error
            } catch (error: Exception) {
                mutableUi.value = mutableUi.value.copy(
                    switchingRole = false,
                    roleError = (error as? ApiFailure)?.message ?: "Role belum bisa diubah.",
                )
            }
        }
    }

    fun switchTenant(tenantId: String) {
        if (mutableUi.value.switchingTenant || mutableUi.value.switchingSession) return
        mutableUi.value = mutableUi.value.copy(switchingTenant = true, tenantError = null)
        scope.launch {
            try {
                repository.setActiveTenant(tenantId)
                mutableUi.value = mutableUi.value.copy(switchingTenant = false, tenantError = null)
            } catch (error: CancellationException) {
                throw error
            } catch (error: Exception) {
                mutableUi.value = mutableUi.value.copy(
                    switchingTenant = false,
                    tenantError = (error as? ApiFailure)?.message ?: "Tenant belum bisa diubah.",
                )
            }
        }
    }

    fun impersonate(targetUserId: String) {
        if (mutableUi.value.switchingSession) return
        mutableUi.value = mutableUi.value.copy(switchingSession = true, sessionError = null)
        scope.launch {
            try {
                repository.impersonate(targetUserId)
                mutableUi.value = mutableUi.value.copy(switchingSession = false, sessionError = null)
            } catch (error: CancellationException) {
                throw error
            } catch (error: Exception) {
                mutableUi.value = mutableUi.value.copy(
                    switchingSession = false,
                    sessionError = (error as? ApiFailure)?.message ?: "Gagal melakukan impersonate.",
                )
            }
        }
    }

    fun exitImpersonate() {
        if (mutableUi.value.switchingSession) return
        mutableUi.value = mutableUi.value.copy(switchingSession = true, sessionError = null)
        scope.launch {
            try {
                repository.exitImpersonate()
                mutableUi.value = mutableUi.value.copy(switchingSession = false, sessionError = null)
            } catch (error: CancellationException) {
                throw error
            } catch (error: Exception) {
                mutableUi.value = mutableUi.value.copy(
                    switchingSession = false,
                    sessionError = (error as? ApiFailure)?.message ?: "Gagal keluar dari mode impersonate.",
                )
            }
        }
    }

    fun save(
        firstName: String,
        lastName: String,
        phone: String,
        authorProfileUrl: String = "",
        authorBio: String = "",
        authorInstagramHandle: String = "",
        authorXHandle: String = "",
        authorFacebookHandle: String = "",
        authorYouTubeHandle: String = "",
        authorTikTokHandle: String = "",
    ) {
        if (mutableUi.value.saving) return
        val input = ProfileEdit(
            firstName = firstName.trim(),
            lastName = lastName.trim().ifEmpty { null },
            phone = phone.trim(),
            authorProfileUrl = authorProfileUrl.trim().ifEmpty { null },
            authorBio = authorBio.trim().ifEmpty { null },
            authorInstagramHandle = authorInstagramHandle.trim().ifEmpty { null },
            authorXHandle = authorXHandle.trim().ifEmpty { null },
            authorFacebookHandle = authorFacebookHandle.trim().ifEmpty { null },
            authorYouTubeHandle = authorYouTubeHandle.trim().ifEmpty { null },
            authorTikTokHandle = authorTikTokHandle.trim().ifEmpty { null },
        )
        val validation = profileEditError(input)
        if (validation != null) {
            mutableUi.value = mutableUi.value.copy(saved = false, error = validation)
            return
        }
        mutableUi.value = mutableUi.value.copy(saving = true, saved = false, error = null)
        scope.launch {
            try {
                repository.updateProfile(input)
                mutableUi.value = mutableUi.value.copy(saving = false, saved = true, error = null)
            } catch (error: CancellationException) {
                throw error
            } catch (error: Exception) {
                mutableUi.value = mutableUi.value.copy(
                    saving = false,
                    saved = false,
                    error = (error as? ApiFailure)?.message ?: "Profil belum bisa diperbarui.",
                )
            }
        }
    }

    fun clear() {
        scope.cancel()
    }
}

fun profileEditError(input: ProfileEdit): String? = when {
    input.firstName.isBlank() -> "Nama depan wajib diisi."
    input.firstName.length > 255 || (input.lastName?.length ?: 0) > 255 -> "Nama maksimal 255 karakter per kolom."
    input.phone.length !in 8..20 || !Regex("""^\+?[0-9][0-9\s-]{7,19}$""").matches(input.phone) ->
        "Nomor telepon harus 8–20 karakter. Gunakan angka, spasi, tanda hubung, atau awalan +."
    else -> null
}
