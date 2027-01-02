import Shared
import SwiftUI

struct HomeTabView: View {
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
                                AppListDivider(color: AppPalette.workspaceOutlineVariant(dark))
                            }
                            HStack(spacing: 0) {
                                ForEach(0..<3, id: \.self) { col in
                                    if col > 0 {
                                        AppListDivider(color: AppPalette.workspaceOutlineVariant(dark))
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

                if let notices = workspace.dashboard.overview?.notices {
                    let recent = Array(notices.filter { $0.unread }.prefix(3))
                    SectionHeaderView(title: "Notifikasi terbaru", dark: dark)
                        .padding(.top, 4)

                    VStack(spacing: 0) {
                        if recent.isEmpty {
                            AppEmptyStateCard(dark: dark, boxed: false)
                        } else {
                            ForEach(Array(recent.enumerated()), id: \.element.id) { index, notice in
                                if index > 0 {
                                    AppListDivider(color: AppPalette.workspaceOutlineVariant(dark))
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

struct ContextMetricView: View {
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

struct SummaryTile: View {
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

struct MenuTileButton: View {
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
