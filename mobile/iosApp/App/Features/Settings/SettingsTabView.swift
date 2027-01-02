import Shared
import SwiftUI

struct SettingsTabView: View {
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
                            AppListDivider(color: AppPalette.workspaceOutlineVariant(dark))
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
                .appGroupedCard(
                    background: AppPalette.workspaceCardSurface(dark),
                    border: AppPalette.workspaceOutlineVariant(dark)
                )

                SectionHeaderView(title: "Informasi aplikasi", dark: dark)
                    .padding(.top, 6)

                VStack(spacing: 0) {
                    SoftwareDetailRow(icon: "tag", label: "Versi", value: controller.settingsStore.software.version, dark: dark)
                    AppListDivider(color: AppPalette.workspaceOutlineVariant(dark))
                    SoftwareDetailRow(icon: "number", label: "Build", value: controller.settingsStore.software.build, dark: dark)
                }
                .appGroupedCard(
                    background: AppPalette.workspaceCardSurface(dark),
                    border: AppPalette.workspaceOutlineVariant(dark)
                )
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

struct SoftwareDetailRow: View {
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
