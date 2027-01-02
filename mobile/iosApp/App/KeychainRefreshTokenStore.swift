import Foundation
import Security
import Shared

final class KeychainRefreshTokenStore: NSObject, IosRefreshTokenStore {
    private let itemQuery: [String: Any] = [
        kSecClass as String: kSecClassGenericPassword,
        kSecAttrService as String: "\(Bundle.main.bundleIdentifier ?? "id.blackpearl.mobile").session",
        kSecAttrAccount as String: "refresh-token",
        kSecAttrSynchronizable as String: false,
    ]

    func read() -> IosRefreshTokenRead {
        var query = itemQuery
        query[kSecReturnData as String] = true
        query[kSecMatchLimit as String] = kSecMatchLimitOne
        var result: CFTypeRef?
        let status = SecItemCopyMatching(query as CFDictionary, &result)
        if status == errSecItemNotFound {
            return IosRefreshTokenRead(token: nil, succeeded: true)
        }
        guard
            status == errSecSuccess,
            let data = result as? Data,
            let token = String(data: data, encoding: .utf8),
            !token.isEmpty
        else { return IosRefreshTokenRead(token: nil, succeeded: false) }
        return IosRefreshTokenRead(token: token, succeeded: true)
    }

    func write(token: String?) -> Bool {
        guard let token else {
            let status = SecItemDelete(itemQuery as CFDictionary)
            return status == errSecSuccess || status == errSecItemNotFound
        }

        let update: [String: Any] = [kSecValueData as String: Data(token.utf8)]
        let key = itemQuery as CFDictionary
        let status = SecItemUpdate(key, update as CFDictionary)
        if status == errSecSuccess { return true }
        guard status == errSecItemNotFound else { return false }

        var item = itemQuery.merging(update) { _, value in value }
        item[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
        let insertStatus = SecItemAdd(item as CFDictionary, nil)
        if insertStatus == errSecDuplicateItem {
            return SecItemUpdate(key, update as CFDictionary) == errSecSuccess
        }
        return insertStatus == errSecSuccess
    }
}
