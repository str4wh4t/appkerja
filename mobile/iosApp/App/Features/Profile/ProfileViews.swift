import Shared
import SwiftUI

struct ProfileView: View {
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

struct ProfileDetailRow: View {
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

struct EditProfileView: View {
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

                SocialProfileFieldsSection(
                    subtitle: "Opsional. Tampilkan tautan profil dan akun media sosial Anda.",
                    dark: dark,
                    enabled: !workspace.editProfile.saving,
                    authorProfileUrl: $authorProfileUrl,
                    authorBio: $authorBio,
                    authorInstagramHandle: $authorInstagramHandle,
                    authorXHandle: $authorXHandle,
                    authorFacebookHandle: $authorFacebookHandle,
                    authorYouTubeHandle: $authorYouTubeHandle,
                    authorTikTokHandle: $authorTikTokHandle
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

struct RoleSwitcherSection: View {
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
                            AppListDivider(color: borderColor)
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
                .appGroupedCard(background: cardSurface, border: borderColor)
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

struct RoleOptionEntry: Identifiable {
    let id: String
    let roleCode: String
    let unitId: String?
    let title: String
    let subtitle: String
    let isSelected: Bool
}

struct SwitchTenantSheet: View {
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
                                    AppListDivider(color: AppPalette.outlineVariant(dark))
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
