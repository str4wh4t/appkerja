import Lottie
import Shared
import SwiftUI

struct WorkspaceOverlayView: View {
    let dark: Bool
    let lottieName: String
    var errorMessage: String? = nil
    var onRetry: (() -> Void)? = nil

    var body: some View {
        let borderColor = AppPalette.workspaceOutlineVariant(dark)
        let isError = errorMessage != nil

        ZStack {
            Color.black.opacity(dark ? 0.55 : 0.30)
                .ignoresSafeArea()

            VStack(spacing: 16) {
                LottieView {
                    try await DotLottieFile.named(lottieName)
                }
                .playing(loopMode: .loop)
                .resizable()
                .frame(width: isError ? 180 : 160, height: isError ? 180 : 160)

                if let errorMessage, !errorMessage.isEmpty {
                    let displayMessage = errorMessage.localizedCaseInsensitiveContains("terhubung ke server")
                        ? "Tidak bisa terhubung ke server"
                        : errorMessage

                    Text(displayMessage)
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(.white)
                        .multilineTextAlignment(.center)
                        .padding(.horizontal, 16)
                        .padding(.vertical, 12)
                        .frame(maxWidth: .infinity)
                        .background(Color.red.opacity(0.92))

                    if let onRetry {
                        Button("Coba lagi") {
                            onRetry()
                        }
                        .font(.headline.weight(.semibold))
                        .foregroundStyle(AppPalette.workspacePrimary(dark))
                        .padding(.top, 2)
                    }
                }
            }
            .frame(maxWidth: .infinity)
            .padding(.vertical, isError ? 28 : 32)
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

struct SectionHeaderView: View {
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

/// Crisp 1pt divider that avoids subpixel anti-aliasing disappearance in ScrollViews.
struct AppListDivider: View {
    let color: Color

    var body: some View {
        Rectangle()
            .fill(color)
            .frame(height: 1)
    }
}

/// Shared grouped card container ensuring background fills clip cleanly inside the border.
struct AppGroupedCardModifier: ViewModifier {
    let background: Color
    let border: Color
    let cornerRadius: CGFloat

    func body(content: Content) -> some View {
        content
            .background(background)
            .clipShape(RoundedRectangle(cornerRadius: cornerRadius, style: .continuous))
            .overlay {
                RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)
                    .stroke(border, lineWidth: 1)
            }
    }
}

/// Shared workspace card container modifier.
struct AppWorkspaceCardModifier: ViewModifier {
    let dark: Bool
    let padding: CGFloat

    func body(content: Content) -> some View {
        content
            .padding(padding)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(AppPalette.workspaceCardSurface(dark), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
            .overlay {
                RoundedRectangle(cornerRadius: 14, style: .continuous)
                    .stroke(AppPalette.workspaceOutlineVariant(dark), lineWidth: 1)
            }
    }
}

extension View {
    func appWorkspaceCard(dark: Bool, padding: CGFloat = 16) -> some View {
        modifier(AppWorkspaceCardModifier(dark: dark, padding: padding))
    }

    func appGroupedCard(background: Color, border: Color, cornerRadius: CGFloat = 14) -> some View {
        modifier(AppGroupedCardModifier(background: background, border: border, cornerRadius: cornerRadius))
    }
}

/// Shared empty-state card used across Home, Notifications, Messages, Users, and Tenants.
struct AppEmptyStateCard: View {
    var title: String = "Data tidak ditemukan"
    var subtitle: String? = nil
    let dark: Bool
    var boxed: Bool = true

    var body: some View {
        let content = VStack(alignment: .leading, spacing: 4) {
            Text(title)
                .font(.headline)
                .foregroundStyle(dark ? .white : AppPalette.onSurface(false))
            if let subtitle, !subtitle.isEmpty {
                Text(subtitle)
                    .font(.subheadline)
                    .foregroundStyle(dark ? AppBrandColor.ice : AppPalette.onSurfaceVariant(false))
            }
        }
        if boxed {
            content.appWorkspaceCard(dark: dark, padding: 18)
        } else {
            content
                .padding(18)
                .frame(maxWidth: .infinity, alignment: .leading)
        }
    }
}

/// Shared author profile and social-media fields reused across EditProfileView and UserFormView.
struct SocialProfileFieldsSection: View {
    let subtitle: String
    let dark: Bool
    let enabled: Bool
    @Binding var authorProfileUrl: String
    @Binding var authorBio: String
    @Binding var authorInstagramHandle: String
    @Binding var authorXHandle: String
    @Binding var authorFacebookHandle: String
    @Binding var authorYouTubeHandle: String
    @Binding var authorTikTokHandle: String

    var body: some View {
        SectionHeaderView(
            title: "Profil Penulis & Sosial Media",
            subtitle: subtitle,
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
            enabled: enabled
        )
        AppOutlinedField(label: "Bio", text: $authorBio, enabled: enabled)
        AppOutlinedField(
            label: "Instagram",
            text: $authorInstagramHandle,
            autocapitalization: .never,
            disableAutocorrection: true,
            enabled: enabled
        )
        AppOutlinedField(
            label: "X",
            text: $authorXHandle,
            autocapitalization: .never,
            disableAutocorrection: true,
            enabled: enabled
        )
        AppOutlinedField(
            label: "Facebook",
            text: $authorFacebookHandle,
            autocapitalization: .never,
            disableAutocorrection: true,
            enabled: enabled
        )
        AppOutlinedField(
            label: "YouTube",
            text: $authorYouTubeHandle,
            autocapitalization: .never,
            disableAutocorrection: true,
            enabled: enabled
        )
        AppOutlinedField(
            label: "TikTok",
            text: $authorTikTokHandle,
            autocapitalization: .never,
            disableAutocorrection: true,
            enabled: enabled
        )
    }
}

struct SuccessLottieOverlayModifier: ViewModifier {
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

extension View {
    func successLottieOverlay(isPresented: Binding<Bool>) -> some View {
        modifier(SuccessLottieOverlayModifier(isPresented: isPresented))
    }
}

extension String {
    func nilIfBlank() -> String? {
        let trimmed = trimmingCharacters(in: .whitespacesAndNewlines)
        return trimmed.isEmpty ? nil : trimmed
    }
}
