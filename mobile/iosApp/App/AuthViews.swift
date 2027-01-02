import Shared
import SwiftUI

enum AppBrandColor {
    static let navy = Color(red: 0x11 / 255.0, green: 0x21 / 255.0, blue: 0x3D / 255.0)
    static let lagoon = Color(red: 0x27 / 255.0, green: 0x66 / 255.0, blue: 0x9E / 255.0)
    static let indigo = Color(red: 0x32 / 255.0, green: 0x39 / 255.0, blue: 0x79 / 255.0)
    static let plum = Color(red: 0x35 / 255.0, green: 0x19 / 255.0, blue: 0x50 / 255.0)
    static let deepViolet = Color(red: 0x21 / 255.0, green: 0x16 / 255.0, blue: 0x2F / 255.0)
    static let lilac = Color(red: 0xE0 / 255.0, green: 0xC8 / 255.0, blue: 0xFF / 255.0)
    static let ice = Color(red: 0xDC / 255.0, green: 0xE7 / 255.0, blue: 0xFF / 255.0)
    static let mint = Color(red: 0xB0 / 255.0, green: 0xF0 / 255.0, blue: 0xDE / 255.0)
    static let actionStart = Color(red: 0x90 / 255.0, green: 0x3F / 255.0, blue: 0x96 / 255.0)
    static let actionEnd = Color(red: 0x51 / 255.0, green: 0x42 / 255.0, blue: 0xA2 / 255.0)
    static let unreadStart = Color(red: 0x7E / 255.0, green: 0x3D / 255.0, blue: 0x8D / 255.0)
    static let unreadEnd = Color(red: 0x49 / 255.0, green: 0x3B / 255.0, blue: 0x8E / 255.0)
    static let mailStart = Color(red: 0x24 / 255.0, green: 0x5E / 255.0, blue: 0x84 / 255.0)
    static let mailEnd = Color(red: 0x37 / 255.0, green: 0x3F / 255.0, blue: 0x7C / 255.0)
}

enum AppPalette {
    static func primary(_ dark: Bool) -> Color {
        dark
            ? Color(red: 0xA8 / 255.0, green: 0xCD / 255.0, blue: 0xFF / 255.0)
            : Color(red: 0x23 / 255.0, green: 0x56 / 255.0, blue: 0xA0 / 255.0)
    }

    static func primaryContainer(_ dark: Bool) -> Color {
        dark
            ? Color(red: 0x23 / 255.0, green: 0x4A / 255.0, blue: 0x79 / 255.0)
            : Color(red: 0xE1 / 255.0, green: 0xED / 255.0, blue: 0xFF / 255.0)
    }

    static func onPrimaryContainer(_ dark: Bool) -> Color {
        dark
            ? Color(red: 0xDC / 255.0, green: 0xEA / 255.0, blue: 0xFF / 255.0)
            : AppBrandColor.navy
    }

    static func secondaryContainer(_ dark: Bool) -> Color {
        dark
            ? Color(red: 0x2C / 255.0, green: 0x3D / 255.0, blue: 0x54 / 255.0)
            : Color(red: 0xE6 / 255.0, green: 0xEF / 255.0, blue: 0xF9 / 255.0)
    }

    static func background(_ dark: Bool) -> Color {
        dark
            ? Color(red: 0x11 / 255.0, green: 0x1A / 255.0, blue: 0x2E / 255.0)
            : Color(red: 0xF3 / 255.0, green: 0xF6 / 255.0, blue: 0xFB / 255.0)
    }

    static func surface(_ dark: Bool) -> Color {
        dark
            ? Color(red: 0x17 / 255.0, green: 0x22 / 255.0, blue: 0x38 / 255.0)
            : .white
    }

    static func onSurface(_ dark: Bool) -> Color {
        dark
            ? Color(red: 0xED / 255.0, green: 0xF3 / 255.0, blue: 0xFF / 255.0)
            : Color(red: 0x11 / 255.0, green: 0x1A / 255.0, blue: 0x2E / 255.0)
    }

    static func onSurfaceVariant(_ dark: Bool) -> Color {
        dark
            ? Color(red: 0xBF / 255.0, green: 0xCC / 255.0, blue: 0xE0 / 255.0)
            : Color(red: 0x4A / 255.0, green: 0x59 / 255.0, blue: 0x6D / 255.0)
    }

    static func outline(_ dark: Bool) -> Color {
        dark
            ? Color(red: 0x85 / 255.0, green: 0x95 / 255.0, blue: 0xAD / 255.0)
            : Color(red: 0x66 / 255.0, green: 0x77 / 255.0, blue: 0x90 / 255.0)
    }

    static func outlineVariant(_ dark: Bool) -> Color {
        dark
            ? Color(red: 0x3C / 255.0, green: 0x4B / 255.0, blue: 0x62 / 255.0)
            : Color(red: 0xB7 / 255.0, green: 0xC6 / 255.0, blue: 0xDA / 255.0)
    }

    static func workspaceCardSurface(_ dark: Bool) -> Color {
        dark
            ? Color(red: 0x36 / 255.0, green: 0x28 / 255.0, blue: 0x4E / 255.0).opacity(0.82)
            : Color.white.opacity(0.92)
    }

    static func workspaceOutlineVariant(_ dark: Bool) -> Color {
        dark
            ? Color(red: 0x6D / 255.0, green: 0x5E / 255.0, blue: 0x8B / 255.0)
            : outlineVariant(false)
    }

    static func workspacePrimary(_ dark: Bool) -> Color {
        dark ? AppBrandColor.lilac : primary(false)
    }

    static func workspacePrimaryContainer(_ dark: Bool) -> Color {
        dark
            ? Color(red: 0x53 / 255.0, green: 0x41 / 255.0, blue: 0x74 / 255.0)
            : primaryContainer(false)
    }

    static func workspaceOnPrimaryContainer(_ dark: Bool) -> Color {
        dark ? .white : onPrimaryContainer(false)
    }
}

struct AppLogoImage: View {
    let size: CGFloat

    var body: some View {
        Group {
            if let uiImage = UIImage(named: "blackpearl_square.png") ?? UIImage(named: "blackpearl_square") {
                Image(uiImage: uiImage)
                    .resizable()
                    .scaledToFit()
            } else {
                Image("blackpearl_square")
                    .resizable()
                    .scaledToFit()
            }
        }
        .frame(width: size, height: size)
    }
}

struct WorkspaceRipplesView: View {
    let color: Color
    var lineWidth: CGFloat = 1

    var body: some View {
        Canvas { context, size in
            let center = CGPoint(x: size.width * 0.97, y: size.height * 0.1)
            let spacing = min(size.width, size.height) * 0.15
            for ring in 1...4 {
                let radius = spacing * CGFloat(ring)
                let rect = CGRect(
                    x: center.x - radius,
                    y: center.y - radius,
                    width: radius * 2,
                    height: radius * 2
                )
                context.stroke(Path(ellipseIn: rect), with: .color(color), lineWidth: lineWidth)
            }
        }
        .allowsHitTesting(false)
    }
}

struct WorkspaceBackdropView: View {
    let dark: Bool

    var body: some View {
        ZStack {
            LinearGradient(
                colors: dark
                    ? [AppBrandColor.lagoon, AppBrandColor.indigo, AppBrandColor.plum, AppBrandColor.deepViolet]
                    : [
                        Color(red: 0xE2 / 255.0, green: 0xED / 255.0, blue: 0xFB / 255.0),
                        Color(red: 0xF3 / 255.0, green: 0xEB / 255.0, blue: 0xFA / 255.0)
                    ],
                startPoint: .top,
                endPoint: .bottom
            )
            WorkspaceRipplesView(
                color: dark ? AppBrandColor.ice.opacity(0.16) : AppBrandColor.indigo.opacity(0.12),
                lineWidth: dark ? 1 : 1.25
            )
        }
        .ignoresSafeArea()
    }
}

private struct OutlinedBorderShape: Shape {
    var cornerRadius: CGFloat = 14
    var cutoutStart: CGFloat = 12
    var cutoutWidth: CGFloat

    func path(in rect: CGRect) -> Path {
        let r = min(cornerRadius, min(rect.width, rect.height) / 2)
        let w = rect.width
        let h = rect.height
        var path = Path()

        if cutoutWidth > 0 {
            let start = max(r, cutoutStart)
            let end = min(w - r, start + cutoutWidth)
            path.move(to: CGPoint(x: end, y: 0))
            path.addLine(to: CGPoint(x: w - r, y: 0))
            path.addArc(center: CGPoint(x: w - r, y: r), radius: r, startAngle: .degrees(-90), endAngle: .degrees(0), clockwise: false)
            path.addLine(to: CGPoint(x: w, y: h - r))
            path.addArc(center: CGPoint(x: w - r, y: h - r), radius: r, startAngle: .degrees(0), endAngle: .degrees(90), clockwise: false)
            path.addLine(to: CGPoint(x: r, y: h))
            path.addArc(center: CGPoint(x: r, y: h - r), radius: r, startAngle: .degrees(90), endAngle: .degrees(180), clockwise: false)
            path.addLine(to: CGPoint(x: 0, y: r))
            path.addArc(center: CGPoint(x: r, y: r), radius: r, startAngle: .degrees(180), endAngle: .degrees(270), clockwise: false)
            path.addLine(to: CGPoint(x: start, y: 0))
        } else {
            path.addRoundedRect(in: rect, cornerSize: CGSize(width: r, height: r), style: .continuous)
        }
        return path
    }
}

struct AppOutlinedField: View {
    let label: String
    @Binding var text: String
    var isSecure: Bool = false
    var keyboard: UIKeyboardType = .default
    var autocapitalization: TextInputAutocapitalization = .sentences
    var disableAutocorrection: Bool = false
    var enabled: Bool = true

    @Environment(\.colorScheme) private var colorScheme
    @FocusState private var isFocused: Bool
    @State private var revealed = false
    @State private var labelWidth: CGFloat = 0

    private var dark: Bool { colorScheme == .dark }
    private var isFloating: Bool { isFocused || !text.isEmpty }

    var body: some View {
        ZStack(alignment: .leading) {
            HStack(spacing: 10) {
                Group {
                    if isSecure && !revealed {
                        SecureField("", text: $text)
                    } else {
                        TextField("", text: $text)
                    }
                }
                .keyboardType(keyboard)
                .textInputAutocapitalization(autocapitalization)
                .autocorrectionDisabled(disableAutocorrection || isSecure || keyboard == .emailAddress)
                .focused($isFocused)
                .disabled(!enabled)

                if isSecure {
                    Button {
                        revealed.toggle()
                    } label: {
                        Image(systemName: revealed ? "eye.slash" : "eye")
                            .foregroundStyle(AppPalette.onSurfaceVariant(dark).opacity(enabled ? 1 : 0.38))
                    }
                    .disabled(!enabled)
                    .accessibilityLabel(revealed ? "Hide password" : "Show password")
                }
            }
            .padding(.horizontal, 16)
            .frame(minHeight: 56)
            .background(AppPalette.surface(dark), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
            .contentShape(Rectangle())
            .onTapGesture {
                if enabled { isFocused = true }
            }
            .overlay {
                OutlinedBorderShape(
                    cornerRadius: 14,
                    cutoutStart: 12,
                    cutoutWidth: isFloating ? labelWidth + 8 : 0
                )
                .stroke(
                    isFocused ? AppPalette.primary(dark) : AppPalette.outline(dark),
                    style: StrokeStyle(lineWidth: 1, lineCap: .round, lineJoin: .round)
                )
            }

            Text(label)
                .font(.body)
                .foregroundStyle(isFocused ? AppPalette.primary(dark) : AppPalette.onSurfaceVariant(dark))
                .scaleEffect(isFloating ? 0.78 : 1.0, anchor: .leading)
                .offset(x: 16, y: isFloating ? -28 : 0)
                .allowsHitTesting(false)
                .animation(.easeOut(duration: 0.14), value: isFloating)
                .background {
                    Text(label)
                        .font(.body)
                        .fixedSize()
                        .hidden()
                        .background {
                            GeometryReader { geo in
                                Color.clear
                                    .onAppear { labelWidth = geo.size.width * 0.78 }
                                    .onChange(of: label) { _, _ in labelWidth = geo.size.width * 0.78 }
                            }
                        }
                }
        }
        .padding(.top, 8)
        .opacity(enabled ? 1 : 0.7)
    }
}

struct AppSubmitButton: View {
    let title: String
    let busy: Bool
    let enabled: Bool
    var gradient: Bool = false
    let action: () -> Void

    @Environment(\.colorScheme) private var colorScheme

    private var dark: Bool { colorScheme == .dark }

    var body: some View {
        Button(action: action) {
            Group {
                if busy {
                    ProgressView()
                        .tint(gradient ? .white : AppPalette.onSurfaceVariant(dark))
                } else {
                    Text(title)
                        .font(.body.weight(.semibold))
                }
            }
            .frame(maxWidth: .infinity, minHeight: 52)
            .foregroundStyle(
                (enabled && !busy)
                    ? (gradient ? Color.white : (dark ? AppBrandColor.navy : Color.white))
                    : AppPalette.onSurfaceVariant(dark)
            )
            .background {
                if gradient && enabled && !busy {
                    LinearGradient(
                        colors: [AppBrandColor.actionStart, AppBrandColor.actionEnd],
                        startPoint: .leading,
                        endPoint: .trailing
                    )
                } else if enabled && !busy {
                    AppPalette.primary(dark)
                } else {
                    AppPalette.outlineVariant(dark).opacity(0.45)
                }
            }
            .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
        }
        .disabled(!enabled || busy)
    }
}

struct AppOutlinedButton: View {
    let title: String
    var systemImage: String? = nil
    var textColor: Color? = nil
    var busy: Bool = false
    var enabled: Bool = true
    let action: () -> Void

    @Environment(\.colorScheme) private var colorScheme

    private var dark: Bool { colorScheme == .dark }

    var body: some View {
        Button(action: action) {
            Group {
                if busy {
                    ProgressView()
                } else if let systemImage {
                    Label(title, systemImage: systemImage)
                        .font(.body.weight(.medium))
                } else {
                    Text(title)
                        .font(.body.weight(.medium))
                }
            }
            .frame(maxWidth: .infinity, minHeight: 52)
            .foregroundStyle(textColor ?? AppPalette.primary(dark))
            .background(AppPalette.surface(dark), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
            .overlay {
                RoundedRectangle(cornerRadius: 14, style: .continuous)
                    .stroke(AppPalette.outline(dark), lineWidth: 1)
            }
        }
        .disabled(!enabled || busy)
        .opacity(enabled ? 1 : 0.6)
    }
}

struct AppTonalButton: View {
    let title: String
    var enabled: Bool = true
    let action: () -> Void

    @Environment(\.colorScheme) private var colorScheme

    private var dark: Bool { colorScheme == .dark }

    var body: some View {
        Button(action: action) {
            Text(title)
                .font(.body.weight(.medium))
                .frame(maxWidth: .infinity, minHeight: 52)
                .foregroundStyle(AppPalette.onSurface(dark))
                .background(AppPalette.secondaryContainer(dark), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
        }
        .disabled(!enabled)
        .opacity(enabled ? 1 : 0.6)
    }
}

struct SessionSplashView: View {
    @Environment(\.colorScheme) private var colorScheme
    private var dark: Bool { colorScheme == .dark }

    var body: some View {
        ZStack {
            AppPalette.background(dark).ignoresSafeArea()
            RocketLoadingView(size: 180, dark: dark)
        }
    }
}

struct AuthBannerFrame<Content: View>: View {
    let title: String
    let description: String
    @ViewBuilder let content: () -> Content

    @Environment(\.colorScheme) private var colorScheme
    private var dark: Bool { colorScheme == .dark }

    var body: some View {
        ScrollView {
            VStack(spacing: 0) {
                VStack(alignment: .leading, spacing: 17) {
                    HStack(spacing: 11) {
                        AppLogoImage(size: 38)
                        Text(AppConfiguration.appName)
                            .font(.title3.weight(.semibold))
                            .foregroundStyle(.white)
                    }
                    VStack(alignment: .leading, spacing: 4) {
                        Text(title)
                            .font(.largeTitle.bold())
                            .foregroundStyle(.white)
                        Text(description)
                            .font(.subheadline)
                            .foregroundStyle(AppBrandColor.ice)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, 26)
                .padding(.top, 64)
                .padding(.bottom, 24)
                .background {
                    ZStack {
                        LinearGradient(
                            colors: [AppBrandColor.lagoon, AppBrandColor.indigo, AppBrandColor.plum, AppBrandColor.deepViolet],
                            startPoint: .top,
                            endPoint: .bottom
                        )
                        WorkspaceRipplesView(color: AppBrandColor.ice.opacity(0.16))
                    }
                    .clipShape(UnevenRoundedRectangle(bottomLeadingRadius: 32, bottomTrailingRadius: 32, style: .continuous))
                    .overlay {
                        UnevenRoundedRectangle(bottomLeadingRadius: 32, bottomTrailingRadius: 32, style: .continuous)
                            .stroke(
                                dark ? AppBrandColor.ice.opacity(0.6) : AppPalette.outline(false).opacity(0.65),
                                lineWidth: dark ? 2 : 1.5
                            )
                            .padding(.top, -3)
                    }
                }

                VStack(alignment: .leading, spacing: 12) {
                    content()
                }
                .padding(18)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(AppPalette.surface(dark), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                .overlay {
                    RoundedRectangle(cornerRadius: 14, style: .continuous)
                        .stroke(AppPalette.outlineVariant(dark), lineWidth: 1)
                }
                .padding(.horizontal, 18)
                .padding(.vertical, 16)
            }
            .frame(maxWidth: 510)
            .frame(maxWidth: .infinity)
        }
        .background(AppPalette.background(dark).ignoresSafeArea())
        .ignoresSafeArea(edges: .top)
    }
}

private struct LoginBannerShape: Shape {
    func path(in rect: CGRect) -> Path {
        let right = rect.width
        let bottom = rect.height
        let radius = min(52, min(right / 2, bottom))
        let cornerTop = bottom - radius
        let shoulder = 0.54 * radius
        let handle = 0.65 * radius
        let diagonal = 0.82 * radius

        var path = Path()
        path.move(to: .zero)
        path.addLine(to: CGPoint(x: right, y: 0))
        path.addLine(to: CGPoint(x: right, y: cornerTop))
        path.addCurve(
            to: CGPoint(x: right - radius + diagonal, y: cornerTop + diagonal),
            control1: CGPoint(x: right, y: cornerTop + shoulder),
            control2: CGPoint(x: right, y: cornerTop + handle)
        )
        path.addCurve(
            to: CGPoint(x: right - radius, y: bottom),
            control1: CGPoint(x: right - radius + handle, y: bottom),
            control2: CGPoint(x: right - radius + shoulder, y: bottom)
        )
        path.addLine(to: CGPoint(x: radius, y: bottom))
        path.addCurve(
            to: CGPoint(x: radius - diagonal, y: cornerTop + diagonal),
            control1: CGPoint(x: radius - shoulder, y: bottom),
            control2: CGPoint(x: radius - handle, y: bottom)
        )
        path.addCurve(
            to: CGPoint(x: 0, y: cornerTop),
            control1: CGPoint(x: 0, y: cornerTop + handle),
            control2: CGPoint(x: 0, y: cornerTop + shoulder)
        )
        path.closeSubpath()
        return path
    }
}

private struct LoginBannerBottomEdge: Shape {
    func path(in rect: CGRect) -> Path {
        let right = rect.width
        let bottom = rect.height
        let radius = min(52, min(right / 2, bottom))
        let cornerTop = bottom - radius
        let shoulder = 0.54 * radius
        let handle = 0.65 * radius
        let diagonal = 0.82 * radius

        var path = Path()
        path.move(to: CGPoint(x: right, y: cornerTop))
        path.addCurve(
            to: CGPoint(x: right - radius + diagonal, y: cornerTop + diagonal),
            control1: CGPoint(x: right, y: cornerTop + shoulder),
            control2: CGPoint(x: right, y: cornerTop + handle)
        )
        path.addCurve(
            to: CGPoint(x: right - radius, y: bottom),
            control1: CGPoint(x: right - radius + handle, y: bottom),
            control2: CGPoint(x: right - radius + shoulder, y: bottom)
        )
        path.addLine(to: CGPoint(x: radius, y: bottom))
        path.addCurve(
            to: CGPoint(x: radius - diagonal, y: cornerTop + diagonal),
            control1: CGPoint(x: radius - shoulder, y: bottom),
            control2: CGPoint(x: radius - handle, y: bottom)
        )
        path.addCurve(
            to: CGPoint(x: 0, y: cornerTop),
            control1: CGPoint(x: 0, y: cornerTop + handle),
            control2: CGPoint(x: 0, y: cornerTop + shoulder)
        )
        return path
    }
}

private struct GoogleMarkView: View {
    var size: CGFloat = 18

    var body: some View {
        Canvas { context, canvasSize in
            let scale = min(canvasSize.width, canvasSize.height) / 48.0
            let t = CGAffineTransform(scaleX: scale, y: scale)

            // Red top arc
            var red = Path()
            red.move(to: CGPoint(x: 24, y: 9.5))
            red.addCurve(to: CGPoint(x: 33.21, y: 13.1), control1: CGPoint(x: 27.54, y: 9.5), control2: CGPoint(x: 30.71, y: 10.72))
            red.addLine(to: CGPoint(x: 40.06, y: 6.25))
            red.addCurve(to: CGPoint(x: 24, y: 0), control1: CGPoint(x: 35.9, y: 2.38), control2: CGPoint(x: 30.47, y: 0))
            red.addCurve(to: CGPoint(x: 2.56, y: 13.22), control1: CGPoint(x: 14.62, y: 0), control2: CGPoint(x: 6.51, y: 5.38))
            red.addLine(to: CGPoint(x: 10.54, y: 19.41))
            red.addCurve(to: CGPoint(x: 24, y: 9.5), control1: CGPoint(x: 12.43, y: 13.72), control2: CGPoint(x: 17.73, y: 9.5))
            red.closeSubpath()
            context.fill(red.applying(t), with: .color(Color(red: 0xEA / 255.0, green: 0x43 / 255.0, blue: 0x35 / 255.0)))

            // Blue right bar
            var blue = Path()
            blue.move(to: CGPoint(x: 46.98, y: 24.55))
            blue.addCurve(to: CGPoint(x: 46.6, y: 20), control1: CGPoint(x: 46.98, y: 22.98), control2: CGPoint(x: 46.83, y: 21.46))
            blue.addLine(to: CGPoint(x: 24, y: 20))
            blue.addLine(to: CGPoint(x: 24, y: 29.02))
            blue.addLine(to: CGPoint(x: 36.94, y: 29.02))
            blue.addCurve(to: CGPoint(x: 32.2, y: 36.2), control1: CGPoint(x: 36.36, y: 31.98), control2: CGPoint(x: 34.72, y: 34.5))
            blue.addLine(to: CGPoint(x: 39.93, y: 42.2))
            blue.addCurve(to: CGPoint(x: 46.98, y: 24.55), control1: CGPoint(x: 44.44, y: 38.03), control2: CGPoint(x: 46.98, y: 31.87))
            blue.closeSubpath()
            context.fill(blue.applying(t), with: .color(Color(red: 0x42 / 255.0, green: 0x85 / 255.0, blue: 0xF4 / 255.0)))

            // Yellow left arc
            var yellow = Path()
            yellow.move(to: CGPoint(x: 10.53, y: 28.59))
            yellow.addCurve(to: CGPoint(x: 9.77, y: 24), control1: CGPoint(x: 10.05, y: 27.14), control2: CGPoint(x: 9.77, y: 25.6))
            yellow.addCurve(to: CGPoint(x: 10.53, y: 19.41), control1: CGPoint(x: 9.77, y: 22.4), control2: CGPoint(x: 10.04, y: 20.86))
            yellow.addLine(to: CGPoint(x: 2.55, y: 13.22))
            yellow.addCurve(to: CGPoint(x: 0, y: 24), control1: CGPoint(x: 0.92, y: 16.46), control2: CGPoint(x: 0, y: 20.11))
            yellow.addCurve(to: CGPoint(x: 2.56, y: 34.78), control1: CGPoint(x: 0, y: 27.89), control2: CGPoint(x: 0.92, y: 31.54))
            yellow.addLine(to: CGPoint(x: 10.53, y: 28.59))
            yellow.closeSubpath()
            context.fill(yellow.applying(t), with: .color(Color(red: 0xFB / 255.0, green: 0xBC / 255.0, blue: 0x05 / 255.0)))

            // Green bottom arc
            var green = Path()
            green.move(to: CGPoint(x: 24, y: 48))
            green.addCurve(to: CGPoint(x: 39.91, y: 42.21), control1: CGPoint(x: 30.48, y: 48), control2: CGPoint(x: 35.93, y: 45.87))
            green.addLine(to: CGPoint(x: 32.18, y: 36.21))
            green.addCurve(to: CGPoint(x: 24, y: 38.5), control1: CGPoint(x: 30.03, y: 37.66), control2: CGPoint(x: 27.26, y: 38.5))
            green.addCurve(to: CGPoint(x: 10.53, y: 28.59), control1: CGPoint(x: 17.73, y: 38.5), control2: CGPoint(x: 12.43, y: 34.28))
            green.addLine(to: CGPoint(x: 2.55, y: 34.78))
            green.addCurve(to: CGPoint(x: 24, y: 48), control1: CGPoint(x: 6.51, y: 42.62), control2: CGPoint(x: 14.62, y: 48))
            green.closeSubpath()
            context.fill(green.applying(t), with: .color(Color(red: 0x34 / 255.0, green: 0xA8 / 255.0, blue: 0x53 / 255.0)))
        }
        .frame(width: size, height: size)
    }
}

struct LoginView: View {
    @ObservedObject var controller: AppController
    @Environment(\.colorScheme) private var colorScheme
    @State private var identifier = ""
    @State private var password = ""

    private var busy: Bool { controller.authUi.active != nil }
    private var dark: Bool { colorScheme == .dark }

    var body: some View {
        AuthHeroShell(title: "Sign In", controller: controller, dark: dark) {
            AppOutlinedField(
                label: "Username or Email",
                text: $identifier,
                keyboard: .emailAddress,
                autocapitalization: .never,
                disableAutocorrection: true,
                enabled: !busy
            )

            AppOutlinedField(
                label: "Password",
                text: $password,
                isSecure: true,
                autocapitalization: .never,
                disableAutocorrection: true,
                enabled: !busy
            )

            if let error = controller.authUi.error, !error.isEmpty {
                Text(error)
                    .font(.footnote)
                    .foregroundStyle(.red)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }

            AppSubmitButton(
                title: "Sign In",
                busy: controller.authUi.active == .password,
                enabled: !busy,
                gradient: true
            ) {
                controller.login(identifier: identifier, password: password)
            }

            Button("Forgot Password?") {
                controller.showReset(true)
            }
            .font(.subheadline.weight(.medium))
            .foregroundStyle(AppPalette.primary(dark))
            .disabled(busy)
            .padding(.vertical, 4)

            HStack(spacing: 12) {
                Rectangle()
                    .fill(AppPalette.outlineVariant(dark))
                    .frame(height: 1)
                Text("or")
                    .font(.caption)
                    .foregroundStyle(AppPalette.onSurfaceVariant(dark))
                Rectangle()
                    .fill(AppPalette.outlineVariant(dark))
                    .frame(height: 1)
            }
            .padding(.vertical, 2)

            Button {
                controller.googleLogin()
            } label: {
                Group {
                    if controller.authUi.active == .google {
                        ProgressView()
                    } else {
                        HStack(spacing: 12) {
                            GoogleMarkView(size: 18)
                            Text("Continue with Google")
                                .font(.body.weight(.medium))
                        }
                    }
                }
                .frame(maxWidth: .infinity, minHeight: 52)
                .foregroundStyle(AppPalette.primary(dark))
                .background(AppPalette.surface(dark), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                .overlay {
                    RoundedRectangle(cornerRadius: 14, style: .continuous)
                        .stroke(AppPalette.outline(dark), lineWidth: 1)
                }
            }
            .disabled(busy)
            .opacity(busy ? 0.6 : 1)
        }
    }
}

struct ForgotPasswordView: View {
    @ObservedObject var controller: AppController
    @Environment(\.colorScheme) private var colorScheme
    @State private var email = ""

    private var busy: Bool { controller.authUi.active != nil }
    private var dark: Bool { colorScheme == .dark }

    var body: some View {
        AuthHeroShell(
            title: "Forgot Password",
            subtitle: "Enter the email address associated with your account and we will send you a reset link.",
            controller: controller,
            dark: dark
        ) {
            if controller.authUi.resetRequested {
                Text("Jika alamat email terdaftar, tautan reset akan dikirim. Buka tautan tersebut untuk melanjutkan di web.")
                    .font(.subheadline)
                    .foregroundStyle(AppPalette.onSurface(dark))
                    .padding(14)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(AppPalette.secondaryContainer(dark), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
            } else {
                AppOutlinedField(
                    label: "Email Address",
                    text: $email,
                    keyboard: .emailAddress,
                    autocapitalization: .never,
                    disableAutocorrection: true,
                    enabled: !busy
                )
                if let error = controller.authUi.error, !error.isEmpty {
                    Text(error)
                        .font(.footnote)
                        .foregroundStyle(.red)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
                AppSubmitButton(
                    title: "Send Reset Link",
                    busy: controller.authUi.active == .reset,
                    enabled: !busy,
                    gradient: true
                ) {
                    controller.requestReset(email: email)
                }
            }

            Button("Back To Login") {
                controller.showReset(false)
            }
            .font(.subheadline.weight(.medium))
            .foregroundStyle(AppPalette.primary(dark))
            .disabled(busy)
            .padding(.vertical, 6)
        }
    }
}

private struct FormSheetTopEdge: Shape {
    var radius: CGFloat = 32

    func path(in rect: CGRect) -> Path {
        let r = min(radius, min(rect.width / 2, rect.height))
        var path = Path()
        path.move(to: CGPoint(x: 0, y: r))
        path.addQuadCurve(to: CGPoint(x: r, y: 0), control: CGPoint(x: 0, y: 0))
        path.addLine(to: CGPoint(x: rect.width - r, y: 0))
        path.addQuadCurve(to: CGPoint(x: rect.width, y: r), control: CGPoint(x: rect.width, y: 0))
        return path
    }
}

private struct AuthHeroShell<Content: View>: View {
    let title: String
    var subtitle: String? = nil
    @ObservedObject var controller: AppController
    let dark: Bool
    @ViewBuilder let content: () -> Content

    var body: some View {
        GeometryReader { geo in
            let bannerHeight = min(max(geo.size.height * 0.36, 144), 300)
            let formMinHeight = max(geo.size.height - bannerHeight, 0)
            ScrollView {
                VStack(spacing: 0) {
                    ZStack {
                        AppBrandColor.deepViolet
                        AppLogoImage(size: bannerHeight < 180 ? 72 : 96)
                    }
                    .frame(maxWidth: .infinity)
                    .frame(height: bannerHeight)

                    VStack(spacing: 10) {
                        Text(title)
                            .font(.system(size: 36, weight: .bold))
                            .foregroundStyle(AppPalette.onSurface(dark))
                            .padding(.bottom, subtitle == nil ? 6 : 0)

                        if let subtitle, !subtitle.isEmpty {
                            Text(subtitle)
                                .font(.subheadline)
                                .foregroundStyle(AppPalette.onSurfaceVariant(dark))
                                .multilineTextAlignment(.center)
                                .padding(.bottom, 6)
                        }

                        content()
                    }
                    .padding(.horizontal, 24)
                    .padding(.top, 28)
                    .padding(.bottom, 28)
                    .frame(maxWidth: 510)
                    .frame(maxWidth: .infinity, minHeight: formMinHeight, alignment: .top)
                    .background(
                        AppPalette.background(dark),
                        in: UnevenRoundedRectangle(topLeadingRadius: 32, topTrailingRadius: 32, style: .continuous)
                    )
                    .overlay(alignment: .top) {
                        FormSheetTopEdge(radius: 32)
                            .stroke(
                                dark ? AppBrandColor.ice.opacity(0.6) : AppPalette.outline(false).opacity(0.65),
                                lineWidth: dark ? 2 : 1.5
                            )
                    }
                }
                .frame(maxWidth: .infinity)
            }
            .background {
                VStack(spacing: 0) {
                    AppBrandColor.deepViolet
                        .frame(height: geo.size.height * 0.72)
                    AppPalette.background(dark)
                }
                .ignoresSafeArea()
            }
            .overlay(alignment: .topTrailing) {
                Button {
                    controller.setTheme(dark ? .light : .dark)
                } label: {
                    Image(systemName: dark ? "sun.max.fill" : "moon.fill")
                        .font(.body.weight(.semibold))
                        .foregroundStyle(.white)
                        .frame(width: 38, height: 38)
                        .background(Color.white.opacity(0.14), in: Circle())
                }
                .buttonStyle(.plain)
                .padding(.top, max(geo.safeAreaInsets.top, 48) + 6)
                .padding(.trailing, 18)
                .accessibilityLabel(dark ? "Ganti ke tema terang" : "Ganti ke tema gelap")
            }
            .ignoresSafeArea(edges: .top)
        }
    }
}

struct OnboardingView: View {
    let profile: Profile
    @ObservedObject var controller: AppController

    @State private var firstName = ""
    @State private var lastName = ""
    @State private var username = ""
    @State private var phone = ""

    private var busy: Bool { controller.authUi.active != nil }

    var body: some View {
        AuthBannerFrame(
            title: "Lengkapi profil",
            description: "Selesaikan profil Google Anda untuk melanjutkan."
        ) {
            AppOutlinedField(label: "Nama depan", text: $firstName, enabled: !busy)
            AppOutlinedField(label: "Nama belakang (opsional)", text: $lastName, enabled: !busy)
            AppOutlinedField(label: "Username", text: $username, autocapitalization: .never, disableAutocorrection: true, enabled: !busy)
            AppOutlinedField(label: "Nomor telepon", text: $phone, keyboard: .phonePad, enabled: !busy)

            if let error = controller.authUi.error, !error.isEmpty {
                Text(error).font(.footnote).foregroundStyle(.red)
            }

            AppSubmitButton(
                title: "Simpan profil",
                busy: controller.authUi.active == .profile,
                enabled: !busy
            ) {
                controller.completeProfile(first: firstName, last: lastName, username: username, phone: phone)
            }

            Button("Gunakan akun lain") {
                controller.logout()
            }
            .font(.subheadline.weight(.medium))
            .disabled(busy)
        }
        .onAppear {
            firstName = profile.firstName ?? ""
            lastName = profile.lastName ?? ""
            username = profile.username
            phone = profile.phone ?? ""
        }
    }
}

struct AuthStatusView: View {
    let title: String
    let message: String
    let primaryLabel: String?
    let primaryBusy: Bool
    let primaryAction: (() -> Void)?
    let secondaryLabel: String
    let secondaryBusy: Bool
    let secondaryAction: () -> Void
    let error: String?

    var body: some View {
        AuthBannerFrame(title: title, description: message) {
            if let error, !error.isEmpty {
                Text(error).font(.footnote).foregroundStyle(.red)
            }
            if let primaryLabel, let primaryAction {
                AppSubmitButton(
                    title: primaryLabel,
                    busy: primaryBusy,
                    enabled: !primaryBusy && !secondaryBusy,
                    action: primaryAction
                )
            }
            AppSubmitButton(
                title: secondaryLabel,
                busy: secondaryBusy,
                enabled: !primaryBusy && !secondaryBusy,
                action: secondaryAction
            )
        }
    }
}
