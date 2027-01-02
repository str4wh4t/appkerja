import Shared
import SwiftUI

struct UsersListView: View {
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

                if workspace.users.items.isEmpty && !workspace.users.loading && workspace.users.error == nil {
                    AppEmptyStateCard(dark: dark)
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

struct UserDirectoryCard: View {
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
                AppListDivider(color: AppPalette.workspaceOutlineVariant(dark))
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

struct UserDetailView: View {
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

enum UserFormMode {
    case create
    case edit(UserDetail)
}

struct UserFormView: View {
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
                                    AppListDivider(color: AppPalette.outlineVariant(dark))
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
                        .appGroupedCard(
                            background: AppPalette.surface(dark),
                            border: AppPalette.outlineVariant(dark)
                        )
                    }

                    if !options.roles.isEmpty {
                        SectionHeaderView(title: "Role", dark: dark, useWorkspaceText: false)
                            .padding(.top, 4)

                        VStack(spacing: 0) {
                            ForEach(Array(options.roles.enumerated()), id: \.element.id) { index, role in
                                if index > 0 {
                                    AppListDivider(color: AppPalette.outlineVariant(dark))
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
                        .appGroupedCard(
                            background: AppPalette.surface(dark),
                            border: AppPalette.outlineVariant(dark)
                        )
                    }
                }

                SocialProfileFieldsSection(
                    subtitle: "Opsional.",
                    dark: dark,
                    enabled: !workspace.users.saving,
                    authorProfileUrl: $authorProfileUrl,
                    authorBio: $authorBio,
                    authorInstagramHandle: $authorInstagramHandle,
                    authorXHandle: $authorXHandle,
                    authorFacebookHandle: $authorFacebookHandle,
                    authorYouTubeHandle: $authorYouTubeHandle,
                    authorTikTokHandle: $authorTikTokHandle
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
