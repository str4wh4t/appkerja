import Shared
import SwiftUI

struct TenantsListView: View {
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

                if workspace.tenants.items.isEmpty && !workspace.tenants.loading && workspace.tenants.error == nil {
                    AppEmptyStateCard(dark: dark)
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

struct TenantDirectoryCard: View {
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
        .appWorkspaceCard(dark: dark)
    }
}
