import Combine
import Foundation
import Shared
import SwiftUI
import UIKit

@MainActor
final class AppController: ObservableObject {
    @Published var session: SessionState = SessionStateStarting.shared
    @Published var authUi = AuthUiState(active: nil, error: nil, showReset: false, resetRequested: false)
    @Published var themeMode: ThemeMode
    @Published private(set) var workspace: WorkspaceController?

    let settingsStore: AppSettingsStore
    let isConfigured: Bool

    private let api: MobileApi?
    private let repository: SessionRepository?
    private let authViewModel: AuthViewModel?
    private let googleSignIn: NativeGoogleSignIn?
    private var sessionWatch: FlowSubscription?
    private var authWatch: FlowSubscription?
    private var activeProfileId: String?

    init(apiBaseURL: String?, isDebug: Bool) {
        let store = AppSettingsStore_iosKt.createIosAppSettingsStore()
        self.settingsStore = store
        self.themeMode = store.loadTheme()

        guard let apiBaseURL, let api = IosAppBridgeKt.createMobileApiOrNull(baseUrl: apiBaseURL, isDebug: isDebug) else {
            self.isConfigured = false
            self.api = nil
            self.repository = nil
            self.authViewModel = nil
            self.googleSignIn = nil
            return
        }

        self.isConfigured = true
        let google = NativeGoogleSignIn()
        let platform = IosAppBridgeKt.createIosPlatformServices(
            googleSignIn: google,
            refreshTokens: KeychainRefreshTokenStore()
        )
        let repo = SessionRepository(api: api, platform: platform)
        let auth = AuthViewModel(repository: repo)

        self.api = api
        self.repository = repo
        self.authViewModel = auth
        self.googleSignIn = google

        self.sessionWatch = IosAppBridgeKt.watchSessionState(flow: auth.session) { [weak self] state in
            Task { @MainActor in
                self?.handleSessionChange(state)
            }
        }
        self.authWatch = IosAppBridgeKt.watchAuthUiState(flow: auth.ui) { [weak self] ui in
            Task { @MainActor in
                self?.authUi = ui
            }
        }
    }

    deinit {
        sessionWatch?.cancel()
        authWatch?.cancel()
        authViewModel?.clear()
        api?.close()
    }

    private func handleSessionChange(_ state: SessionState) {
        self.session = state
        if let signedIn = state as? SessionStateSignedIn,
           !signedIn.profile.needsOnboarding,
           let role = signedIn.profile.role,
           !role.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            if activeProfileId != signedIn.profile.id, let repository {
                activeProfileId = signedIn.profile.id
                workspace = WorkspaceController(repository: repository)
            }
        } else {
            activeProfileId = nil
            workspace = nil
        }
    }

    func setPresenter(_ presenter: UIViewController?) {
        googleSignIn?.presenter = presenter
    }

    func setTheme(_ mode: ThemeMode) {
        settingsStore.saveTheme(mode: mode)
        themeMode = mode
    }

    func restore() { authViewModel?.restore() }
    func login(identifier: String, password: String) { authViewModel?.passwordLogin(identifier: identifier, password: password) }
    func googleLogin() { authViewModel?.googleLogin() }
    func showReset(_ show: Bool) { authViewModel?.changeResetScreen(show: show) }
    func requestReset(email: String) { authViewModel?.reset(email: email) }
    func completeProfile(first: String, last: String, username: String, phone: String) {
        authViewModel?.completeProfile(first: first, last: last, username: username, phone: phone)
    }
    func logout() { authViewModel?.logout() }
}

enum WorkspaceTab: Hashable {
    case home
    case notifications
    case messages
    case settings
}

private enum RefreshOverlayTarget {
    case dashboard
    case inbox
    case users
    case tenants
}

@MainActor
final class WorkspaceController: ObservableObject {
    @Published var activeTab: WorkspaceTab = .home
    @Published var homePath = NavigationPath()
    @Published var showProfile = false
    @Published var isManualRefreshing = false
    @Published var dashboard = DashboardState(overview: nil, loading: false, error: nil)
    @Published var inbox = InboxState(result: nil, loading: false, error: nil)
    @Published var editProfile = ProfileEditState(
        saving: false,
        saved: false,
        error: nil,
        switchingRole: false,
        roleError: nil,
        switchingTenant: false,
        tenantError: nil,
        switchingSession: false,
        sessionError: nil
    )
    @Published var users = UsersState(
        items: [],
        total: 0,
        page: 1,
        totalPages: 1,
        hasMore: false,
        search: "",
        isDeleted: false,
        loading: false,
        error: nil,
        detail: nil,
        detailLoading: false,
        detailError: nil,
        formOptions: nil,
        saving: false,
        saveError: nil,
        toastMessage: nil,
        deletedUserId: nil,
        createdUserId: nil
    )
    @Published var tenants = TenantsState(items: [], loading: false, error: nil)

    private let repository: SessionRepository
    private let dashboardVM: DashboardViewModel
    private let profileVM: ProfileViewModel
    private var inboxVM: InboxViewModel?
    private var usersVM: UsersViewModel?
    private var tenantsVM: TenantsViewModel?

    private var dashboardWatch: FlowSubscription?
    private var profileWatch: FlowSubscription?
    private var inboxWatch: FlowSubscription?
    private var usersWatch: FlowSubscription?
    private var tenantsWatch: FlowSubscription?
    private var refreshOverlayTask: Task<Void, Never>?

    init(repository: SessionRepository) {
        self.repository = repository
        let dash = DashboardViewModel(repository: repository)
        let prof = ProfileViewModel(repository: repository)
        self.dashboardVM = dash
        self.profileVM = prof

        self.dashboardWatch = IosAppBridgeKt.watchDashboardState(flow: dash.ui) { [weak self] state in
            Task { @MainActor in
                self?.dashboard = state
            }
        }
        self.profileWatch = IosAppBridgeKt.watchProfileEditState(flow: prof.ui) { [weak self] state in
            Task { @MainActor in
                self?.editProfile = state
            }
        }
    }

    deinit {
        refreshOverlayTask?.cancel()
        dashboardWatch?.cancel()
        profileWatch?.cancel()
        inboxWatch?.cancel()
        usersWatch?.cancel()
        tenantsWatch?.cancel()
        dashboardVM.clear()
        profileVM.clear()
        inboxVM?.clear()
        usersVM?.clear()
        tenantsVM?.clear()
    }

    func ensureInboxLoaded() {
        guard inboxVM == nil else { return }
        let vm = InboxViewModel(repository: repository)
        self.inboxVM = vm
        self.inboxWatch = IosAppBridgeKt.watchInboxState(flow: vm.ui) { [weak self] state in
            Task { @MainActor in
                self?.inbox = state
            }
        }
    }

    func refreshDashboard() {
        dashboardVM.refresh()
        showRefreshOverlay(for: .dashboard)
    }

    func loadMoreNotifications() { dashboardVM.loadMore() }
    func markNotificationRead(_ id: String) { dashboardVM.markRead(id: id) }

    func refreshInbox() {
        ensureInboxLoaded()
        inboxVM?.refresh()
        showRefreshOverlay(for: .inbox)
    }

    private func showRefreshOverlay(for target: RefreshOverlayTarget) {
        refreshOverlayTask?.cancel()
        isManualRefreshing = true
        refreshOverlayTask = Task { @MainActor [weak self] in
            await Task.yield()
            while let self, !Task.isCancelled {
                let stillLoading = switch target {
                case .dashboard: self.dashboard.loading
                case .inbox: self.inbox.loading
                case .users: self.users.loading
                case .tenants: self.tenants.loading
                }
                if !stillLoading { break }
                try? await Task.sleep(for: .milliseconds(50))
            }
            guard let self, !Task.isCancelled else { return }
            self.isManualRefreshing = false
        }
    }
    func loadMoreInbox() { inboxVM?.loadMore() }

    func resetProfileEditor() { profileVM.reset() }
    func saveProfile(
        firstName: String,
        lastName: String,
        phone: String,
        authorProfileUrl: String,
        authorBio: String,
        authorInstagramHandle: String,
        authorXHandle: String,
        authorFacebookHandle: String,
        authorYouTubeHandle: String,
        authorTikTokHandle: String
    ) {
        profileVM.save(
            firstName: firstName,
            lastName: lastName,
            phone: phone,
            authorProfileUrl: authorProfileUrl,
            authorBio: authorBio,
            authorInstagramHandle: authorInstagramHandle,
            authorXHandle: authorXHandle,
            authorFacebookHandle: authorFacebookHandle,
            authorYouTubeHandle: authorYouTubeHandle,
            authorTikTokHandle: authorTikTokHandle
        )
    }

    func switchRole(roleCode: String, unitId: String? = nil) {
        profileVM.switchRole(roleCode: roleCode, unitId: unitId)
    }

    func switchTenant(_ tenantId: String) {
        profileVM.switchTenant(tenantId: tenantId)
    }

    func impersonate(_ targetUserId: String) {
        profileVM.impersonate(targetUserId: targetUserId)
    }

    func exitImpersonate() {
        profileVM.exitImpersonate()
    }

    func reloadWorkspaceForContextChange() {
        homePath = NavigationPath()
        showProfile = false
        dashboardVM.refresh()
        inboxVM?.refresh()
        usersVM?.refresh(search: nil)
        tenantsVM?.refresh()
    }

    func reloadWorkspaceForRoleChange() {
        dashboardVM.refresh()
        inboxVM?.refresh()
        usersVM?.refresh(search: nil)
        tenantsVM?.refresh()
    }

    func ensureUsersLoaded() {
        if usersVM == nil {
            let vm = UsersViewModel(repository: repository)
            self.usersVM = vm
            self.usersWatch = IosAppBridgeKt.watchUsersState(flow: vm.ui) { [weak self] state in
                Task { @MainActor in
                    self?.users = state
                }
            }
            vm.refresh(search: nil)
        }
    }

    func refreshUsers(search: String? = nil, showOverlay: Bool = false) {
        ensureUsersLoaded()
        usersVM?.refresh(search: search)
        if showOverlay {
            showRefreshOverlay(for: .users)
        }
    }

    func loadMoreUsers() {
        usersVM?.loadMore()
    }

    func setUsersDeletedFilter(_ isDeleted: Bool) {
        ensureUsersLoaded()
        usersVM?.setDeletedFilter(isDeleted: isDeleted)
    }

    func loadUserDetail(id: String, isDeleted: Bool) {
        ensureUsersLoaded()
        usersVM?.loadDetail(id: id, isDeleted: isDeleted)
    }

    func loadUserFormOptions() {
        ensureUsersLoaded()
        usersVM?.loadFormOptions()
    }

    func createUser(_ input: UserFormInput) {
        ensureUsersLoaded()
        usersVM?.createUser(input: input)
    }

    func updateUser(id: String, input: UserFormInput) {
        ensureUsersLoaded()
        usersVM?.updateUser(id: id, input: input)
    }

    func deleteUser(_ id: String) {
        ensureUsersLoaded()
        usersVM?.deleteUser(id: id)
    }

    func restoreUser(_ id: String) {
        ensureUsersLoaded()
        usersVM?.restoreUser(id: id)
    }

    func forceDeleteUser(_ id: String) {
        ensureUsersLoaded()
        usersVM?.forceDeleteUser(id: id)
    }

    func clearUsersFeedback() {
        usersVM?.clearFeedback()
    }

    func ensureTenantsLoaded() {
        if tenantsVM == nil {
            let vm = TenantsViewModel(repository: repository)
            self.tenantsVM = vm
            self.tenantsWatch = IosAppBridgeKt.watchTenantsState(flow: vm.ui) { [weak self] state in
                Task { @MainActor in
                    self?.tenants = state
                }
            }
            vm.refresh()
        }
    }

    func refreshTenants(showOverlay: Bool = false) {
        ensureTenantsLoaded()
        tenantsVM?.refresh()
        if showOverlay {
            showRefreshOverlay(for: .tenants)
        }
    }
}

@MainActor
final class JakartaClockModel: ObservableObject {
    @Published var display: JakartaDisplay = IosAppBridgeKt.currentJakartaDisplay()
    private var timer: Timer?

    func start() {
        guard timer == nil else { return }
        display = IosAppBridgeKt.currentJakartaDisplay()
        timer = Timer.scheduledTimer(withTimeInterval: 1.0, repeats: true) { [weak self] _ in
            Task { @MainActor in
                self?.display = IosAppBridgeKt.currentJakartaDisplay()
            }
        }
    }

    func stop() {
        timer?.invalidate()
        timer = nil
    }
}
