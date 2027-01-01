import Lottie
import Shared
import SwiftUI

private enum HomeRoute: Hashable {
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

            if workspace.isManualRefreshing {
                RocketLoadingOverlay(dark: dark)
                    .transition(.opacity.combined(with: .scale(scale: 0.94)))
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

private struct HomeTabView: View {
    let profile: Profile
    @ObservedObject var workspace: WorkspaceController
    @StateObject private var clock = JakartaClockModel()
    @Environment(\.colorScheme) private var colorScheme
    @State private var showTenantPicker = false

    private var dark: Bool { colorScheme == .dark }
    private struct HomeMenuItem {
        let route: HomeRoute
        let title: String
        let icon: String
    }

    private var visibleMenuItems: [HomeMenuItem] {
        var items: [HomeMenuItem] = []
        if profile.hasPermission(code: "users.read") {
            items.append(HomeMenuItem(route: .users, title: "Users", icon: "person.3.fill"))
        }
        if profile.hasPermission(code: "tenants.read") {
            items.append(HomeMenuItem(route: .tenants, title: "Tenant", icon: "building.2.fill"))
        }
        return items
    }


    private var displayName: String {
        if let name = profile.name, !name.trimmingCharacters(in: .whitespaces).isEmpty {
            return name
        }
        let joined = [profile.firstName, profile.lastName]
            .compactMap { $0?.trimmingCharacters(in: .whitespaces) }
            .filter { !$0.isEmpty }
            .joined(separator: " ")
        return joined.isEmpty ? profile.username : joined
    }

    private var initials: String {
        JakartaClockKt.formatUserInitials(displayName: displayName)
    }

    private var roleLabel: String {
        JakartaClockKt.formatRoleLabel(roleCode: profile.role)
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                Button {
                    workspace.resetProfileEditor()
                    workspace.showProfile = true
                } label: {
                    VStack(spacing: 0) {
                        VStack(spacing: 8) {
                            Circle()
                                .fill(
                                    LinearGradient(
                                        colors: [
                                            Color(red: 0xA9 / 255.0, green: 0xA6 / 255.0, blue: 1.0),
                                            Color(red: 0x6B / 255.0, green: 0x63 / 255.0, blue: 1.0)
                                        ],
                                        startPoint: .topLeading,
                                        endPoint: .bottomTrailing
                                    )
                                )
                                .frame(width: 64, height: 64)
                                .overlay {
                                    Text(initials)
                                        .font(.title3.bold())
                                        .foregroundStyle(.white)
                                }

                            VStack(spacing: 2) {
                                Text(displayName)
                                    .font(.title3.bold())
                                    .foregroundStyle(dark ? .white : AppPalette.onSurface(false))
                                    .lineLimit(1)
                                Text(roleLabel)
                                    .font(.caption.weight(.semibold))
                                    .foregroundStyle(AppPalette.workspacePrimary(dark))
                                    .lineLimit(1)
                                Text(profile.email)
                                    .font(.caption)
                                    .foregroundStyle(dark ? AppBrandColor.ice : AppPalette.onSurfaceVariant(false))
                                    .lineLimit(1)
                            }

                            HStack(spacing: 8) {
                                if let tenantName = profile.activeTenantName, !tenantName.isEmpty {
                                    HStack(spacing: 6) {
                                        Image(systemName: "building.2")
                                            .font(.caption2.weight(.semibold))
                                        Text(tenantName)
                                            .font(.caption.weight(.semibold))
                                            .lineLimit(1)
                                    }
                                    .foregroundStyle(AppPalette.workspacePrimary(dark))
                                    .padding(.horizontal, 10)
                                    .padding(.vertical, 5)
                                    .background(
                                        AppPalette.workspacePrimaryContainer(dark).opacity(dark ? 0.45 : 0.65),
                                        in: Capsule()
                                    )
                                }

                                if profile.isImpersonating {
                                    Image(systemName: "person.badge.key.fill")
                                        .font(.caption.weight(.semibold))
                                        .foregroundStyle(.orange)
                                        .padding(6)
                                        .background(Color.orange.opacity(0.15), in: Circle())
                                        .accessibilityLabel("Mode impersonate aktif")
                                }
                            }
                            .padding(.top, 4)
                        }
                        .padding(.vertical, 16)
                        .padding(.horizontal, 16)

                        Divider()
                            .overlay(AppPalette.workspaceOutlineVariant(dark))

                        HStack(spacing: 0) {
                            ContextMetricView(label: "Date", value: clock.display.date, dark: dark)
                            Divider().frame(height: 30).overlay(AppPalette.workspaceOutlineVariant(dark))
                            ContextMetricView(label: "Day", value: clock.display.day, dark: dark)
                            Divider().frame(height: 30).overlay(AppPalette.workspaceOutlineVariant(dark))
                            ContextMetricView(label: "Time (WIB)", value: clock.display.time, dark: dark, monospacedDigits: true)
                        }
                        .padding(.vertical, 12)
                        .padding(.horizontal, 8)
                    }
                    .background(AppPalette.workspaceCardSurface(dark), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                    .overlay {
                        RoundedRectangle(cornerRadius: 14, style: .continuous)
                            .stroke(AppPalette.workspaceOutlineVariant(dark), lineWidth: 1)
                    }
                }
                .buttonStyle(.plain)

                SectionHeaderView(title: "Ringkasan", dark: dark)
                    .padding(.top, 2)

                HStack(spacing: 12) {
                    Button {
                        workspace.activeTab = .notifications
                    } label: {
                        SummaryTile(
                            title: "Notifikasi",
                            headline: workspace.dashboard.overview.map { "\($0.unread)" } ?? "—",
                            subtitle: "Belum dibaca",
                            icon: "bell.fill",
                            colors: [AppBrandColor.unreadStart, AppBrandColor.unreadEnd]
                        )
                    }
                    .buttonStyle(.plain)

                    Button {
                        workspace.activeTab = .messages
                    } label: {
                        SummaryTile(
                            title: "Pesan",
                            headline: "Kotak masuk",
                            subtitle: "Lihat pesan",
                            icon: "bubble.left.and.bubble.right.fill",
                            colors: [AppBrandColor.mailStart, AppBrandColor.mailEnd]
                        )
                    }
                    .buttonStyle(.plain)
                }

                let menuItems = visibleMenuItems
                if !menuItems.isEmpty {
                    SectionHeaderView(title: "Menu", dark: dark)
                        .padding(.top, 2)

                    let rowCount = (menuItems.count + 2) / 3
                    VStack(spacing: 0) {
                        ForEach(0..<rowCount, id: \.self) { row in
                            if row > 0 {
                                Divider().overlay(AppPalette.workspaceOutlineVariant(dark))
                            }
                            HStack(spacing: 0) {
                                ForEach(0..<3, id: \.self) { col in
                                    if col > 0 {
                                        Divider().overlay(AppPalette.workspaceOutlineVariant(dark))
                                    }
                                    let index = row * 3 + col
                                    if index < menuItems.count {
                                        let item = menuItems[index]
                                        NavigationLink(value: item.route) {
                                            MenuTileButton(title: item.title, icon: item.icon, dark: dark)
                                        }
                                        .buttonStyle(.plain)
                                        .frame(maxWidth: .infinity)
                                    } else {
                                        Color.clear
                                            .frame(maxWidth: .infinity, minHeight: 74)
                                    }
                                }
                            }
                            .fixedSize(horizontal: false, vertical: true)
                        }
                    }
                    .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                    .background(AppPalette.workspaceCardSurface(dark), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                    .overlay {
                        RoundedRectangle(cornerRadius: 14, style: .continuous)
                            .stroke(AppPalette.workspaceOutlineVariant(dark), lineWidth: 1)
                    }
                }

                if workspace.dashboard.loading {
                    RocketLoadingView(
                        size: workspace.dashboard.overview == nil ? 130 : 76,
                        caption: workspace.dashboard.overview == nil ? "Memuat data…" : nil,
                        dark: dark
                    )
                    .frame(maxWidth: .infinity)
                }
                if let error = workspace.dashboard.error, !error.isEmpty {
                    Text(error).font(.footnote).foregroundStyle(.red)
                }

                if let notices = workspace.dashboard.overview?.notices {
                    let recent = Array(notices.filter { $0.unread }.prefix(3))
                    SectionHeaderView(title: "Notifikasi terbaru", dark: dark)
                        .padding(.top, 4)

                    VStack(spacing: 0) {
                        if recent.isEmpty {
                            Text("Belum ada notifikasi.")
                                .foregroundStyle(dark ? AppBrandColor.ice : AppPalette.onSurfaceVariant(false))
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .padding(18)
                        } else {
                            ForEach(Array(recent.enumerated()), id: \.element.id) { index, notice in
                                if index > 0 {
                                    Divider().overlay(AppPalette.workspaceOutlineVariant(dark))
                                }
                                Button {
                                    workspace.activeTab = .notifications
                                } label: {
                                    HStack(spacing: 12) {
                                        Image(systemName: notice.unread ? "bell.badge.fill" : "bell")
                                            .foregroundStyle(
                                                notice.unread
                                                    ? (dark ? AppBrandColor.mint : AppPalette.primary(false))
                                                    : (dark ? AppBrandColor.ice : AppPalette.onSurfaceVariant(false))
                                            )
                                        VStack(alignment: .leading, spacing: 2) {
                                            Text(notice.title)
                                                .font(.subheadline.weight(.semibold))
                                                .foregroundStyle(dark ? .white : AppPalette.onSurface(false))
                                                .lineLimit(2)
                                            if let body = notice.body, !body.isEmpty {
                                                Text(body)
                                                    .font(.caption)
                                                    .foregroundStyle(dark ? AppBrandColor.ice : AppPalette.onSurfaceVariant(false))
                                                    .lineLimit(1)
                                            }
                                        }
                                        Spacer()
                                        Image(systemName: "chevron.right")
                                            .font(.caption.weight(.semibold))
                                            .foregroundStyle(dark ? AppBrandColor.ice : AppPalette.onSurfaceVariant(false))
                                    }
                                    .padding(15)
                                }
                                .buttonStyle(.plain)
                            }
                        }
                    }
                    .background(AppPalette.workspaceCardSurface(dark), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                    .overlay {
                        RoundedRectangle(cornerRadius: 14, style: .continuous)
                            .stroke(AppPalette.workspaceOutlineVariant(dark), lineWidth: 1)
                    }
                }
            }
            .padding(.horizontal, 20)
            .padding(.top, 20)
            .padding(.bottom, 104)
            .frame(maxWidth: 760)
            .frame(maxWidth: .infinity)
        }
        .background(WorkspaceBackdropView(dark: dark))
        .refreshable { workspace.refreshDashboard() }
        .onAppear { clock.start() }
        .onDisappear { clock.stop() }
        .sheet(isPresented: $showTenantPicker) {
            SwitchTenantSheet(profile: profile, workspace: workspace)
        }
    }
}

private struct ContextMetricView: View {
    let label: String
    let value: String
    let dark: Bool
    var monospacedDigits = false

    var body: some View {
        VStack(spacing: 2) {
            Text(label)
                .font(.caption2)
                .foregroundStyle(dark ? AppBrandColor.ice : AppPalette.onSurfaceVariant(false))
                .lineLimit(1)
            Text(value)
                .font(monospacedDigits ? .footnote.bold().monospacedDigit() : .footnote.bold())
                .foregroundStyle(dark ? .white : AppPalette.onSurface(false))
                .lineLimit(1)
                .minimumScaleFactor(0.8)
        }
        .frame(maxWidth: .infinity)
        .padding(.horizontal, 4)
    }
}

private struct SummaryTile: View {
    let title: String
    let headline: String
    let subtitle: String
    let icon: String
    let colors: [Color]

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Image(systemName: icon)
                Spacer()
                Image(systemName: "chevron.right")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(AppBrandColor.ice)
            }
            Text(title).font(.subheadline.weight(.medium))
            Text(headline).font(.title2.bold()).lineLimit(1).minimumScaleFactor(0.75)
            Text(subtitle).font(.caption).foregroundStyle(AppBrandColor.ice)
        }
        .foregroundStyle(.white)
        .padding(16)
        .frame(maxWidth: .infinity, minHeight: 156, alignment: .topLeading)
        .background(
            LinearGradient(colors: colors, startPoint: .topLeading, endPoint: .bottomTrailing),
            in: RoundedRectangle(cornerRadius: 14, style: .continuous)
        )
        .overlay {
            RoundedRectangle(cornerRadius: 14, style: .continuous)
                .stroke(Color.white.opacity(0.24), lineWidth: 1)
        }
    }
}

private struct NotificationsTabView: View {
    @ObservedObject var workspace: WorkspaceController
    @Environment(\.colorScheme) private var colorScheme

    private var dark: Bool { colorScheme == .dark }


    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                if let overview = workspace.dashboard.overview {
                    Text("\(overview.unread) belum dibaca")
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(dark ? AppBrandColor.ice : AppPalette.onSurfaceVariant(false))
                }

                if let error = workspace.dashboard.error, !error.isEmpty {
                    Text(error).font(.footnote).foregroundStyle(.red)
                }

                if workspace.dashboard.loading && workspace.dashboard.overview != nil {
                    RocketLoadingView(size: 76, dark: dark)
                        .frame(maxWidth: .infinity)
                }

                if let overview = workspace.dashboard.overview {
                    if overview.notices.isEmpty {
                        VStack(alignment: .leading, spacing: 4) {
                            Text("Belum ada notifikasi.")
                                .font(.headline)
                                .foregroundStyle(dark ? .white : AppPalette.onSurface(false))
                        }
                        .padding(18)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(AppPalette.workspaceCardSurface(dark), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                        .overlay {
                            RoundedRectangle(cornerRadius: 14, style: .continuous)
                                .stroke(AppPalette.workspaceOutlineVariant(dark), lineWidth: 1)
                        }
                    } else {
                        ForEach(overview.notices, id: \.id) { notice in
                            VStack(alignment: .leading, spacing: 6) {
                                Text(notice.title)
                                    .font(.headline.weight(notice.unread ? .bold : .medium))
                                    .foregroundStyle(
                                        notice.unread
                                            ? AppPalette.workspaceOnPrimaryContainer(dark)
                                            : (dark ? .white : AppPalette.onSurface(false))
                                    )
                                if let body = notice.body, !body.isEmpty {
                                    Text(body)
                                        .font(.subheadline)
                                        .foregroundStyle(
                                            notice.unread
                                                ? AppPalette.workspaceOnPrimaryContainer(dark)
                                                : (dark ? AppBrandColor.ice : AppPalette.onSurfaceVariant(false))
                                        )
                                }
                                if notice.unread {
                                    Button("Tandai dibaca") {
                                        workspace.markNotificationRead(notice.id)
                                    }
                                    .font(.subheadline.weight(.semibold))
                                    .foregroundStyle(AppPalette.workspacePrimary(dark))
                                    .disabled(workspace.dashboard.loading)
                                    .padding(.top, 2)
                                }
                            }
                            .padding(16)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .background(
                                notice.unread
                                    ? AppPalette.workspacePrimaryContainer(dark)
                                    : AppPalette.workspaceCardSurface(dark),
                                in: RoundedRectangle(cornerRadius: 14, style: .continuous)
                            )
                            .overlay {
                                RoundedRectangle(cornerRadius: 14, style: .continuous)
                                    .stroke(AppPalette.workspaceOutlineVariant(dark), lineWidth: 1)
                            }
                        }
                    }

                    if overview.hasMore {
                        AppOutlinedButton(
                            title: "Tampilkan lebih banyak",
                            enabled: !workspace.dashboard.loading
                        ) {
                            workspace.loadMoreNotifications()
                        }
                    }
                } else if workspace.dashboard.loading {
                    RocketLoadingView(size: 140, caption: "Memuat notifikasi…", dark: dark)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 24)
                }
            }
            .padding(.horizontal, 20)
            .padding(.top, 20)
            .padding(.bottom, 104)
            .frame(maxWidth: 760)
            .frame(maxWidth: .infinity)
        }
        .background(WorkspaceBackdropView(dark: dark))
        .refreshable { workspace.refreshDashboard() }
    }
}

private struct MessagesTabView: View {
    @ObservedObject var workspace: WorkspaceController
    @Environment(\.colorScheme) private var colorScheme

    private var dark: Bool { colorScheme == .dark }


    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                if workspace.inbox.loading {
                    RocketLoadingView(
                        size: workspace.inbox.result == nil ? 140 : 76,
                        caption: workspace.inbox.result == nil ? "Memuat pesan…" : nil,
                        dark: dark
                    )
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, workspace.inbox.result == nil ? 24 : 0)
                }
                if let error = workspace.inbox.error, !error.isEmpty {
                    Text(error).font(.footnote).foregroundStyle(.red)
                }

                if let result = workspace.inbox.result {
                    if result.items.isEmpty {
                        Text("Belum ada pesan di kotak masuk.")
                            .foregroundStyle(dark ? AppBrandColor.ice : AppPalette.onSurfaceVariant(false))
                            .padding(18)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .background(AppPalette.workspaceCardSurface(dark), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                            .overlay {
                                RoundedRectangle(cornerRadius: 14, style: .continuous)
                                    .stroke(AppPalette.workspaceOutlineVariant(dark), lineWidth: 1)
                            }
                    } else {
                        ForEach(result.items, id: \.id) { item in
                            let unread = item.unread > 0
                            VStack(alignment: .leading, spacing: 4) {
                                Text(item.sender)
                                    .font(.caption.weight(.medium))
                                    .foregroundStyle(
                                        unread
                                            ? AppPalette.workspaceOnPrimaryContainer(dark)
                                            : (dark ? AppBrandColor.ice : AppPalette.onSurfaceVariant(false))
                                    )
                                Text(item.subject)
                                    .font(.headline)
                                    .foregroundStyle(
                                        unread
                                            ? AppPalette.workspaceOnPrimaryContainer(dark)
                                            : (dark ? .white : AppPalette.onSurface(false))
                                    )
                                if let preview = item.preview, !preview.isEmpty {
                                    Text(preview)
                                        .font(.subheadline)
                                        .foregroundStyle(
                                            unread
                                                ? AppPalette.workspaceOnPrimaryContainer(dark)
                                                : (dark ? AppBrandColor.ice : AppPalette.onSurfaceVariant(false))
                                        )
                                        .lineLimit(2)
                                }
                                if unread {
                                    Text("\(item.unread) belum dibaca")
                                        .font(.caption.weight(.semibold))
                                        .foregroundStyle(AppPalette.workspaceOnPrimaryContainer(dark))
                                }
                            }
                            .padding(16)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .background(
                                unread
                                    ? AppPalette.workspacePrimaryContainer(dark)
                                    : AppPalette.workspaceCardSurface(dark),
                                in: RoundedRectangle(cornerRadius: 14, style: .continuous)
                            )
                            .overlay {
                                RoundedRectangle(cornerRadius: 14, style: .continuous)
                                    .stroke(AppPalette.workspaceOutlineVariant(dark), lineWidth: 1)
                            }
                        }
                    }

                    if result.hasMore {
                        AppOutlinedButton(
                            title: "Tampilkan lebih banyak",
                            enabled: !workspace.inbox.loading
                        ) {
                            workspace.loadMoreInbox()
                        }
                    }
                }
            }
            .padding(.horizontal, 20)
            .padding(.top, 20)
            .padding(.bottom, 104)
            .frame(maxWidth: 760)
            .frame(maxWidth: .infinity)
        }
        .background(WorkspaceBackdropView(dark: dark))
        .refreshable { workspace.refreshInbox() }
        .onAppear { workspace.ensureInboxLoaded() }
    }
}

private struct SettingsTabView: View {
    let profile: Profile
    @ObservedObject var controller: AppController
    @ObservedObject var workspace: WorkspaceController
    @Environment(\.colorScheme) private var colorScheme

    private var dark: Bool { colorScheme == .dark }


    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                SectionHeaderView(
                    title: "Tema",
                    subtitle: "Pilih tema terang, gelap, atau ikuti pengaturan perangkat.",
                    dark: dark
                )

                VStack(spacing: 0) {
                    ForEach(Array(ThemeMode.entries.enumerated()), id: \.element) { index, option in
                        if index > 0 {
                            Divider().overlay(AppPalette.workspaceOutlineVariant(dark))
                        }
                        let selected = option == controller.themeMode
                        let icon = switch option {
                        case .light: "sun.max"
                        case .dark: "moon"
                        case .system: "desktopcomputer"
                        default: "desktopcomputer"
                        }
                        Button {
                            controller.setTheme(option)
                        } label: {
                            HStack(spacing: 12) {
                                Image(systemName: selected ? "largecircle.fill.circle" : "circle")
                                    .foregroundStyle(
                                        selected
                                            ? AppPalette.workspacePrimary(dark)
                                            : (dark ? AppBrandColor.ice : AppPalette.onSurfaceVariant(false))
                                    )
                                Image(systemName: icon)
                                    .foregroundStyle(
                                        selected
                                            ? AppPalette.workspacePrimary(dark)
                                            : (dark ? AppBrandColor.ice : AppPalette.onSurfaceVariant(false))
                                    )
                                Text(option.label)
                                    .font(.body)
                                    .foregroundStyle(
                                        selected
                                            ? AppPalette.workspaceOnPrimaryContainer(dark)
                                            : (dark ? .white : AppPalette.onSurface(false))
                                    )
                                Spacer()
                            }
                            .padding(.horizontal, 16)
                            .padding(.vertical, 16)
                            .background(
                                selected
                                    ? AppPalette.workspacePrimaryContainer(dark).opacity(dark ? 0.45 : 0.55)
                                    : Color.clear
                            )
                        }
                        .buttonStyle(.plain)
                    }
                }
                .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                .background(AppPalette.workspaceCardSurface(dark), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                .overlay {
                    RoundedRectangle(cornerRadius: 14, style: .continuous)
                        .stroke(AppPalette.workspaceOutlineVariant(dark), lineWidth: 1)
                }

                SectionHeaderView(title: "Informasi aplikasi", dark: dark)
                    .padding(.top, 6)

                VStack(spacing: 0) {
                    SoftwareDetailRow(icon: "tag", label: "Versi", value: controller.settingsStore.software.version, dark: dark)
                    Divider().overlay(AppPalette.workspaceOutlineVariant(dark))
                    SoftwareDetailRow(icon: "number", label: "Build", value: controller.settingsStore.software.build, dark: dark)
                }
                .background(AppPalette.workspaceCardSurface(dark), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                .overlay {
                    RoundedRectangle(cornerRadius: 14, style: .continuous)
                        .stroke(AppPalette.workspaceOutlineVariant(dark), lineWidth: 1)
                }
            }
            .padding(.horizontal, 20)
            .padding(.top, 20)
            .padding(.bottom, 104)
            .frame(maxWidth: 760)
            .frame(maxWidth: .infinity)
        }
        .background(WorkspaceBackdropView(dark: dark))
    }
}

private struct SoftwareDetailRow: View {
    let icon: String
    let label: String
    let value: String
    let dark: Bool

    var body: some View {
        HStack(spacing: 12) {
            Image(systemName: icon)
                .foregroundStyle(dark ? AppBrandColor.ice : AppPalette.onSurfaceVariant(false))
            VStack(alignment: .leading, spacing: 2) {
                Text(label)
                    .font(.caption.weight(.medium))
                    .foregroundStyle(dark ? AppBrandColor.ice : AppPalette.onSurfaceVariant(false))
                Text(value)
                    .font(.body)
                    .foregroundStyle(dark ? .white : AppPalette.onSurface(false))
            }
            Spacer()
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 14)
    }
}

private struct ProfileView: View {
    let profile: Profile
    @ObservedObject var controller: AppController
    @ObservedObject var workspace: WorkspaceController
    @Environment(\.colorScheme) private var colorScheme
    @State private var showEdit = false
    @State private var showTenantPicker = false
    @State private var awaitingRoleSwitch = false
    @State private var showSuccessOverlay = false
    @State private var errorAlertMessage: String? = nil

    private var dark: Bool { colorScheme == .dark }

    private var signingOut: Bool { controller.authUi.active == .logout }

    private var displayName: String {
        if let name = profile.name, !name.trimmingCharacters(in: .whitespaces).isEmpty {
            return name
        }
        let joined = [profile.firstName, profile.lastName]
            .compactMap { $0?.trimmingCharacters(in: .whitespaces) }
            .filter { !$0.isEmpty }
            .joined(separator: " ")
        return joined.isEmpty ? profile.username : joined
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                VStack(alignment: .leading, spacing: 14) {
                    Text(displayName)
                        .font(.title2.bold())
                        .foregroundStyle(AppPalette.onSurface(dark))

                    ProfileDetailRow(label: "Username", value: profile.username, dark: dark)
                    ProfileDetailRow(label: "Email", value: profile.email, dark: dark)
                    ProfileDetailRow(label: "Nomor telepon", value: profile.phone, dark: dark)
                    ProfileDetailRow(label: "Role aktif", value: profile.role, dark: dark)
                    ProfileDetailRow(label: "Tenant aktif", value: profile.activeTenantName, dark: dark)
                }
                .padding(20)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(AppPalette.surface(dark), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                .overlay {
                    RoundedRectangle(cornerRadius: 14, style: .continuous)
                        .stroke(AppPalette.outlineVariant(dark), lineWidth: 1)
                }

                RoleSwitcherSection(
                    profile: profile,
                    workspace: workspace,
                    dark: dark,
                    useWorkspaceStyle: false,
                    onSelectRole: { roleCode, unitId in
                        awaitingRoleSwitch = true
                        workspace.switchRole(roleCode: roleCode, unitId: unitId)
                    }
                )

                if !profile.tenants.isEmpty {
                    AppOutlinedButton(
                        title: "Ganti Tenant",
                        textColor: AppPalette.primary(dark),
                        busy: workspace.editProfile.switchingTenant,
                        enabled: !signingOut && !workspace.editProfile.switchingSession
                    ) {
                        showTenantPicker = true
                    }
                }

                if let error = workspace.editProfile.sessionError, !error.isEmpty {
                    Text(error).font(.footnote).foregroundStyle(.red)
                }

                if profile.isImpersonating {
                    AppOutlinedButton(
                        title: workspace.editProfile.switchingSession ? "Keluar Impersonate…" : "Keluar dari Impersonate",
                        textColor: .orange,
                        busy: workspace.editProfile.switchingSession,
                        enabled: !signingOut && !workspace.editProfile.switchingSession
                    ) {
                        workspace.exitImpersonate()
                    }
                }

                if workspace.editProfile.saved {
                    Text("Profil berhasil diperbarui.")
                        .font(.subheadline)
                        .foregroundStyle(AppPalette.primary(dark))
                }

                if let error = controller.authUi.error, !error.isEmpty {
                    Text(error).font(.footnote).foregroundStyle(.red)
                }

                AppSubmitButton(title: "Update Profil", busy: false, enabled: !signingOut) {
                    workspace.resetProfileEditor()
                    showEdit = true
                }

                AppOutlinedButton(
                    title: signingOut ? "Keluar…" : "Keluar",
                    textColor: .red,
                    busy: false,
                    enabled: !signingOut
                ) {
                    controller.logout()
                }
            }
            .padding(20)
            .frame(maxWidth: 760)
            .frame(maxWidth: .infinity)
        }
        .background(AppPalette.background(dark).ignoresSafeArea())
        .navigationTitle("Profil Saya")
        .navigationBarTitleDisplayMode(.inline)
        .toolbarBackground(AppPalette.surface(dark), for: .navigationBar)
        .toolbarBackground(.visible, for: .navigationBar)
        .navigationDestination(isPresented: $showEdit) {
            EditProfileView(profile: profile, workspace: workspace)
        }
        .sheet(isPresented: $showTenantPicker) {
            SwitchTenantSheet(profile: profile, workspace: workspace)
        }
        .successLottieOverlay(isPresented: $showSuccessOverlay)
        .alert("Gagal mengganti role", isPresented: Binding(
            get: { errorAlertMessage != nil },
            set: { if !$0 { errorAlertMessage = nil } }
        )) {
            Button("OK", role: .cancel) { errorAlertMessage = nil }
        } message: {
            Text(errorAlertMessage ?? "")
        }
        .onChange(of: workspace.editProfile.switchingRole) { wasSwitching, isSwitching in
            guard awaitingRoleSwitch, wasSwitching, !isSwitching else { return }
            awaitingRoleSwitch = false
            if let err = workspace.editProfile.roleError, !err.isEmpty {
                errorAlertMessage = err
            } else {
                showSuccessOverlay = true
            }
        }
    }
}

private struct ProfileDetailRow: View {
    let label: String
    let value: String?
    let dark: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(label)
                .font(.caption.weight(.medium))
                .foregroundStyle(AppPalette.onSurfaceVariant(dark))
            Text((value?.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty == false) ? value! : "—")
                .font(.body)
                .foregroundStyle(AppPalette.onSurface(dark))
        }
    }
}

private struct EditProfileView: View {
    let profile: Profile
    @ObservedObject var workspace: WorkspaceController
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.dismiss) private var dismiss

    @State private var firstName = ""
    @State private var lastName = ""
    @State private var phone = ""
    @State private var authorProfileUrl = ""
    @State private var authorBio = ""
    @State private var authorInstagramHandle = ""
    @State private var authorXHandle = ""
    @State private var authorFacebookHandle = ""
    @State private var authorYouTubeHandle = ""
    @State private var authorTikTokHandle = ""
    @State private var awaitingSaveResult = false
    @State private var showSuccessOverlay = false
    @State private var errorAlertMessage: String? = nil

    private var dark: Bool { colorScheme == .dark }


    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                SectionHeaderView(
                    title: "Informasi Akun",
                    subtitle: "Ubah nama dan nomor telepon. Username dan email tidak dapat diubah dari halaman ini.",
                    dark: dark,
                    useWorkspaceText: false
                )

                AppOutlinedField(label: "Nama depan", text: $firstName, enabled: !workspace.editProfile.saving)
                AppOutlinedField(label: "Nama belakang (opsional)", text: $lastName, enabled: !workspace.editProfile.saving)
                AppOutlinedField(label: "Nomor telepon", text: $phone, keyboard: .phonePad, enabled: !workspace.editProfile.saving)

                SectionHeaderView(
                    title: "Profil Penulis & Sosial Media",
                    subtitle: "Opsional. Tampilkan tautan profil dan akun media sosial Anda.",
                    dark: dark,
                    useWorkspaceText: false
                )
                .padding(.top, 6)

                AppOutlinedField(
                    label: "Profile URL",
                    text: $authorProfileUrl,
                    keyboard: .URL,
                    autocapitalization: .never,
                    disableAutocorrection: true,
                    enabled: !workspace.editProfile.saving
                )
                AppOutlinedField(
                    label: "Bio",
                    text: $authorBio,
                    enabled: !workspace.editProfile.saving
                )
                AppOutlinedField(
                    label: "Instagram",
                    text: $authorInstagramHandle,
                    autocapitalization: .never,
                    disableAutocorrection: true,
                    enabled: !workspace.editProfile.saving
                )
                AppOutlinedField(
                    label: "X",
                    text: $authorXHandle,
                    autocapitalization: .never,
                    disableAutocorrection: true,
                    enabled: !workspace.editProfile.saving
                )
                AppOutlinedField(
                    label: "Facebook",
                    text: $authorFacebookHandle,
                    autocapitalization: .never,
                    disableAutocorrection: true,
                    enabled: !workspace.editProfile.saving
                )
                AppOutlinedField(
                    label: "YouTube",
                    text: $authorYouTubeHandle,
                    autocapitalization: .never,
                    disableAutocorrection: true,
                    enabled: !workspace.editProfile.saving
                )
                AppOutlinedField(
                    label: "TikTok",
                    text: $authorTikTokHandle,
                    autocapitalization: .never,
                    disableAutocorrection: true,
                    enabled: !workspace.editProfile.saving
                )

                if let error = workspace.editProfile.error, !error.isEmpty {
                    Text(error).font(.footnote).foregroundStyle(.red)
                }

                AppSubmitButton(
                    title: "Simpan perubahan",
                    busy: workspace.editProfile.saving,
                    enabled: !workspace.editProfile.saving
                ) {
                    workspace.saveProfile(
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
            }
            .padding(20)
            .frame(maxWidth: 760)
            .frame(maxWidth: .infinity)
        }
        .background(AppPalette.background(dark).ignoresSafeArea())
        .navigationTitle("Update Profil")
        .navigationBarTitleDisplayMode(.inline)
        .toolbarBackground(AppPalette.surface(dark), for: .navigationBar)
        .toolbarBackground(.visible, for: .navigationBar)
        .successLottieOverlay(isPresented: $showSuccessOverlay)
        .alert("Gagal memperbarui profil", isPresented: Binding(
            get: { errorAlertMessage != nil },
            set: { if !$0 { errorAlertMessage = nil } }
        )) {
            Button("OK", role: .cancel) { errorAlertMessage = nil }
        } message: {
            Text(errorAlertMessage ?? "")
        }
        .onAppear {
            workspace.resetProfileEditor()
            firstName = profile.firstName ?? ""
            lastName = profile.lastName ?? ""
            phone = profile.phone ?? ""
            authorProfileUrl = profile.authorProfileUrl ?? ""
            authorBio = profile.authorBio ?? ""
            authorInstagramHandle = profile.authorInstagramHandle ?? ""
            authorXHandle = profile.authorXHandle ?? ""
            authorFacebookHandle = profile.authorFacebookHandle ?? ""
            authorYouTubeHandle = profile.authorYouTubeHandle ?? ""
            authorTikTokHandle = profile.authorTikTokHandle ?? ""
        }
        .onChange(of: workspace.editProfile.saved) { _, saved in
            if saved {
                showSuccessOverlay = true
                workspace.resetProfileEditor()
            }
        }
        .onChange(of: workspace.editProfile.error) { _, err in
            if let err, !err.isEmpty {
                errorAlertMessage = err
            }
        }
    }
}

private struct NotchedWorkspaceDock: View {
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

private struct DockTabButton: View {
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

private struct NotchedDockTopEdge: Shape {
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

private struct NotchedDockShape: Shape {
    let dockTop: CGFloat

    func path(in rect: CGRect) -> Path {
        var path = NotchedDockTopEdge(dockTop: dockTop).path(in: rect)
        path.addLine(to: CGPoint(x: rect.width, y: rect.height))
        path.addLine(to: CGPoint(x: 0, y: rect.height))
        path.closeSubpath()
        return path
    }
}

private struct RocketLoadingOverlay: View {
    let dark: Bool

    var body: some View {
        let borderColor = AppPalette.workspaceOutlineVariant(dark)

        ZStack {
            Color.black.opacity(dark ? 0.55 : 0.30)
                .ignoresSafeArea()

            RocketLoadingView(size: 160, dark: dark)
                .frame(maxWidth: .infinity)
                .padding(.vertical, 32)
                .background(AppPalette.surface(dark))
                .overlay(alignment: .top) {
                    Rectangle()
                        .fill(borderColor)
                        .frame(height: 3)
                }
                .overlay(alignment: .bottom) {
                    Rectangle()
                        .fill(borderColor)
                        .frame(height: 3)
                }
        }
    }
}

struct RocketLoadingView: View {
    var size: CGFloat = 120
    var caption: String? = nil
    let dark: Bool

    var body: some View {
        VStack(spacing: 8) {
            LottieView {
                try await DotLottieFile.named("rocket-loading")
            }
            .playing(loopMode: .loop)
            .resizable()
            .frame(width: size, height: size)

            if let caption, !caption.isEmpty {
                Text(caption)
                    .font(.subheadline)
                    .foregroundStyle(dark ? AppBrandColor.ice : AppPalette.onSurfaceVariant(false))
            }
        }
    }
}

private struct RoleSwitcherSection: View {
    let profile: Profile
    @ObservedObject var workspace: WorkspaceController
    let dark: Bool
    let useWorkspaceStyle: Bool
    var onSelectRole: ((String, String?) -> Void)? = nil

    private var cardSurface: Color {
        useWorkspaceStyle ? AppPalette.workspaceCardSurface(dark) : AppPalette.surface(dark)
    }

    private var borderColor: Color {
        useWorkspaceStyle ? AppPalette.workspaceOutlineVariant(dark) : AppPalette.outlineVariant(dark)
    }

    private var accentColor: Color {
        useWorkspaceStyle ? AppPalette.workspacePrimary(dark) : AppPalette.primary(dark)
    }

    private var selectedFill: Color {
        useWorkspaceStyle
            ? AppPalette.workspacePrimaryContainer(dark).opacity(dark ? 0.45 : 0.55)
            : AppPalette.primaryContainer(dark).opacity(dark ? 0.35 : 0.45)
    }

    var body: some View {
        if !profile.roles.isEmpty {
            VStack(alignment: .leading, spacing: 8) {
                HStack {
                    SectionHeaderView(
                        title: "Role Aktif",
                        subtitle: "Pilih role untuk mengatur hak akses aktif.",
                        dark: dark,
                        useWorkspaceText: useWorkspaceStyle
                    )
                    if workspace.editProfile.switchingRole {
                        ProgressView()
                    }
                }

                if let error = workspace.editProfile.roleError, !error.isEmpty {
                    Text(error)
                        .font(.footnote)
                        .foregroundStyle(.red)
                }

                VStack(spacing: 0) {
                    ForEach(Array(roleEntries.enumerated()), id: \.element.id) { index, entry in
                        if index > 0 {
                            Divider().overlay(borderColor)
                        }
                        Button {
                            guard !entry.isSelected else { return }
                            if let onSelectRole {
                                onSelectRole(entry.roleCode, entry.unitId)
                            } else {
                                workspace.switchRole(roleCode: entry.roleCode, unitId: entry.unitId)
                            }
                        } label: {
                            HStack(spacing: 12) {
                                Image(systemName: entry.isSelected ? "largecircle.fill.circle" : "circle")
                                    .foregroundStyle(
                                        entry.isSelected
                                            ? accentColor
                                            : (dark ? AppBrandColor.ice : AppPalette.onSurfaceVariant(false))
                                    )
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(entry.title)
                                        .font(.body.weight(entry.isSelected ? .semibold : .regular))
                                        .foregroundStyle(dark ? .white : AppPalette.onSurface(false))
                                    Text(entry.subtitle)
                                        .font(.caption)
                                        .foregroundStyle(dark ? AppBrandColor.ice : AppPalette.onSurfaceVariant(false))
                                }
                                Spacer()
                                if entry.isSelected {
                                    Text("Aktif")
                                        .font(.caption2.weight(.semibold))
                                        .foregroundStyle(accentColor)
                                        .padding(.horizontal, 8)
                                        .padding(.vertical, 3)
                                        .background(selectedFill, in: Capsule())
                                }
                            }
                            .padding(.horizontal, 16)
                            .padding(.vertical, 14)
                            .background(entry.isSelected ? selectedFill : Color.clear)
                        }
                        .buttonStyle(.plain)
                        .disabled(workspace.editProfile.switchingRole)
                    }
                }
                .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                .background(cardSurface, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                .overlay {
                    RoundedRectangle(cornerRadius: 14, style: .continuous)
                        .stroke(borderColor, lineWidth: 1)
                }
            }
        }
    }

    private var roleEntries: [RoleOptionEntry] {
        var entries: [RoleOptionEntry] = []
        for role in profile.roles {
            if role.unitScopes.isEmpty {
                let selected = profile.role == role.code && (profile.activeUnitId == nil || profile.activeUnitId?.isEmpty == true)
                entries.append(
                    RoleOptionEntry(
                        id: "\(role.code)__",
                        roleCode: role.code,
                        unitId: nil,
                        title: role.name,
                        subtitle: role.code,
                        isSelected: selected
                    )
                )
            } else {
                for scope in role.unitScopes {
                    let selected = profile.role == role.code && profile.activeUnitId == scope.unitId
                    entries.append(
                        RoleOptionEntry(
                            id: "\(role.code)__\(scope.unitId)",
                            roleCode: role.code,
                            unitId: scope.unitId,
                            title: "\(role.name) · \(scope.label)",
                            subtitle: role.code,
                            isSelected: selected
                        )
                    )
                }
            }
        }
        return entries
    }
}

private struct RoleOptionEntry: Identifiable {
    let id: String
    let roleCode: String
    let unitId: String?
    let title: String
    let subtitle: String
    let isSelected: Bool
}

private struct UsersListView: View {
    let profile: Profile
    @ObservedObject var workspace: WorkspaceController
    @Environment(\.colorScheme) private var colorScheme
    @State private var searchText = ""
    @State private var deletedTab = false
    @State private var showCreateForm = false
    @State private var confirmForceDeleteUser: UserDirectoryItem? = nil
    @State private var awaitingActionResult = false
    @State private var showSuccessOverlay = false
    @State private var errorAlertMessage: String? = nil

    private var dark: Bool { colorScheme == .dark }

    private var canCreate: Bool { profile.hasPermission(code: "users.create") }
    private var canRestore: Bool { profile.hasPermission(code: "users.restore") }
    private var canForceDelete: Bool { profile.hasPermission(code: "users.force_delete") }
    private var canImpersonateUsers: Bool {
        profile.hasPermission(code: "users.impersonate") && !profile.isImpersonating
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                Picker("Filter", selection: $deletedTab) {
                    Text("All").tag(false)
                    Text("Trashed").tag(true)
                }
                .pickerStyle(.segmented)
                .onChange(of: deletedTab) { _, isTrashed in
                    workspace.setUsersDeletedFilter(isTrashed)
                }

                AppOutlinedField(
                    label: "Cari nama, username, atau email",
                    text: $searchText,
                    autocapitalization: .never,
                    disableAutocorrection: true
                )
                .submitLabel(.search)
                .onSubmit {
                    workspace.refreshUsers(search: searchText)
                }
                .onChange(of: searchText) { _, newValue in
                    if newValue.isEmpty && !workspace.users.search.isEmpty {
                        workspace.refreshUsers(search: "")
                    }
                }

                if workspace.users.total > 0 || !workspace.users.loading {
                    Text("\(workspace.users.total) user ditemukan")
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(dark ? AppBrandColor.ice : AppPalette.onSurfaceVariant(false))
                }

                if let error = workspace.users.error, !error.isEmpty {
                    Text(error)
                        .font(.footnote)
                        .foregroundStyle(.red)
                }

                if let saveError = workspace.users.saveError, !saveError.isEmpty {
                    Text(saveError)
                        .font(.footnote)
                        .foregroundStyle(.red)
                }

                if let sessionError = workspace.editProfile.sessionError, !sessionError.isEmpty {
                    Text(sessionError)
                        .font(.footnote)
                        .foregroundStyle(.red)
                }

                if workspace.users.loading && workspace.users.items.isEmpty {
                    RocketLoadingView(size: 110, dark: dark)
                        .frame(maxWidth: .infinity)
                        .padding(.top, 24)
                } else if workspace.users.items.isEmpty && workspace.users.error == nil {
                    VStack(alignment: .leading, spacing: 4) {
                        Text(deletedTab ? "Tidak ada user di sampah" : "Tidak ada user")
                            .font(.headline)
                            .foregroundStyle(dark ? .white : AppPalette.onSurface(false))
                        Text(deletedTab ? "User yang dihapus sementara akan muncul di sini." : "Belum ada data user yang sesuai pencarian.")
                            .font(.subheadline)
                            .foregroundStyle(dark ? AppBrandColor.ice : AppPalette.onSurfaceVariant(false))
                    }
                    .padding(18)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(AppPalette.workspaceCardSurface(dark), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                    .overlay {
                        RoundedRectangle(cornerRadius: 14, style: .continuous)
                            .stroke(AppPalette.workspaceOutlineVariant(dark), lineWidth: 1)
                    }
                } else {
                    ForEach(workspace.users.items, id: \.id) { user in
                        NavigationLink {
                            UserDetailView(
                                userId: user.id,
                                isDeleted: deletedTab,
                                profile: profile,
                                workspace: workspace
                            )
                        } label: {
                            UserDirectoryCard(
                                user: user,
                                dark: dark,
                                isTrashed: deletedTab,
                                canImpersonate: !deletedTab && canImpersonateUsers && user.id != profile.id,
                                canRestore: deletedTab && canRestore,
                                canForceDelete: deletedTab && canForceDelete && user.id != profile.id,
                                actionBusy: workspace.editProfile.switchingSession || workspace.users.saving,
                                onImpersonate: {
                                    workspace.impersonate(user.id)
                                },
                                onRestore: {
                                    awaitingActionResult = true
                                    workspace.restoreUser(user.id)
                                },
                                onForceDelete: {
                                    confirmForceDeleteUser = user
                                }
                            )
                        }
                        .buttonStyle(.plain)
                    }

                    if workspace.users.hasMore {
                        Button {
                            workspace.loadMoreUsers()
                        } label: {
                            HStack(spacing: 8) {
                                if workspace.users.loading {
                                    ProgressView()
                                }
                                Text(workspace.users.loading ? "Memuat…" : "Muat lebih banyak")
                                    .font(.subheadline.weight(.semibold))
                            }
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 12)
                            .background(AppPalette.workspaceCardSurface(dark), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                            .overlay {
                                RoundedRectangle(cornerRadius: 14, style: .continuous)
                                    .stroke(AppPalette.workspaceOutlineVariant(dark), lineWidth: 1)
                            }
                        }
                        .buttonStyle(.plain)
                        .disabled(workspace.users.loading)
                    }
                }
            }
            .padding(.horizontal, 20)
            .padding(.top, 20)
            .padding(.bottom, 104)
            .frame(maxWidth: 760)
            .frame(maxWidth: .infinity)
        }
        .background(WorkspaceBackdropView(dark: dark))
        .navigationTitle("Daftar User")
        .navigationBarTitleDisplayMode(.inline)
        .toolbarBackground(AppPalette.surface(dark), for: .navigationBar)
        .toolbarBackground(.visible, for: .navigationBar)
        .toolbar {
            ToolbarItemGroup(placement: .topBarTrailing) {
                if canCreate && !deletedTab {
                    Button {
                        workspace.clearUsersFeedback()
                        showCreateForm = true
                    } label: {
                        Image(systemName: "plus")
                            .foregroundStyle(AppPalette.primary(dark))
                    }
                    .accessibilityLabel("Tambah user")
                }
                Button {
                    workspace.refreshUsers(search: searchText, showOverlay: true)
                } label: {
                    Image(systemName: "arrow.clockwise")
                        .foregroundStyle(AppPalette.primary(dark))
                }
                .disabled(workspace.users.loading || workspace.isManualRefreshing)
            }
        }
        .navigationDestination(isPresented: $showCreateForm) {
            UserFormView(mode: .create, profile: profile, workspace: workspace)
        }
        .alert("Hapus Permanen User?", isPresented: Binding(
            get: { confirmForceDeleteUser != nil },
            set: { if !$0 { confirmForceDeleteUser = nil } }
        )) {
            Button("Batal", role: .cancel) { confirmForceDeleteUser = nil }
            Button("Hapus Permanen", role: .destructive) {
                if let target = confirmForceDeleteUser {
                    awaitingActionResult = true
                    workspace.forceDeleteUser(target.id)
                }
                confirmForceDeleteUser = nil
            }
        } message: {
            Text("Akun \(confirmForceDeleteUser?.username ?? "") akan dihapus permanen dan tidak bisa dikembalikan.")
        }
        .successLottieOverlay(isPresented: $showSuccessOverlay)
        .alert("Terjadi kesalahan", isPresented: Binding(
            get: { errorAlertMessage != nil },
            set: { if !$0 { errorAlertMessage = nil } }
        )) {
            Button("OK", role: .cancel) { errorAlertMessage = nil }
        } message: {
            Text(errorAlertMessage ?? "")
        }
        .refreshable {
            workspace.refreshUsers(search: searchText, showOverlay: true)
        }
        .onAppear {
            searchText = workspace.users.search
            deletedTab = workspace.users.isDeleted
            workspace.ensureUsersLoaded()
        }
        .onChange(of: workspace.users.saving) { wasSaving, isSaving in
            guard awaitingActionResult, wasSaving, !isSaving else { return }
            awaitingActionResult = false
            if let err = workspace.users.saveError, !err.isEmpty {
                errorAlertMessage = err
            } else {
                showSuccessOverlay = true
            }
            workspace.clearUsersFeedback()
        }
    }
}

private struct UserDirectoryCard: View {
    let user: UserDirectoryItem
    let dark: Bool
    var isTrashed: Bool = false
    var canImpersonate: Bool = false
    var canRestore: Bool = false
    var canForceDelete: Bool = false
    var actionBusy: Bool = false
    var onImpersonate: (() -> Void)? = nil
    var onRestore: (() -> Void)? = nil
    var onForceDelete: (() -> Void)? = nil

    private var displayName: String {
        if let name = user.fullname?.trimmingCharacters(in: .whitespacesAndNewlines), !name.isEmpty {
            return name
        }
        return user.username
    }

    private var initials: String {
        let parts = displayName.split(whereSeparator: { $0.isWhitespace })
        let letters = parts.prefix(2).compactMap { $0.first }
        if !letters.isEmpty {
            return String(letters).uppercased()
        }
        return String(user.username.prefix(2)).uppercased()
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .top, spacing: 12) {
                Text(initials)
                    .font(.subheadline.bold())
                    .foregroundStyle(.white)
                    .frame(width: 40, height: 40)
                    .background(
                        LinearGradient(
                            colors: [AppBrandColor.unreadStart, AppBrandColor.unreadEnd],
                            startPoint: .topLeading,
                            endPoint: .bottomTrailing
                        ),
                        in: Circle()
                    )

                VStack(alignment: .leading, spacing: 2) {
                    Text(displayName)
                        .font(.headline)
                        .foregroundStyle(dark ? .white : AppPalette.onSurface(false))
                    Text("@\(user.username)")
                        .font(.caption.weight(.medium))
                        .foregroundStyle(dark ? AppBrandColor.ice : AppPalette.onSurfaceVariant(false))
                    Text(user.email)
                        .font(.subheadline)
                        .foregroundStyle(dark ? AppBrandColor.ice : AppPalette.onSurfaceVariant(false))
                        .lineLimit(1)
                }

                Spacer()

                if let status = user.statusName, !status.isEmpty {
                    Text(status)
                        .font(.caption2.weight(.semibold))
                        .foregroundStyle(AppPalette.workspaceOnPrimaryContainer(dark))
                        .padding(.horizontal, 8)
                        .padding(.vertical, 4)
                        .background(
                            AppPalette.workspacePrimaryContainer(dark).opacity(dark ? 0.55 : 0.7),
                            in: Capsule()
                        )
                }
            }

            if !user.roles.isEmpty {
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 6) {
                        ForEach(user.roles, id: \.id) { role in
                            Text(role.name)
                                .font(.caption2.weight(.medium))
                                .foregroundStyle(dark ? .white : AppPalette.onSurface(false))
                                .padding(.horizontal, 8)
                                .padding(.vertical, 4)
                                .background(
                                    (dark ? Color.white.opacity(0.10) : AppPalette.background(false)),
                                    in: RoundedRectangle(cornerRadius: 8, style: .continuous)
                                )
                                .overlay {
                                    RoundedRectangle(cornerRadius: 8, style: .continuous)
                                        .stroke(AppPalette.workspaceOutlineVariant(dark), lineWidth: 1)
                                }
                        }
                    }
                }
            }

            if canImpersonate || (isTrashed && (canRestore || canForceDelete)) {
                Divider().overlay(AppPalette.workspaceOutlineVariant(dark))
                HStack(spacing: 8) {
                    Spacer()
                    if canImpersonate, let onImpersonate {
                        Button {
                            onImpersonate()
                        } label: {
                            HStack(spacing: 6) {
                                if actionBusy {
                                    ProgressView().controlSize(.small)
                                } else {
                                    Image(systemName: "person.badge.key.fill").font(.caption)
                                }
                                Text("Impersonate").font(.caption.weight(.semibold))
                            }
                            .foregroundStyle(AppPalette.workspacePrimary(dark))
                            .padding(.horizontal, 12)
                            .padding(.vertical, 7)
                            .background(
                                AppPalette.workspacePrimaryContainer(dark).opacity(dark ? 0.5 : 0.7),
                                in: RoundedRectangle(cornerRadius: 8, style: .continuous)
                            )
                        }
                        .buttonStyle(.plain)
                        .disabled(actionBusy)
                    }
                    if isTrashed && canRestore, let onRestore {
                        Button {
                            onRestore()
                        } label: {
                            HStack(spacing: 5) {
                                Image(systemName: "arrow.uturn.backward").font(.caption)
                                Text("Restore").font(.caption.weight(.semibold))
                            }
                            .foregroundStyle(AppPalette.workspacePrimary(dark))
                            .padding(.horizontal, 12)
                            .padding(.vertical, 7)
                            .background(
                                AppPalette.workspacePrimaryContainer(dark).opacity(dark ? 0.5 : 0.7),
                                in: RoundedRectangle(cornerRadius: 8, style: .continuous)
                            )
                        }
                        .buttonStyle(.plain)
                        .disabled(actionBusy)
                    }
                    if isTrashed && canForceDelete, let onForceDelete {
                        Button {
                            onForceDelete()
                        } label: {
                            HStack(spacing: 5) {
                                Image(systemName: "trash.fill").font(.caption)
                                Text("Force Delete").font(.caption.weight(.semibold))
                            }
                            .foregroundStyle(.white)
                            .padding(.horizontal, 12)
                            .padding(.vertical, 7)
                            .background(Color.red.opacity(0.85), in: RoundedRectangle(cornerRadius: 8, style: .continuous))
                        }
                        .buttonStyle(.plain)
                        .disabled(actionBusy)
                    }
                }
            }
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(AppPalette.workspaceCardSurface(dark), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
        .overlay {
            RoundedRectangle(cornerRadius: 14, style: .continuous)
                .stroke(AppPalette.workspaceOutlineVariant(dark), lineWidth: 1)
        }
    }
}

private struct MenuTileButton: View {
    let title: String
    let icon: String
    let dark: Bool

    var body: some View {
        VStack(spacing: 8) {
            Image(systemName: icon)
                .font(.title2)
                .foregroundStyle(AppPalette.workspacePrimary(dark))
                .frame(height: 26)
            Text(title)
                .font(.caption.weight(.semibold))
                .foregroundStyle(dark ? .white : AppPalette.onSurface(false))
                .lineLimit(1)
        }
        .frame(maxWidth: .infinity, minHeight: 74)
        .padding(.vertical, 12)
        .padding(.horizontal, 8)
    }
}

private struct TenantsListView: View {
    @ObservedObject var workspace: WorkspaceController
    @Environment(\.colorScheme) private var colorScheme

    private var dark: Bool { colorScheme == .dark }


    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                if !workspace.tenants.loading {
                    Text("\(workspace.tenants.items.count) tenant")
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(dark ? AppBrandColor.ice : AppPalette.onSurfaceVariant(false))
                }

                if let error = workspace.tenants.error, !error.isEmpty {
                    Text(error)
                        .font(.footnote)
                        .foregroundStyle(.red)
                }

                if workspace.tenants.loading && workspace.tenants.items.isEmpty {
                    RocketLoadingView(size: 110, dark: dark)
                        .frame(maxWidth: .infinity)
                        .padding(.top, 24)
                } else if workspace.tenants.items.isEmpty {
                    VStack(alignment: .leading, spacing: 4) {
                        Text("Belum ada tenant")
                            .font(.headline)
                            .foregroundStyle(dark ? .white : AppPalette.onSurface(false))
                        Text("Data tenant akan muncul di sini.")
                            .font(.subheadline)
                            .foregroundStyle(dark ? AppBrandColor.ice : AppPalette.onSurfaceVariant(false))
                    }
                    .padding(18)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(AppPalette.workspaceCardSurface(dark), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                    .overlay {
                        RoundedRectangle(cornerRadius: 14, style: .continuous)
                            .stroke(AppPalette.workspaceOutlineVariant(dark), lineWidth: 1)
                    }
                } else {
                    ForEach(workspace.tenants.items, id: \.id) { tenant in
                        TenantDirectoryCard(tenant: tenant, dark: dark)
                    }
                }
            }
            .padding(.horizontal, 20)
            .padding(.top, 20)
            .padding(.bottom, 104)
            .frame(maxWidth: 760)
            .frame(maxWidth: .infinity)
        }
        .background(WorkspaceBackdropView(dark: dark))
        .navigationTitle("Daftar Tenant")
        .navigationBarTitleDisplayMode(.inline)
        .toolbarBackground(AppPalette.surface(dark), for: .navigationBar)
        .toolbarBackground(.visible, for: .navigationBar)
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button {
                    workspace.refreshTenants(showOverlay: true)
                } label: {
                    Image(systemName: "arrow.clockwise")
                        .foregroundStyle(AppPalette.primary(dark))
                }
                .disabled(workspace.tenants.loading || workspace.isManualRefreshing)
            }
        }
        .refreshable {
            workspace.refreshTenants(showOverlay: true)
        }
        .onAppear {
            workspace.ensureTenantsLoaded()
        }
    }
}

private struct TenantDirectoryCard: View {
    let tenant: TenantDirectoryItem
    let dark: Bool

    var body: some View {
        HStack(spacing: 12) {
            Image(systemName: "building.2.fill")
                .font(.title3)
                .foregroundStyle(AppPalette.workspacePrimary(dark))
                .frame(width: 28, height: 28)

            VStack(alignment: .leading, spacing: 2) {
                Text(tenant.name)
                    .font(.headline)
                    .foregroundStyle(dark ? .white : AppPalette.onSurface(false))
                Text(tenant.code)
                    .font(.caption.weight(.medium))
                    .foregroundStyle(dark ? AppBrandColor.ice : AppPalette.onSurfaceVariant(false))
            }
            Spacer()
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(AppPalette.workspaceCardSurface(dark), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
        .overlay {
            RoundedRectangle(cornerRadius: 14, style: .continuous)
                .stroke(AppPalette.workspaceOutlineVariant(dark), lineWidth: 1)
        }
    }
}

private struct SwitchTenantSheet: View {
    let profile: Profile
    @ObservedObject var workspace: WorkspaceController
    @Environment(\.dismiss) private var dismiss
    @Environment(\.colorScheme) private var colorScheme
    @State private var searchText = ""

    private var dark: Bool { colorScheme == .dark }


    private var orderedTenants: [TenantOption] {
        let query = searchText.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        let filtered = query.isEmpty ? profile.tenants : profile.tenants.filter {
            $0.name.lowercased().contains(query) || $0.code.lowercased().contains(query)
        }
        return filtered.sorted { lhs, rhs in
            let lhsCurrent = lhs.id == profile.activeTenantId
            let rhsCurrent = rhs.id == profile.activeTenantId
            if lhsCurrent != rhsCurrent { return lhsCurrent }
            return lhs.name.localizedCaseInsensitiveCompare(rhs.name) == .orderedAscending
        }
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    AppOutlinedField(
                        label: "Cari kode atau nama tenant",
                        text: $searchText,
                        autocapitalization: .never,
                        disableAutocorrection: true
                    )

                    if let error = workspace.editProfile.tenantError, !error.isEmpty {
                        Text(error)
                            .font(.footnote)
                            .foregroundStyle(.red)
                    }

                    if profile.tenants.isEmpty {
                        Text("Tidak ada tenant tersedia.")
                            .font(.subheadline)
                            .foregroundStyle(AppPalette.onSurfaceVariant(dark))
                            .padding(.top, 8)
                    } else if orderedTenants.isEmpty {
                        Text("Tidak ada tenant yang cocok.")
                            .font(.subheadline)
                            .foregroundStyle(AppPalette.onSurfaceVariant(dark))
                            .padding(.top, 8)
                    } else {
                        VStack(spacing: 0) {
                            ForEach(Array(orderedTenants.enumerated()), id: \.element.id) { index, tenant in
                                if index > 0 {
                                    Divider().overlay(AppPalette.outlineVariant(dark))
                                }
                                let isCurrent = tenant.id == profile.activeTenantId
                                HStack(spacing: 12) {
                                    VStack(alignment: .leading, spacing: 2) {
                                        Text(tenant.name)
                                            .font(.body.weight(isCurrent ? .semibold : .regular))
                                            .foregroundStyle(AppPalette.onSurface(dark))
                                        Text(tenant.code)
                                            .font(.caption)
                                            .foregroundStyle(AppPalette.onSurfaceVariant(dark))
                                    }
                                    Spacer()
                                    if isCurrent {
                                        Text("Saat ini")
                                            .font(.caption2.weight(.semibold))
                                            .foregroundStyle(AppPalette.primary(dark))
                                            .padding(.horizontal, 10)
                                            .padding(.vertical, 5)
                                            .background(AppPalette.primaryContainer(dark).opacity(dark ? 0.35 : 0.55), in: Capsule())
                                    } else {
                                        Button {
                                            workspace.switchTenant(tenant.id)
                                        } label: {
                                            HStack(spacing: 4) {
                                                if workspace.editProfile.switchingTenant {
                                                    ProgressView().controlSize(.small)
                                                } else {
                                                    Image(systemName: "arrow.left.arrow.right")
                                                        .font(.caption2)
                                                }
                                                Text("Switch")
                                                    .font(.caption.weight(.semibold))
                                            }
                                            .foregroundStyle(.white)
                                            .padding(.horizontal, 12)
                                            .padding(.vertical, 7)
                                            .background(Color.green.opacity(dark ? 0.75 : 0.85), in: RoundedRectangle(cornerRadius: 8, style: .continuous))
                                        }
                                        .buttonStyle(.plain)
                                        .disabled(workspace.editProfile.switchingTenant)
                                    }
                                }
                                .padding(.horizontal, 16)
                                .padding(.vertical, 14)
                            }
                        }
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
            .navigationTitle("Ganti Tenant")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("Tutup") { dismiss() }
                }
            }
            .onChange(of: profile.activeTenantId) { _, _ in
                dismiss()
            }
        }
    }
}

private struct SectionHeaderView: View {
    let title: String
    var subtitle: String? = nil
    let dark: Bool
    var useWorkspaceText: Bool = true

    var body: some View {
        VStack(alignment: .leading, spacing: 3) {
            Text(title)
                .font(.headline.bold())
                .foregroundStyle(useWorkspaceText ? (dark ? .white : AppPalette.onSurface(false)) : AppPalette.onSurface(dark))
            if let subtitle, !subtitle.isEmpty {
                Text(subtitle)
                    .font(.subheadline)
                    .foregroundStyle(useWorkspaceText ? (dark ? AppBrandColor.ice : AppPalette.onSurfaceVariant(false)) : AppPalette.onSurfaceVariant(dark))
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

private struct SuccessLottieOverlayModifier: ViewModifier {
    @Binding var isPresented: Bool

    func body(content: Content) -> some View {
        content.overlay {
            if isPresented {
                ZStack {
                    Color.black.opacity(0.28)
                        .ignoresSafeArea()

                    LottieView {
                        try await DotLottieFile.named("success-check")
                    }
                    .playing(loopMode: .playOnce)
                    .resizable()
                    .frame(width: 190, height: 190)
                }
                .transition(.opacity)
                .task {
                    try? await Task.sleep(for: .seconds(1.6))
                    withAnimation(.easeInOut(duration: 0.2)) {
                        isPresented = false
                    }
                }
            }
        }
        .animation(.easeInOut(duration: 0.2), value: isPresented)
    }
}

private extension View {
    func successLottieOverlay(isPresented: Binding<Bool>) -> some View {
        modifier(SuccessLottieOverlayModifier(isPresented: isPresented))
    }
}

private struct UserDetailView: View {
    let userId: String
    let isDeleted: Bool
    let profile: Profile
    @ObservedObject var workspace: WorkspaceController
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.dismiss) private var dismiss

    @State private var showEdit = false
    @State private var editingDetail: UserDetail? = nil
    @State private var confirmDelete = false
    @State private var confirmForceDelete = false
    @State private var awaitingActionResult = false
    @State private var showSuccessOverlay = false
    @State private var errorAlertMessage: String? = nil

    private var dark: Bool { colorScheme == .dark }
    private var canUpdate: Bool { !isDeleted && profile.hasPermission(code: "users.update") && userId != profile.id }
    private var canDelete: Bool { !isDeleted && profile.hasPermission(code: "users.delete") && userId != profile.id }
    private var canRestore: Bool { isDeleted && profile.hasPermission(code: "users.restore") }
    private var canForceDelete: Bool { isDeleted && profile.hasPermission(code: "users.force_delete") && userId != profile.id }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                if workspace.users.detailLoading && workspace.users.detail == nil {
                    RocketLoadingView(size: 110, dark: dark)
                        .frame(maxWidth: .infinity)
                        .padding(.top, 24)
                } else if let error = workspace.users.detailError, !error.isEmpty {
                    Text(error).font(.footnote).foregroundStyle(.red)
                } else if let detail = workspace.users.detail {
                    SectionHeaderView(title: "Akun", dark: dark, useWorkspaceText: false)

                    VStack(alignment: .leading, spacing: 12) {
                        ProfileDetailRow(label: "Username", value: detail.username, dark: dark)
                        ProfileDetailRow(label: "Email", value: detail.email, dark: dark)
                        ProfileDetailRow(label: "Nama lengkap", value: detail.fullname, dark: dark)
                        ProfileDetailRow(label: "Nomor telepon", value: detail.phone, dark: dark)
                        ProfileDetailRow(label: "Verifikasi email", value: detail.isEmailVerified ? "Ya" : "Tidak", dark: dark)
                        ProfileDetailRow(label: "Status", value: detail.statusName, dark: dark)
                        ProfileDetailRow(label: "Login terakhir", value: detail.lastLoginAt, dark: dark)
                    }
                    .padding(18)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(AppPalette.surface(dark), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                    .overlay {
                        RoundedRectangle(cornerRadius: 14, style: .continuous)
                            .stroke(AppPalette.outlineVariant(dark), lineWidth: 1)
                    }

                    SectionHeaderView(title: "Profil Penulis & Sosial Media", dark: dark, useWorkspaceText: false)
                        .padding(.top, 6)

                    VStack(alignment: .leading, spacing: 12) {
                        ProfileDetailRow(label: "Profile URL", value: detail.authorProfileUrl, dark: dark)
                        ProfileDetailRow(label: "Bio", value: detail.authorBio, dark: dark)
                        ProfileDetailRow(label: "Instagram", value: detail.authorInstagramHandle, dark: dark)
                        ProfileDetailRow(label: "X", value: detail.authorXHandle, dark: dark)
                        ProfileDetailRow(label: "Facebook", value: detail.authorFacebookHandle, dark: dark)
                        ProfileDetailRow(label: "YouTube", value: detail.authorYouTubeHandle, dark: dark)
                        ProfileDetailRow(label: "TikTok", value: detail.authorTikTokHandle, dark: dark)
                    }
                    .padding(18)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(AppPalette.surface(dark), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                    .overlay {
                        RoundedRectangle(cornerRadius: 14, style: .continuous)
                            .stroke(AppPalette.outlineVariant(dark), lineWidth: 1)
                    }

                    SectionHeaderView(title: "Role", dark: dark, useWorkspaceText: false)
                        .padding(.top, 6)

                    VStack(alignment: .leading, spacing: 8) {
                        if detail.roles.isEmpty {
                            Text("—").font(.body).foregroundStyle(AppPalette.onSurfaceVariant(dark))
                        } else {
                            ScrollView(.horizontal, showsIndicators: false) {
                                HStack(spacing: 8) {
                                    ForEach(detail.roles, id: \.id) { role in
                                        Text(role.name)
                                            .font(.caption.weight(.semibold))
                                            .foregroundStyle(AppPalette.primary(dark))
                                            .padding(.horizontal, 10)
                                            .padding(.vertical, 6)
                                            .background(AppPalette.primaryContainer(dark).opacity(dark ? 0.35 : 0.55), in: Capsule())
                                    }
                                }
                            }
                        }
                    }
                    .padding(18)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(AppPalette.surface(dark), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                    .overlay {
                        RoundedRectangle(cornerRadius: 14, style: .continuous)
                            .stroke(AppPalette.outlineVariant(dark), lineWidth: 1)
                    }

                    if let saveError = workspace.users.saveError, !saveError.isEmpty {
                        Text(saveError).font(.footnote).foregroundStyle(.red)
                    }

                    if canRestore {
                        AppSubmitButton(title: "Restore User", busy: workspace.users.saving, enabled: !workspace.users.saving) {
                            awaitingActionResult = true
                            workspace.restoreUser(userId)
                        }
                    }

                    if canForceDelete {
                        AppOutlinedButton(
                            title: "Force Delete",
                            textColor: .red,
                            busy: workspace.users.saving,
                            enabled: !workspace.users.saving
                        ) {
                            confirmForceDelete = true
                        }
                    }
                }
            }
            .padding(20)
            .frame(maxWidth: 760)
            .frame(maxWidth: .infinity)
        }
        .background(AppPalette.background(dark).ignoresSafeArea())
        .navigationTitle("Detail User")
        .navigationBarTitleDisplayMode(.inline)
        .toolbarBackground(AppPalette.surface(dark), for: .navigationBar)
        .toolbarBackground(.visible, for: .navigationBar)
        .toolbar {
            ToolbarItemGroup(placement: .topBarTrailing) {
                if canUpdate, let detail = workspace.users.detail {
                    Button {
                        workspace.clearUsersFeedback()
                        editingDetail = detail
                        showEdit = true
                    } label: {
                        Image(systemName: "square.and.pencil")
                            .foregroundStyle(AppPalette.primary(dark))
                    }
                    .accessibilityLabel("Update user")
                }
                if canDelete, workspace.users.detail != nil {
                    Button {
                        confirmDelete = true
                    } label: {
                        Image(systemName: "trash")
                            .foregroundStyle(.red)
                    }
                    .accessibilityLabel("Hapus user")
                }
            }
        }
        .navigationDestination(isPresented: $showEdit) {
            if let detail = editingDetail {
                UserFormView(mode: .edit(detail), profile: profile, workspace: workspace)
            }
        }
        .alert("Hapus User?", isPresented: $confirmDelete) {
            Button("Batal", role: .cancel) {}
            Button("Hapus", role: .destructive) {
                awaitingActionResult = true
                workspace.deleteUser(userId)
            }
        } message: {
            Text("User akan dipindahkan ke tab Trashed.")
        }
        .alert("Hapus Permanen User?", isPresented: $confirmForceDelete) {
            Button("Batal", role: .cancel) {}
            Button("Hapus Permanen", role: .destructive) {
                awaitingActionResult = true
                workspace.forceDeleteUser(userId)
            }
        } message: {
            Text("User akan dihapus permanen dan tidak bisa dikembalikan.")
        }
        .successLottieOverlay(isPresented: $showSuccessOverlay)
        .alert("Terjadi kesalahan", isPresented: Binding(
            get: { errorAlertMessage != nil },
            set: { if !$0 { errorAlertMessage = nil } }
        )) {
            Button("OK", role: .cancel) { errorAlertMessage = nil }
        } message: {
            Text(errorAlertMessage ?? "")
        }
        .onAppear {
            workspace.loadUserDetail(id: userId, isDeleted: isDeleted)
        }
        .onChange(of: workspace.users.saving) { wasSaving, isSaving in
            guard awaitingActionResult, wasSaving, !isSaving else { return }
            awaitingActionResult = false
            if let err = workspace.users.saveError, !err.isEmpty {
                errorAlertMessage = err
                workspace.clearUsersFeedback()
            } else if workspace.users.deletedUserId == userId {
                workspace.clearUsersFeedback()
                dismiss()
            }
        }
    }
}

private enum UserFormMode {
    case create
    case edit(UserDetail)
}

private struct UserFormView: View {
    let mode: UserFormMode
    let profile: Profile
    @ObservedObject var workspace: WorkspaceController
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.dismiss) private var dismiss

    @State private var username = ""
    @State private var email = ""
    @State private var firstName = ""
    @State private var lastName = ""
    @State private var phone = ""
    @State private var statusId: Int = 1
    @State private var selectedRoleIds: Set<Int> = []
    @State private var authorProfileUrl = ""
    @State private var authorBio = ""
    @State private var authorInstagramHandle = ""
    @State private var authorXHandle = ""
    @State private var authorFacebookHandle = ""
    @State private var authorYouTubeHandle = ""
    @State private var authorTikTokHandle = ""
    @State private var awaitingSaveResult = false
    @State private var showSuccessOverlay = false
    @State private var errorAlertMessage: String? = nil

    private var dark: Bool { colorScheme == .dark }
    private var isEdit: Bool {
        if case .edit = mode { return true }
        return false
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                SectionHeaderView(
                    title: "Informasi Akun",
                    subtitle: isEdit ? "Perbarui data akun pengguna." : "Lengkapi data akun pengguna baru.",
                    dark: dark,
                    useWorkspaceText: false
                )

                AppOutlinedField(
                    label: "Username",
                    text: $username,
                    autocapitalization: .never,
                    disableAutocorrection: true,
                    enabled: !isEdit && !workspace.users.saving
                )
                AppOutlinedField(
                    label: "Email",
                    text: $email,
                    keyboard: .emailAddress,
                    autocapitalization: .never,
                    disableAutocorrection: true,
                    enabled: !isEdit && !workspace.users.saving
                )
                AppOutlinedField(label: "Nama depan", text: $firstName, enabled: !workspace.users.saving)
                AppOutlinedField(label: "Nama belakang (opsional)", text: $lastName, enabled: !workspace.users.saving)
                AppOutlinedField(label: "Nomor telepon", text: $phone, keyboard: .phonePad, enabled: !workspace.users.saving)

                if let options = workspace.users.formOptions {
                    if !options.statuses.isEmpty {
                        SectionHeaderView(title: "Status", dark: dark, useWorkspaceText: false)
                            .padding(.top, 4)

                        VStack(spacing: 0) {
                            ForEach(Array(options.statuses.enumerated()), id: \.element.id) { index, status in
                                if index > 0 {
                                    Divider().overlay(AppPalette.outlineVariant(dark))
                                }
                                let selected = statusId == Int(status.id)
                                Button {
                                    statusId = Int(status.id)
                                } label: {
                                    HStack {
                                        Image(systemName: selected ? "largecircle.fill.circle" : "circle")
                                            .foregroundStyle(selected ? AppPalette.primary(dark) : AppPalette.onSurfaceVariant(dark))
                                        Text(status.name)
                                            .font(.body)
                                            .foregroundStyle(AppPalette.onSurface(dark))
                                        Spacer()
                                    }
                                    .padding(.horizontal, 16)
                                    .padding(.vertical, 12)
                                }
                                .buttonStyle(.plain)
                            }
                        }
                        .background(AppPalette.surface(dark), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                        .overlay {
                            RoundedRectangle(cornerRadius: 14, style: .continuous)
                                .stroke(AppPalette.outlineVariant(dark), lineWidth: 1)
                        }
                    }

                    if !options.roles.isEmpty {
                        SectionHeaderView(title: "Role", dark: dark, useWorkspaceText: false)
                            .padding(.top, 4)

                        VStack(spacing: 0) {
                            ForEach(Array(options.roles.enumerated()), id: \.element.id) { index, role in
                                if index > 0 {
                                    Divider().overlay(AppPalette.outlineVariant(dark))
                                }
                                let roleId = Int(role.id)
                                let checked = selectedRoleIds.contains(roleId)
                                Button {
                                    if checked {
                                        selectedRoleIds.remove(roleId)
                                    } else {
                                        selectedRoleIds.insert(roleId)
                                    }
                                } label: {
                                    HStack {
                                        Image(systemName: checked ? "checkmark.square.fill" : "square")
                                            .foregroundStyle(checked ? AppPalette.primary(dark) : AppPalette.onSurfaceVariant(dark))
                                        Text(role.name)
                                            .font(.body)
                                            .foregroundStyle(AppPalette.onSurface(dark))
                                        Spacer()
                                    }
                                    .padding(.horizontal, 16)
                                    .padding(.vertical, 12)
                                }
                                .buttonStyle(.plain)
                            }
                        }
                        .background(AppPalette.surface(dark), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                        .overlay {
                            RoundedRectangle(cornerRadius: 14, style: .continuous)
                                .stroke(AppPalette.outlineVariant(dark), lineWidth: 1)
                        }
                    }
                }

                SectionHeaderView(
                    title: "Profil Penulis & Sosial Media",
                    subtitle: "Opsional.",
                    dark: dark,
                    useWorkspaceText: false
                )
                .padding(.top, 6)

                AppOutlinedField(
                    label: "Profile URL",
                    text: $authorProfileUrl,
                    keyboard: .URL,
                    autocapitalization: .never,
                    disableAutocorrection: true,
                    enabled: !workspace.users.saving
                )
                AppOutlinedField(label: "Bio", text: $authorBio, enabled: !workspace.users.saving)
                AppOutlinedField(
                    label: "Instagram",
                    text: $authorInstagramHandle,
                    autocapitalization: .never,
                    disableAutocorrection: true,
                    enabled: !workspace.users.saving
                )
                AppOutlinedField(
                    label: "X",
                    text: $authorXHandle,
                    autocapitalization: .never,
                    disableAutocorrection: true,
                    enabled: !workspace.users.saving
                )
                AppOutlinedField(
                    label: "Facebook",
                    text: $authorFacebookHandle,
                    autocapitalization: .never,
                    disableAutocorrection: true,
                    enabled: !workspace.users.saving
                )
                AppOutlinedField(
                    label: "YouTube",
                    text: $authorYouTubeHandle,
                    autocapitalization: .never,
                    disableAutocorrection: true,
                    enabled: !workspace.users.saving
                )
                AppOutlinedField(
                    label: "TikTok",
                    text: $authorTikTokHandle,
                    autocapitalization: .never,
                    disableAutocorrection: true,
                    enabled: !workspace.users.saving
                )

                if let error = workspace.users.saveError, !error.isEmpty {
                    Text(error).font(.footnote).foregroundStyle(.red)
                }

                AppSubmitButton(
                    title: isEdit ? "Simpan perubahan" : "Buat user",
                    busy: workspace.users.saving,
                    enabled: !workspace.users.saving
                ) {
                    let input = UserFormInput(
                        username: username.trimmingCharacters(in: .whitespacesAndNewlines),
                        email: email.trimmingCharacters(in: .whitespacesAndNewlines),
                        firstName: firstName.trimmingCharacters(in: .whitespacesAndNewlines),
                        lastName: lastName.trimmingCharacters(in: .whitespacesAndNewlines).nilIfBlank(),
                        phone: phone.trimmingCharacters(in: .whitespacesAndNewlines),
                        statusId: Int32(statusId),
                        roleIds: selectedRoleIds.sorted().map { KotlinInt(int: Int32($0)) },
                        authorProfileUrl: authorProfileUrl.trimmingCharacters(in: .whitespacesAndNewlines).nilIfBlank(),
                        authorBio: authorBio.trimmingCharacters(in: .whitespacesAndNewlines).nilIfBlank(),
                        authorInstagramHandle: authorInstagramHandle.trimmingCharacters(in: .whitespacesAndNewlines).nilIfBlank(),
                        authorXHandle: authorXHandle.trimmingCharacters(in: .whitespacesAndNewlines).nilIfBlank(),
                        authorFacebookHandle: authorFacebookHandle.trimmingCharacters(in: .whitespacesAndNewlines).nilIfBlank(),
                        authorYouTubeHandle: authorYouTubeHandle.trimmingCharacters(in: .whitespacesAndNewlines).nilIfBlank(),
                        authorTikTokHandle: authorTikTokHandle.trimmingCharacters(in: .whitespacesAndNewlines).nilIfBlank()
                    )
                    awaitingSaveResult = true
                    switch mode {
                    case .create:
                        workspace.createUser(input)
                    case .edit(let detail):
                        workspace.updateUser(id: detail.id, input: input)
                    }
                }
            }
            .padding(20)
            .frame(maxWidth: 760)
            .frame(maxWidth: .infinity)
        }
        .background(AppPalette.background(dark).ignoresSafeArea())
        .navigationTitle(isEdit ? "Update User" : "Tambah User")
        .navigationBarTitleDisplayMode(.inline)
        .toolbarBackground(AppPalette.surface(dark), for: .navigationBar)
        .toolbarBackground(.visible, for: .navigationBar)
        .successLottieOverlay(isPresented: $showSuccessOverlay)
        .alert(isEdit ? "Gagal memperbarui user" : "Gagal membuat user", isPresented: Binding(
            get: { errorAlertMessage != nil },
            set: { if !$0 { errorAlertMessage = nil } }
        )) {
            Button("OK", role: .cancel) { errorAlertMessage = nil }
        } message: {
            Text(errorAlertMessage ?? "")
        }
        .onAppear {
            workspace.clearUsersFeedback()
            workspace.loadUserFormOptions()
            if case .edit(let detail) = mode {
                username = detail.username
                email = detail.email
                firstName = detail.firstName ?? ""
                lastName = detail.lastName ?? ""
                phone = detail.phone ?? ""
                if let sid = detail.statusId?.int32Value {
                    statusId = Int(sid)
                }
                selectedRoleIds = Set(detail.roles.map { Int($0.id) })
                authorProfileUrl = detail.authorProfileUrl ?? ""
                authorBio = detail.authorBio ?? ""
                authorInstagramHandle = detail.authorInstagramHandle ?? ""
                authorXHandle = detail.authorXHandle ?? ""
                authorFacebookHandle = detail.authorFacebookHandle ?? ""
                authorYouTubeHandle = detail.authorYouTubeHandle ?? ""
                authorTikTokHandle = detail.authorTikTokHandle ?? ""
            }
        }
        .onChange(of: workspace.users.saving) { wasSaving, isSaving in
            guard awaitingSaveResult, wasSaving, !isSaving else { return }
            awaitingSaveResult = false
            if let err = workspace.users.saveError, !err.isEmpty {
                errorAlertMessage = err
                workspace.clearUsersFeedback()
            } else {
                showSuccessOverlay = true
                workspace.clearUsersFeedback()
                if case .create = mode {
                    Task { @MainActor in
                        try? await Task.sleep(for: .seconds(1.6))
                        dismiss()
                    }
                }
            }
        }
    }
}

private struct QuickCreateSheet: View {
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

private extension String {
    func nilIfBlank() -> String? {
        let trimmed = trimmingCharacters(in: .whitespacesAndNewlines)
        return trimmed.isEmpty ? nil : trimmed
    }
}
