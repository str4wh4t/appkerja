import GoogleSignIn
import Shared
import UIKit

final class NativeGoogleSignIn: NSObject, IosGoogleSignIn {
    weak var presenter: UIViewController?

    func signIn(callback: any IosGoogleSignInCallback) {
        DispatchQueue.main.async { [weak self] in
            guard Self.isConfigured else {
                callback.complete(token: nil, error: "Google Sign-In is not configured.")
                return
            }
            guard let presenter = self?.presenter, presenter.viewIfLoaded?.window != nil else {
                callback.complete(token: nil, error: "Google Sign-In is not available right now.")
                return
            }

            GIDSignIn.sharedInstance.signIn(withPresenting: presenter) { result, error in
                if let error {
                    if (error as? GIDSignInError)?.code == .canceled {
                        callback.complete(token: nil, error: nil)
                    } else {
                        callback.complete(token: nil, error: "Google Sign-In could not be completed.")
                    }
                    return
                }
                guard let token = result?.user.idToken?.tokenString, !token.isEmpty else {
                    callback.complete(token: nil, error: "Google Sign-In did not return an ID token.")
                    return
                }
                callback.complete(token: token, error: nil)
            }
        }
    }

    private static var isConfigured: Bool {
        let bundle = Bundle.main
        let suffix = ".apps.googleusercontent.com"
        guard
            let clientID = bundle.object(forInfoDictionaryKey: "GIDClientID") as? String,
            let serverClientID = bundle.object(forInfoDictionaryKey: "GIDServerClientID") as? String,
            clientID.hasSuffix(suffix),
            serverClientID.hasSuffix(suffix),
            let urlTypes = bundle.object(forInfoDictionaryKey: "CFBundleURLTypes") as? [[String: Any]]
        else { return false }

        let callbackScheme = clientID.split(separator: ".").reversed().joined(separator: ".")
        return urlTypes.contains {
            ($0["CFBundleURLSchemes"] as? [String])?.contains(callbackScheme) == true
        }
    }
}
