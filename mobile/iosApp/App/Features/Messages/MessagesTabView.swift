import Shared
import SwiftUI

struct MessagesTabView: View {
    @ObservedObject var workspace: WorkspaceController
    @Environment(\.colorScheme) private var colorScheme

    private var dark: Bool { colorScheme == .dark }


    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                if let result = workspace.inbox.result {
                    if result.items.isEmpty {
                        AppEmptyStateCard(dark: dark)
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
