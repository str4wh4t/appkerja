import Shared
import SwiftUI

struct NotificationsTabView: View {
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

                if let overview = workspace.dashboard.overview {
                    if overview.notices.isEmpty {
                        AppEmptyStateCard(dark: dark)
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
