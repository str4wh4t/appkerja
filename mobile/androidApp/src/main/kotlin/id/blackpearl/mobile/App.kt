package id.blackpearl.mobile

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import id.blackpearl.mobile.core.designsystem.AppTheme
import id.blackpearl.mobile.core.designsystem.ErrorText
import id.blackpearl.mobile.core.designsystem.LocalAppDarkTheme
import id.blackpearl.mobile.core.designsystem.SessionSplash
import id.blackpearl.mobile.core.designsystem.SubmitButton
import id.blackpearl.mobile.core.network.MobileApi
import id.blackpearl.mobile.core.network.Profile
import id.blackpearl.mobile.core.session.SessionRepository
import id.blackpearl.mobile.core.session.SessionState
import id.blackpearl.mobile.feature.auth.AuthAction
import id.blackpearl.mobile.feature.auth.AuthFrame
import id.blackpearl.mobile.feature.auth.AuthViewModel
import id.blackpearl.mobile.feature.auth.ForgotPasswordScreen
import id.blackpearl.mobile.feature.auth.LoginScreen
import id.blackpearl.mobile.feature.auth.OnboardingScreen
import id.blackpearl.mobile.feature.dashboard.AppSystemBars
import id.blackpearl.mobile.feature.dashboard.DashboardScreen
import id.blackpearl.mobile.feature.dashboard.DashboardViewModel
import id.blackpearl.mobile.feature.dashboard.HomePage
import id.blackpearl.mobile.feature.dashboard.InboxPage
import id.blackpearl.mobile.feature.dashboard.InboxViewModel
import id.blackpearl.mobile.feature.dashboard.WorkspaceChrome
import id.blackpearl.mobile.feature.dashboard.WorkspaceTab
import id.blackpearl.mobile.feature.profile.EditProfilePage
import id.blackpearl.mobile.feature.profile.ProfilePage
import id.blackpearl.mobile.feature.profile.ProfileViewModel
import id.blackpearl.mobile.feature.settings.SettingsScreen
import id.blackpearl.mobile.feature.settings.createAndroidAppSettingsStore

@Composable
fun App(apiBaseUrl: String, platform: PlatformServices, isDebug: Boolean = false) {
    val api = remember(apiBaseUrl, isDebug) {
        runCatching { MobileApi(apiBaseUrl, isDebug) }.getOrNull()
    }
    val context = LocalContext.current
    val settingsStore = remember(context) { createAndroidAppSettingsStore(context) }
    var mode by remember(settingsStore) { mutableStateOf(settingsStore.loadTheme()) }
    AppTheme(mode) {
        val dark = LocalAppDarkTheme.current
        if (api == null) {
            AppSystemBars(dark, dark)
            AuthFrame("Server belum dikonfigurasi", "Hubungi administrator untuk mengatur alamat API BlackPearl.") {}
        } else key(api, platform) {
            val repository = remember(api, platform) { SessionRepository(api, platform) }
            val auth = remember(repository) { AuthViewModel(repository) }
            DisposableEffect(api, auth) {
                onDispose {
                    auth.clear()
                    api.close()
                }
            }

            val ui by auth.ui.collectAsStateWithLifecycle()
            val session by auth.session.collectAsStateWithLifecycle()
            val workspaceProfile = (session as? SessionState.SignedIn)?.profile
            if (workspaceProfile == null || workspaceProfile.needsOnboarding || workspaceProfile.role.isNullOrBlank()) {
                AppSystemBars(dark, dark)
            }
            when (val current = session) {
                SessionState.Starting -> SessionSplash()
                is SessionState.Retry -> AuthFrame("Sesi belum siap", current.message) {
                    ErrorText(ui.error)
                    SubmitButton("Coba lagi", ui.active == AuthAction.RESTORE, ui.active == null,
                        auth::restore, Modifier.fillMaxWidth())
                    SubmitButton("Kembali ke login", ui.active == AuthAction.LOGOUT, ui.active == null,
                        auth::logout, Modifier.fillMaxWidth())
                }
                SessionState.SignedOut -> if (ui.showReset) ForgotPasswordScreen(ui, auth) else LoginScreen(ui, auth)
                is SessionState.SignedIn -> {
                    val profile = current.profile
                    when {
                        profile.needsOnboarding -> OnboardingScreen(profile, ui, auth)
                        profile.role.isNullOrBlank() -> AuthFrame("Akses belum tersedia",
                            "Akun ini belum memiliki role aktif. Hubungi administrator tenant Anda.") {
                            Text(profile.email)
                            ErrorText(ui.error)
                            SubmitButton("Keluar", ui.active == AuthAction.LOGOUT, ui.active == null,
                                auth::logout, Modifier.fillMaxWidth())
                        }
                        else -> key(profile.id) {
                            SignedInWorkspace(profile, repository, ui.error, ui.active == AuthAction.LOGOUT, auth::logout) {
                                SettingsScreen(mode, settingsStore.software, onMode = {
                                    settingsStore.saveTheme(it)
                                    mode = it
                                })
                            }
                        }
                    }
                }
            }
        }
    }
}

private enum class AccountPage { Profile, Edit }

@Composable
private fun SignedInWorkspace(profile: Profile, repository: SessionRepository, authError: String?,
    signingOut: Boolean, logout: () -> Unit, settings: @Composable () -> Unit) {
    val dashboard = remember(repository) { DashboardViewModel(repository) }
    val profileEditor = remember(repository) { ProfileViewModel(repository) }
    DisposableEffect(dashboard, profileEditor) {
        onDispose {
            dashboard.clear()
            profileEditor.clear()
        }
    }
    val dashboardState by dashboard.ui.collectAsStateWithLifecycle()
    val editState by profileEditor.ui.collectAsStateWithLifecycle()
    var tab by remember { mutableStateOf(WorkspaceTab.Home) }
    var accountPage by remember { mutableStateOf<AccountPage?>(null) }
    val inbox = remember(repository, tab == WorkspaceTab.Messages) {
        if (tab == WorkspaceTab.Messages) InboxViewModel(repository) else null
    }
    DisposableEffect(inbox) {
        onDispose { inbox?.clear() }
    }
    val inboxState = inbox?.ui?.collectAsStateWithLifecycle()?.value

    LaunchedEffect(editState.saved) {
        if (editState.saved && accountPage == AccountPage.Edit) accountPage = AccountPage.Profile
    }

    val backEnabled = !editState.saving && !signingOut
    val back: (() -> Unit)? = when (accountPage) {
        AccountPage.Profile -> ({ accountPage = null })
        AccountPage.Edit -> ({ profileEditor.reset(); accountPage = AccountPage.Profile })
        null -> null
    }
    BackHandler(enabled = accountPage != null || tab != WorkspaceTab.Home) {
        if (backEnabled) {
            if (back != null) back() else tab = WorkspaceTab.Home
        }
    }

    val dark = LocalAppDarkTheme.current
    AppSystemBars(dark, dark)

    WorkspaceChrome(
        title = when (accountPage) {
            AccountPage.Profile -> "Profil Saya"
            AccountPage.Edit -> "Update Profil"
            null -> tab.title
        },
        tab = tab,
        onTab = { tab = it },
        profile = if (accountPage == null) {
            { profileEditor.reset(); accountPage = AccountPage.Profile }
        } else null,
        back = back,
        backEnabled = backEnabled,
        refresh = when {
            accountPage != null || tab == WorkspaceTab.Settings -> null
            inbox != null -> inbox::refresh
            else -> dashboard::refresh
        },
        refreshing = inboxState?.loading ?: dashboardState.loading,
    ) {
        when (accountPage) {
            AccountPage.Profile -> ProfilePage(profile, editState.saved, signingOut, authError,
                edit = { profileEditor.reset(); accountPage = AccountPage.Edit }, logout = logout)
            AccountPage.Edit -> EditProfilePage(profile, editState, profileEditor::save)
            null -> when (tab) {
                WorkspaceTab.Home -> HomePage(
                    profile = profile,
                    state = dashboardState,
                    select = { tab = it },
                    onProfile = { profileEditor.reset(); accountPage = AccountPage.Profile },
                )
                WorkspaceTab.Notifications -> DashboardScreen(dashboardState, dashboard::loadMore, dashboard::markRead)
                WorkspaceTab.Messages -> if (inbox != null && inboxState != null) InboxPage(inboxState, inbox::loadMore)
                WorkspaceTab.Settings -> settings()
            }
        }
    }
}
