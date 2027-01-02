import Shared
import SwiftUI

enum HomeRoute: Hashable {
    case users
    case userCreate
    case tenants
}

struct WorkspaceRootView: View {
    let profile: Profile
    @ObservedObject var controller: AppController
    @ObservedObject var workspace: WorkspaceController
    @Environment(\.colorScheme) private var colorScheme
    @State private var showQuickCreate = false

    private var dark: Bool { colorScheme == .dark }

    private var unreadBadge: Int { Int(workspace.dashboard.overview?.unread ?? 0) }
    private var identityOrTenantKey: String {
        "\(profile.id)|\(profile.activeTenantId ?? "")|\(profile.isImpersonating)"
    }
    private var roleContextKey: String {
        "\(profile.role ?? "")|\(profile.activeUnitId ?? "")"
    }

    private var activeErrorOverlay: (message: String, retry: () -> Void)? {
        guard !workspace.showProfile else { return nil }
        switch workspace.activeTab {
        case .home:
            if !workspace.homePath.isEmpty {
                if let err = workspace.users.error, !err.isEmpty {
                    return (err, { workspace.refreshUsers(search: workspace.users.search, showOverlay: true) })
                }
                if let err = workspace.tenants.error, !err.isEmpty {
                    return (err, { workspace.refreshTenants(showOverlay: true) })
                }
                return nil
            }
            if let err = workspace.dashboard.error, !err.isEmpty {
                return (err, { workspace.refreshDashboard() })
            }
            return nil
        case .notifications:
            if let err = workspace.dashboard.error, !err.isEmpty {
                return (err, { workspace.refreshDashboard() })
            }
            return nil
        case .messages:
            if let err = workspace.inbox.error, !err.isEmpty {
                return (err, { workspace.refreshInbox() })
            }
            return nil
        case .settings:
            return nil
        }
    }

    private var isInitialPageLoading: Bool {
        guard !workspace.showProfile else { return false }
        switch workspace.activeTab {
        case .home:
            if !workspace.homePath.isEmpty {
                return (workspace.users.loading && workspace.users.items.isEmpty)
                    || (workspace.tenants.loading && workspace.tenants.items.isEmpty)
                    || (workspace.users.detailLoading && workspace.users.detail == nil)
            }
            return workspace.dashboard.loading && workspace.dashboard.overview == nil
        case .notifications:
            return workspace.dashboard.loading && workspace.dashboard.overview == nil
        case .messages:
            return workspace.inbox.loading && workspace.inbox.result == nil
        case .settings:
            return false
        }
    }

    var body: some View {
        ZStack(alignment: .bottom) {
            Group {
                switch workspace.activeTab {
                case .home:
                    NavigationStack(path: $workspace.homePath) {
                        HomeTabView(profile: profile, workspace: workspace)
                            .navigationTitle("Dashboard")
                            .navigationBarTitleDisplayMode(.inline)
                            .toolbarBackground(AppPalette.surface(dark), for: .navigationBar)
                            .toolbarBackground(.visible, for: .navigationBar)
                            .toolbar {
                                ToolbarItemGroup(placement: .topBarTrailing) {
                                    refreshButton { workspace.refreshDashboard() }
                                    profileButton
                                }
                            }
                            .navigationDestination(for: HomeRoute.self) { route in
                                switch route {
                                case .users:
                                    UsersListView(profile: profile, workspace: workspace)
                                case .userCreate:
                                    UserFormView(mode: .create, profile: profile, workspace: workspace)
                                case .tenants:
                                    TenantsListView(workspace: workspace)
                                }
                            }
                            .navigationDestination(isPresented: $workspace.showProfile) {
                                ProfileView(profile: profile, controller: controller, workspace: workspace)
                            }
                    }
                case .notifications:
                    NavigationStack {
                        NotificationsTabView(workspace: workspace)
                            .navigationTitle("Notifikasi")
                            .navigationBarTitleDisplayMode(.inline)
                            .toolbarBackground(AppPalette.surface(dark), for: .navigationBar)
                            .toolbarBackground(.visible, for: .navigationBar)
                            .toolbar {
                                ToolbarItemGroup(placement: .topBarTrailing) {
                                    refreshButton { workspace.refreshDashboard() }
                                    profileButton
                                }
                            }
                            .navigationDestination(isPresented: $workspace.showProfile) {
                                ProfileView(profile: profile, controller: controller, workspace: workspace)
                            }
                    }
                case .messages:
                    NavigationStack {
                        MessagesTabView(workspace: workspace)
                            .navigationTitle("Pesan")
                            .navigationBarTitleDisplayMode(.inline)
                            .toolbarBackground(AppPalette.surface(dark), for: .navigationBar)
                            .toolbarBackground(.visible, for: .navigationBar)
                            .toolbar {
                                ToolbarItemGroup(placement: .topBarTrailing) {
                                    refreshButton { workspace.refreshInbox() }
                                    profileButton
                                }
                            }
                            .navigationDestination(isPresented: $workspace.showProfile) {
                                ProfileView(profile: profile, controller: controller, workspace: workspace)
                            }
                    }
                case .settings:
                    NavigationStack {
                        SettingsTabView(profile: profile, controller: controller, workspace: workspace)
                            .navigationTitle("Pengaturan")
                            .navigationBarTitleDisplayMode(.inline)
                            .toolbarBackground(AppPalette.surface(dark), for: .navigationBar)
                            .toolbarBackground(.visible, for: .navigationBar)
                            .toolbar {
                                ToolbarItem(placement: .topBarTrailing) {
                                    profileButton
                                }
                            }
                            .navigationDestination(isPresented: $workspace.showProfile) {
                                ProfileView(profile: profile, controller: controller, workspace: workspace)
                            }
                    }
                }
            }

            let showDock = !workspace.showProfile && (workspace.activeTab != .home || workspace.homePath.isEmpty)
            if showDock {
                NotchedWorkspaceDock(
                    selected: $workspace.activeTab,
                    unreadBadge: unreadBadge,
                    dark: dark,
                    onAdd: {
                        showQuickCreate = true
                    }
                )
                .transition(.move(edge: .bottom).combined(with: .opacity))
            }

            if workspace.isManualRefreshing || isInitialPageLoading {
                WorkspaceOverlayView(dark: dark, lottieName: "rocket-loading")
                    .transition(.opacity.combined(with: .scale(scale: 0.94)))
                    .zIndex(10)
            } else if let errorState = activeErrorOverlay {
                WorkspaceOverlayView(
                    dark: dark,
                    lottieName: "error-connection",
                    errorMessage: errorState.message,
                    onRetry: errorState.retry
                )
                .transition(.opacity)
                .zIndex(10)
            }
        }
        .animation(.spring(response: 0.28, dampingFraction: 0.86), value: workspace.showProfile)
        .animation(.spring(response: 0.28, dampingFraction: 0.86), value: workspace.homePath.isEmpty)
        .animation(.easeInOut(duration: 0.2), value: workspace.isManualRefreshing)
        .onChange(of: identityOrTenantKey) { _, _ in
            workspace.reloadWorkspaceForContextChange()
        }
        .onChange(of: roleContextKey) { _, _ in
            workspace.reloadWorkspaceForRoleChange()
        }
        .sheet(isPresented: $showQuickCreate) {
            QuickCreateSheet(profile: profile) { route in
                showQuickCreate = false
                workspace.activeTab = .home
                workspace.homePath = NavigationPath([route])
            }
            .presentationDetents([.height(260), .medium])
            .presentationDragIndicator(.visible)
        }
    }

    private var profileButton: some View {
        Button {
            workspace.resetProfileEditor()
            workspace.showProfile = true
        } label: {
            Image(systemName: "person.circle")
                .foregroundStyle(AppPalette.primary(dark))
        }
        .accessibilityLabel("Profil pengguna")
    }

    private func refreshButton(action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Image(systemName: "arrow.clockwise")
                .foregroundStyle(AppPalette.primary(dark))
        }
        .disabled(workspace.dashboard.loading || workspace.inbox.loading || workspace.isManualRefreshing)
        .accessibilityLabel("Muat ulang")
    }
}

struct NotchedWorkspaceDock: View {
    @Binding var selected: WorkspaceTab
    let unreadBadge: Int
    let dark: Bool
    let onAdd: () -> Void

    private let dockTop: CGFloat = 22
    private let addButtonSize: CGFloat = 56

    private var dockFill: Color {
        dark
            ? Color(red: 0x31 / 255.0, green: 0x23 / 255.0, blue: 0x46 / 255.0)
            : Color(red: 0xE9 / 255.0, green: 0xED / 255.0, blue: 0xF3 / 255.0)
    }

    private var borderColor: Color {
        dark ? .white : Color(red: 0xA6 / 255.0, green: 0xB0 / 255.0, blue: 0xBE / 255.0)
    }

    var body: some View {
        ZStack(alignment: .top) {
            HStack(spacing: 0) {
                HStack(spacing: 0) {
                    DockTabButton(tab: .home, icon: "house.fill", label: "Home", badge: 0, selected: $selected, dark: dark)
                    DockTabButton(tab: .notifications, icon: "bell.fill", label: "Notifikasi", badge: unreadBadge, selected: $selected, dark: dark)
                }
                .frame(maxWidth: .infinity)

                Spacer().frame(width: addButtonSize + 26)

                HStack(spacing: 0) {
                    DockTabButton(tab: .messages, icon: "bubble.left.and.bubble.right.fill", label: "Pesan", badge: 0, selected: $selected, dark: dark)
                    DockTabButton(tab: .settings, icon: "questionmark.circle.fill", label: "Pengaturan", badge: 0, selected: $selected, dark: dark)
                }
                .frame(maxWidth: .infinity)
            }
            .frame(maxWidth: 540)
            .padding(.horizontal, 6)
            .padding(.top, dockTop)
            .frame(height: dockTop + 62)
            .frame(maxWidth: .infinity)
            .background {
                ZStack {
                    NotchedDockShape(dockTop: dockTop)
                        .fill(dockFill)
                    NotchedDockTopEdge(dockTop: dockTop)
                        .stroke(borderColor, style: StrokeStyle(lineWidth: 1.5, lineCap: .round))
                }
                .ignoresSafeArea(edges: .bottom)
            }

            Button {
                onAdd()
            } label: {
                Circle()
                    .fill(AppPalette.primary(dark))
                    .frame(width: addButtonSize, height: addButtonSize)
                    .overlay {
                        Image(systemName: "plus")
                            .font(.title2.weight(.semibold))
                            .foregroundStyle(dark ? AppBrandColor.navy : .white)
                    }
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Tambah")
        }
    }
}

struct DockTabButton: View {
    let tab: WorkspaceTab
    let icon: String
    let label: String
    let badge: Int
    @Binding var selected: WorkspaceTab
    let dark: Bool

    private var isActive: Bool { selected == tab }

    private var activeColor: Color {
        dark
            ? Color(red: 0xF5 / 255.0, green: 0xCB / 255.0, blue: 0x6D / 255.0)
            : Color(red: 0x23 / 255.0, green: 0x56 / 255.0, blue: 0xA0 / 255.0)
    }

    private var inactiveColor: Color {
        dark
            ? AppBrandColor.ice
            : Color(red: 0x4A / 255.0, green: 0x59 / 255.0, blue: 0x6D / 255.0)
    }

    var body: some View {
        Button {
            withAnimation(.spring(response: 0.25, dampingFraction: 0.8)) {
                selected = tab
            }
        } label: {
            ZStack {
                Image(systemName: icon)
                    .font(.system(size: 20, weight: .semibold))
                    .foregroundStyle(isActive ? activeColor : inactiveColor)
                    .overlay(alignment: .topTrailing) {
                        if badge > 0 {
                            Circle()
                                .fill(Color.red)
                                .frame(width: 9, height: 9)
                                .offset(x: 2, y: -1)
                        }
                    }

                VStack {
                    Spacer()
                    Capsule()
                        .fill(activeColor)
                        .frame(width: isActive ? 22 : 0, height: 4)
                        .opacity(isActive ? 1 : 0)
                }
                .padding(.bottom, 4)
            }
            .frame(width: 56, height: 48)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .frame(maxWidth: .infinity)
        .accessibilityLabel(label)
        .accessibilityAddTraits(isActive ? .isSelected : [])
    }
}

struct NotchedDockTopEdge: Shape {
    let dockTop: CGFloat

    func path(in rect: CGRect) -> Path {
        let center = rect.width / 2
        let halfWidth = min(57, center)
        let depth: CGFloat = 43

        var path = Path()
        path.move(to: CGPoint(x: 0, y: dockTop))
        path.addLine(to: CGPoint(x: center - halfWidth, y: dockTop))
        path.addCurve(
            to: CGPoint(x: center, y: dockTop + depth),
            control1: CGPoint(x: center - halfWidth * 0.76, y: dockTop),
            control2: CGPoint(x: center - halfWidth * 0.75, y: dockTop + depth)
        )
        path.addCurve(
            to: CGPoint(x: center + halfWidth, y: dockTop),
            control1: CGPoint(x: center + halfWidth * 0.75, y: dockTop + depth),
            control2: CGPoint(x: center + halfWidth * 0.76, y: dockTop)
        )
        path.addLine(to: CGPoint(x: rect.width, y: dockTop))
        return path
    }
}

struct NotchedDockShape: Shape {
    let dockTop: CGFloat

    func path(in rect: CGRect) -> Path {
        var path = NotchedDockTopEdge(dockTop: dockTop).path(in: rect)
        path.addLine(to: CGPoint(x: rect.width, y: rect.height))
        path.addLine(to: CGPoint(x: 0, y: rect.height))
        path.closeSubpath()
        return path
    }
}


struct QuickCreateSheet: View {
    let profile: Profile
    let onSelect: (HomeRoute) -> Void
    @Environment(\.dismiss) private var dismiss
    @Environment(\.colorScheme) private var colorScheme

    private var dark: Bool { colorScheme == .dark }
    private var canCreateUser: Bool { profile.hasPermission(code: "users.create") }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 12) {
                    if canCreateUser {
                        VStack(spacing: 0) {
                            Button {
                                onSelect(.userCreate)
                            } label: {
                                HStack(spacing: 14) {
                                    Image(systemName: "person.badge.plus")
                                        .font(.title3)
                                        .foregroundStyle(AppPalette.primary(dark))
                                        .frame(width: 28, height: 28)
                                    VStack(alignment: .leading, spacing: 2) {
                                        Text("Tambah User")
                                            .font(.headline)
                                            .foregroundStyle(AppPalette.onSurface(dark))
                                        Text("Buat akun pengguna baru")
                                            .font(.caption)
                                            .foregroundStyle(AppPalette.onSurfaceVariant(dark))
                                    }
                                    Spacer()
                                    Image(systemName: "chevron.right")
                                        .font(.caption.weight(.semibold))
                                        .foregroundStyle(AppPalette.onSurfaceVariant(dark))
                                }
                                .padding(16)
                            }
                            .buttonStyle(.plain)
                        }
                        .background(AppPalette.surface(dark), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                        .overlay {
                            RoundedRectangle(cornerRadius: 14, style: .continuous)
                                .stroke(AppPalette.outlineVariant(dark), lineWidth: 1)
                        }
                    } else {
                        Text("Belum ada shortcut tambah data yang tersedia untuk role aktif Anda.")
                            .font(.subheadline)
                            .foregroundStyle(AppPalette.onSurfaceVariant(dark))
                            .padding(16)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .background(AppPalette.surface(dark), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                            .overlay {
                                RoundedRectangle(cornerRadius: 14, style: .continuous)
                                    .stroke(AppPalette.outlineVariant(dark), lineWidth: 1)
                            }
                    }
                }
                .padding(20)
            }
            .background(AppPalette.background(dark).ignoresSafeArea())
            .navigationTitle("Buat Baru")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("Tutup") { dismiss() }
                }
            }
        }
    }
}
