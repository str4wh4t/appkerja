package id.blackpearl.mobile.feature.tenants

import id.blackpearl.mobile.core.network.ApiFailure
import id.blackpearl.mobile.core.network.TenantDirectoryItem
import id.blackpearl.mobile.core.session.SessionRepository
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

data class TenantsState(
    val items: List<TenantDirectoryItem> = emptyList(),
    val loading: Boolean = false,
    val error: String? = null,
)

class TenantsViewModel(private val repository: SessionRepository) {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private val mutableUi = MutableStateFlow(TenantsState())
    val ui: StateFlow<TenantsState> = mutableUi.asStateFlow()

    fun refresh() {
        if (mutableUi.value.loading) return
        mutableUi.update { it.copy(loading = true, error = null) }
        scope.launch {
            try {
                val items = repository.tenants()
                mutableUi.update { it.copy(items = items) }
            } catch (error: CancellationException) {
                throw error
            } catch (error: Exception) {
                mutableUi.update {
                    it.copy(error = (error as? ApiFailure)?.message ?: "Daftar tenant belum bisa dimuat.")
                }
            } finally {
                mutableUi.update { it.copy(loading = false) }
            }
        }
    }

    fun clear() {
        scope.cancel()
    }
}
