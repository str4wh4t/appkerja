import GoogleSignIn
import Shared
import SwiftUI

@main
struct BlackPearlApp: App {
    init() {
        SentrySetupKt.initializeSentry(
            dsn: AppConfiguration.sentryDsn,
            isDebug: AppConfiguration.isDebug
        )
    }

    @StateObject private var controller = AppController(
        apiBaseURL: AppConfiguration.apiBaseURL,
        isDebug: AppConfiguration.isDebug
    )

    private var preferredScheme: ColorScheme? {
        switch controller.themeMode {
        case .light: return .light
        case .dark: return .dark
        default: return nil
        }
    }

    var body: some Scene {
        WindowGroup {
            RootContentView(controller: controller)
                .preferredColorScheme(preferredScheme)
                .background(PresenterResolver(controller: controller))
                .onOpenURL { url in
                    _ = GIDSignIn.sharedInstance.handle(url)
                }
        }
    }
}

private struct RootContentView: View {
    @ObservedObject var controller: AppController
    @Environment(\.colorScheme) private var colorScheme
    @State private var splashHoldActive = true

    private var dark: Bool { colorScheme == .dark }

    var body: some View {
        Group {
            if !controller.isConfigured {
                AuthStatusView(
                    title: "Server belum dikonfigurasi",
                    message: "Hubungi administrator untuk mengatur alamat API BlackPearl.",
                    primaryLabel: nil,
                    primaryBusy: false,
                    primaryAction: nil,
                    secondaryLabel: "Keluar",
                    secondaryBusy: false,
                    secondaryAction: {},
                    error: nil
                )
            } else if splashHoldActive || controller.session is SessionStateStarting {
                SessionSplashView()
            } else if let retry = controller.session as? SessionStateRetry {
                ZStack {
                    SessionSplashView()
                    if controller.authUi.active == .restore {
                        WorkspaceOverlayView(dark: dark, lottieName: "rocket-loading")
                    } else {
                        WorkspaceOverlayView(
                            dark: dark,
                            lottieName: "error-connection",
                            errorMessage: retry.message,
                            onRetry: controller.restore
                        )
                    }
                }
        } else if controller.session is SessionStateSignedOut {
            if controller.authUi.showReset {
                ForgotPasswordView(controller: controller)
            } else {
                LoginView(controller: controller)
            }
        } else if let signedIn = controller.session as? SessionStateSignedIn {
            let profile = signedIn.profile
            if profile.needsOnboarding {
                OnboardingView(profile: profile, controller: controller)
            } else if profile.role?.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ?? true {
                AuthStatusView(
                    title: "Akses belum tersedia",
                    message: "Akun ini belum memiliki role aktif. Hubungi administrator tenant Anda.\n\n\(profile.email)",
                    primaryLabel: nil,
                    primaryBusy: false,
                    primaryAction: nil,
                    secondaryLabel: "Keluar",
                    secondaryBusy: controller.authUi.active == .logout,
                    secondaryAction: controller.logout,
                    error: controller.authUi.error
                )
            } else if let workspace = controller.workspace {
                WorkspaceRootView(profile: profile, controller: controller, workspace: workspace)
            }
        }
        }
        .task {
            try? await Task.sleep(for: .milliseconds(1500))
            withAnimation(.easeOut(duration: 0.25)) {
                splashHoldActive = false
            }
        }
    }
}

private struct PresenterResolver: UIViewControllerRepresentable {
    let controller: AppController

    func makeUIViewController(context: Context) -> UIViewController {
        let vc = UIViewController()
        vc.view.isHidden = true
        controller.setPresenter(vc)
        return vc
    }

    func updateUIViewController(_ uiViewController: UIViewController, context: Context) {
        controller.setPresenter(uiViewController)
    }
}

enum AppConfiguration {
    static var appName: String {
        let raw = Bundle.main.object(forInfoDictionaryKey: "CFBundleDisplayName") as? String
        let trimmed = raw?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        return trimmed.isEmpty ? "BlackPearl" : trimmed
    }

    static var apiBaseURL: String? {
        let bundle = Bundle.main
        guard
            let configuredScheme = bundle.object(forInfoDictionaryKey: "AppApiScheme") as? String,
            let configuredHost = bundle.object(forInfoDictionaryKey: "AppApiHost") as? String,
            let components = URLComponents(string: "\(configuredScheme)://\(configuredHost)"),
            let host = components.host,
            !host.isEmpty,
            components.user == nil,
            components.password == nil,
            components.query == nil,
            components.fragment == nil,
            let scheme = components.scheme?.lowercased()
        else { return nil }
        #if DEBUG
        guard scheme == "https" || scheme == "http" else { return nil }
        #else
        guard scheme == "https" else { return nil }
        #endif
        return components.url?.absoluteString
    }

    static var isDebug: Bool {
        #if DEBUG
        true
        #else
        false
        #endif
    }

    static var sentryDsn: String? {
        let raw = Bundle.main.object(forInfoDictionaryKey: "SentryDsn") as? String
        let trimmed = raw?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        return trimmed.isEmpty ? nil : trimmed
    }
}
