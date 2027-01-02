package id.blackpearl.mobile.feature.users

import id.blackpearl.mobile.core.network.ApiFailure
import id.blackpearl.mobile.core.network.UserDetail
import id.blackpearl.mobile.core.network.UserDirectoryItem
import id.blackpearl.mobile.core.network.UserFormInput
import id.blackpearl.mobile.core.network.UserFormOptions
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

data class UsersState(
    val items: List<UserDirectoryItem> = emptyList(),
    val total: Int = 0,
    val page: Int = 1,
    val totalPages: Int = 1,
    val hasMore: Boolean = false,
    val search: String = "",
    val isDeleted: Boolean = false,
    val loading: Boolean = false,
    val error: String? = null,
    val detail: UserDetail? = null,
    val detailLoading: Boolean = false,
    val detailError: String? = null,
    val formOptions: UserFormOptions? = null,
    val saving: Boolean = false,
    val saveError: String? = null,
    val toastMessage: String? = null,
    val deletedUserId: String? = null,
    val createdUserId: String? = null,
)

class UsersViewModel(private val repository: SessionRepository) {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private val mutableUi = MutableStateFlow(UsersState())
    val ui: StateFlow<UsersState> = mutableUi.asStateFlow()

    fun setDeletedFilter(isDeleted: Boolean) {
        if (mutableUi.value.isDeleted == isDeleted && mutableUi.value.items.isNotEmpty()) return
        mutableUi.update { it.copy(isDeleted = isDeleted, items = emptyList(), total = 0, page = 1, hasMore = false) }
        load(target = 1, query = mutableUi.value.search, deleted = isDeleted)
    }

    fun refresh(search: String? = null) {
        val nextSearch = search ?: mutableUi.value.search
        mutableUi.update { it.copy(search = nextSearch) }
        load(target = 1, query = nextSearch, deleted = mutableUi.value.isDeleted)
    }

    fun loadMore() {
        val current = mutableUi.value
        if (current.hasMore && !current.loading) {
            load(target = current.page + 1, query = current.search, deleted = current.isDeleted)
        }
    }

    fun loadDetail(id: String, isDeleted: Boolean) {
        mutableUi.update {
            it.copy(
                detailLoading = true,
                detailError = null,
                detail = if (it.detail?.id == id) it.detail else null,
            )
        }
        scope.launch {
            try {
                val detail = repository.userDetail(id, isDeleted)
                mutableUi.update { it.copy(detail = detail) }
            } catch (error: CancellationException) {
                throw error
            } catch (error: Exception) {
                mutableUi.update {
                    it.copy(detailError = (error as? ApiFailure)?.message ?: "Detail user belum bisa dimuat.")
                }
            } finally {
                mutableUi.update { it.copy(detailLoading = false) }
            }
        }
    }

    fun loadFormOptions() {
        if (mutableUi.value.formOptions != null) return
        scope.launch {
            runCatching { repository.userFormOptions() }
                .onSuccess { opts -> mutableUi.update { it.copy(formOptions = opts) } }
        }
    }

    fun createUser(input: UserFormInput) {
        if (mutableUi.value.saving) return
        mutableUi.update { it.copy(saving = true, saveError = null, toastMessage = null, createdUserId = null) }
        scope.launch {
            try {
                val newId = repository.createUser(input)
                mutableUi.update {
                    it.copy(
                        saving = false,
                        toastMessage = "User berhasil dibuat.",
                        createdUserId = newId,
                    )
                }
                refresh(search = mutableUi.value.search)
            } catch (error: CancellationException) {
                throw error
            } catch (error: Exception) {
                mutableUi.update {
                    it.copy(
                        saving = false,
                        saveError = (error as? ApiFailure)?.message ?: "User belum bisa dibuat.",
                    )
                }
            }
        }
    }

    fun updateUser(id: String, input: UserFormInput) {
        if (mutableUi.value.saving) return
        mutableUi.update { it.copy(saving = true, saveError = null, toastMessage = null) }
        scope.launch {
            try {
                repository.updateUser(id, input)
                mutableUi.update { it.copy(saving = false, toastMessage = "User berhasil diperbarui.") }
                loadDetail(id, mutableUi.value.isDeleted)
                refresh(search = mutableUi.value.search)
            } catch (error: CancellationException) {
                throw error
            } catch (error: Exception) {
                mutableUi.update {
                    it.copy(
                        saving = false,
                        saveError = (error as? ApiFailure)?.message ?: "User belum bisa diperbarui.",
                    )
                }
            }
        }
    }

    fun deleteUser(id: String) {
        if (mutableUi.value.saving) return
        mutableUi.update { it.copy(saving = true, saveError = null, toastMessage = null, deletedUserId = null) }
        scope.launch {
            try {
                repository.deleteUser(id)
                mutableUi.update {
                    it.copy(
                        saving = false,
                        toastMessage = "User dipindahkan ke sampah.",
                        deletedUserId = id,
                    )
                }
                refresh(search = mutableUi.value.search)
            } catch (error: CancellationException) {
                throw error
            } catch (error: Exception) {
                mutableUi.update {
                    it.copy(
                        saving = false,
                        saveError = (error as? ApiFailure)?.message ?: "User belum bisa dihapus.",
                    )
                }
            }
        }
    }

    fun restoreUser(id: String) {
        if (mutableUi.value.saving) return
        mutableUi.update { it.copy(saving = true, saveError = null, toastMessage = null, deletedUserId = null) }
        scope.launch {
            try {
                repository.restoreUser(id)
                mutableUi.update {
                    it.copy(
                        saving = false,
                        toastMessage = "User berhasil dipulihkan.",
                        deletedUserId = id,
                    )
                }
                refresh(search = mutableUi.value.search)
            } catch (error: CancellationException) {
                throw error
            } catch (error: Exception) {
                mutableUi.update {
                    it.copy(
                        saving = false,
                        saveError = (error as? ApiFailure)?.message ?: "User belum bisa dipulihkan.",
                    )
                }
            }
        }
    }

    fun forceDeleteUser(id: String) {
        if (mutableUi.value.saving) return
        mutableUi.update { it.copy(saving = true, saveError = null, toastMessage = null, deletedUserId = null) }
        scope.launch {
            try {
                repository.forceDeleteUser(id)
                mutableUi.update {
                    it.copy(
                        saving = false,
                        toastMessage = "User dihapus permanen.",
                        deletedUserId = id,
                    )
                }
                refresh(search = mutableUi.value.search)
            } catch (error: CancellationException) {
                throw error
            } catch (error: Exception) {
                mutableUi.update {
                    it.copy(
                        saving = false,
                        saveError = (error as? ApiFailure)?.message ?: "User belum bisa dihapus permanen.",
                    )
                }
            }
        }
    }

    fun clearFeedback() {
        mutableUi.update { it.copy(saveError = null, toastMessage = null, deletedUserId = null, createdUserId = null) }
    }

    fun clear() {
        scope.cancel()
    }

    private fun load(target: Int, query: String, deleted: Boolean) {
        if (mutableUi.value.loading) return
        mutableUi.update { it.copy(loading = true, error = null) }
        scope.launch {
            try {
                val result = repository.users(target, query, deleted)
                mutableUi.update { previous ->
                    val merged = if (target == 1) result.items
                        else (previous.items + result.items).distinctBy { it.id }
                    previous.copy(
                        items = merged,
                        total = result.total,
                        page = result.page,
                        totalPages = result.totalPages,
                        hasMore = result.hasMore,
                    )
                }
            } catch (error: CancellationException) {
                throw error
            } catch (error: Exception) {
                mutableUi.update {
                    it.copy(error = (error as? ApiFailure)?.message ?: "Daftar user belum bisa dimuat.")
                }
            } finally {
                mutableUi.update { it.copy(loading = false) }
            }
        }
    }
}
