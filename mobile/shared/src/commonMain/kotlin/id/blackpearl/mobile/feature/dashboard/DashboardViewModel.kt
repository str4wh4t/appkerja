package id.blackpearl.mobile.feature.dashboard

import id.blackpearl.mobile.core.network.ApiFailure
import id.blackpearl.mobile.core.network.Overview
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

data class DashboardState(
    val overview: Overview? = null,
    val loading: Boolean = false,
    val error: String? = null,
)

class DashboardViewModel(private val repository: SessionRepository) {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private val mutableUi = MutableStateFlow(DashboardState())
    val ui: StateFlow<DashboardState> = mutableUi.asStateFlow()
    private var page = 1

    init { refresh() }

    fun refresh() = load(1)

    fun loadMore() {
        if (mutableUi.value.overview?.hasMore == true) load(page + 1)
    }

    fun markRead(id: String) {
        if (mutableUi.value.overview?.notices?.none { it.id == id && it.unread } != false) return
        submit {
            repository.markRead(id)
            mutableUi.update { previous ->
                val data = previous.overview ?: return@update previous
                previous.copy(overview = data.copy(
                    unread = (data.unread - 1).coerceAtLeast(0),
                    notices = data.notices.map { if (it.id == id) it.copy(unread = false) else it },
                ))
            }
        }
    }

    fun clear() {
        scope.cancel()
    }

    private fun load(target: Int) = submit {
        val result = repository.overview(target)
        mutableUi.update { previous ->
            val notices = if (target == 1) result.notices
                else (previous.overview?.notices.orEmpty() + result.notices).distinctBy { it.id }
            previous.copy(overview = result.copy(notices = notices))
        }
        page = target
    }

    private fun submit(operation: suspend () -> Unit) {
        if (mutableUi.value.loading) return
        mutableUi.update { it.copy(loading = true, error = null) }
        scope.launch {
            try {
                operation()
            } catch (error: CancellationException) {
                throw error
            } catch (error: Exception) {
                mutableUi.update { it.copy(error = (error as? ApiFailure)?.message ?: "Data belum bisa dimuat.") }
            } finally {
                mutableUi.update { it.copy(loading = false) }
            }
        }
    }
}
