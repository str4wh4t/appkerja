package id.blackpearl.mobile.feature.auth

import id.blackpearl.mobile.core.network.ApiFailure
import id.blackpearl.mobile.core.network.ProfileInput
import id.blackpearl.mobile.core.session.SessionRepository
import id.blackpearl.mobile.core.session.SessionState
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

enum class AuthAction { PASSWORD, GOOGLE, RESET, PROFILE, LOGOUT, RESTORE }

data class AuthUiState(
    val active: AuthAction? = null,
    val error: String? = null,
    val showReset: Boolean = false,
    val resetRequested: Boolean = false,
)

class AuthViewModel(private val repository: SessionRepository) {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    val session: StateFlow<SessionState> = repository.state
    private val mutableUi = MutableStateFlow(AuthUiState())
    val ui: StateFlow<AuthUiState> = mutableUi.asStateFlow()

    init { restore() }

    fun restore() = run(AuthAction.RESTORE) { repository.restore() }

    fun passwordLogin(identifier: String, password: String) {
        if (identifier.isBlank() || password.length < 6) {
            formError("Masukkan username atau email dan password minimal 6 karakter.")
            return
        }
        run(AuthAction.PASSWORD) { repository.login(identifier.trim(), password) }
    }

    fun googleLogin() = run(AuthAction.GOOGLE) { repository.loginWithGoogle() }

    fun changeResetScreen(show: Boolean) {
        if (mutableUi.value.active == null) mutableUi.value = AuthUiState(showReset = show)
    }

    fun reset(email: String) {
        if (!Regex("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$").matches(email.trim())) {
            formError("Masukkan alamat email yang valid.")
            return
        }
        run(AuthAction.RESET) {
            repository.requestReset(email.trim())
            mutableUi.update { it.copy(resetRequested = true) }
        }
    }

    fun completeProfile(first: String, last: String, username: String, phone: String) {
        val input = ProfileInput(first.trim(), last.trim(), username.trim(), phone.trim())
        val problem = when {
            input.firstName.length !in 1..255 -> "Nama depan wajib diisi (maksimal 255 karakter)."
            input.lastName.length > 255 -> "Nama belakang maksimal 255 karakter."
            !Regex("[A-Za-z0-9._-]{3,100}").matches(input.username) -> "Username harus 3–100 karakter: huruf, angka, titik, garis bawah, atau tanda hubung."
            input.phone.length !in 8..20 || !Regex("\\+?[0-9][0-9\\s-]{7,19}").matches(input.phone) -> "Masukkan nomor telepon yang valid."
            else -> null
        }
        if (problem != null) formError(problem)
        else run(AuthAction.PROFILE) { repository.completeProfile(input) }
    }

    fun logout() = run(AuthAction.LOGOUT) {
        repository.logout()
        mutableUi.update { it.copy(showReset = false, resetRequested = false) }
    }

    fun clear() {
        scope.cancel()
    }

    private fun formError(message: String) {
        if (mutableUi.value.active == null) mutableUi.update { it.copy(error = message) }
    }

    private fun run(action: AuthAction, operation: suspend () -> Unit) {
        if (mutableUi.value.active != null) return
        mutableUi.update { it.copy(active = action, error = null) }
        scope.launch {
            try {
                operation()
            } catch (error: CancellationException) {
                throw error
            } catch (error: Exception) {
                val message = (error as? ApiFailure)?.message ?: when (action) {
                    AuthAction.GOOGLE -> "Login Google tidak berhasil. Periksa konfigurasi dan coba lagi."
                    AuthAction.LOGOUT -> "Sesi perangkat belum dapat dihapus. Coba lagi."
                    else -> "Permintaan belum dapat diproses. Coba lagi."
                }
                mutableUi.update { it.copy(error = message) }
            } finally {
                mutableUi.update { it.copy(active = null) }
            }
        }
    }
}
