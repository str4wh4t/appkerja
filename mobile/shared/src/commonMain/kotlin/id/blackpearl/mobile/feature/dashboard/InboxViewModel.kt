package id.blackpearl.mobile.feature.dashboard

import id.blackpearl.mobile.core.network.ApiFailure
import id.blackpearl.mobile.core.network.InboxPage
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

data class InboxState(val result: InboxPage? = null, val loading: Boolean = true, val error: String? = null)

class InboxViewModel(private val repository: SessionRepository) {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private val mutableUi = MutableStateFlow(InboxState(loading = false))
    val ui: StateFlow<InboxState> = mutableUi.asStateFlow()
    private var page = 1

    init { refresh() }

    fun refresh() = load(1)

    fun loadMore() {
        if (mutableUi.value.result?.hasMore == true) load(page + 1)
    }

    fun clear() {
        scope.cancel()
    }

    private fun load(target: Int) {
        if (mutableUi.value.loading) return
        mutableUi.update { it.copy(loading = true, error = null) }
        scope.launch {
            try {
                val next = repository.inbox(target)
                mutableUi.update { state ->
                    val items = if (target == 1) next.items
                    else (state.result?.items.orEmpty() + next.items).distinctBy { it.id }
                    state.copy(result = next.copy(items = items))
                }
                page = target
            } catch (error: CancellationException) {
                throw error
            } catch (error: Exception) {
                mutableUi.update { it.copy(error = (error as? ApiFailure)?.message ?: "Pesan belum bisa dimuat.") }
            } finally {
                mutableUi.update { it.copy(loading = false) }
            }
        }
    }
}
