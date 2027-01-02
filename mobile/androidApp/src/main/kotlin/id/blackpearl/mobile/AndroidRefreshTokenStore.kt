package id.blackpearl.mobile

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.system.Os
import java.io.File
import java.io.FileNotFoundException
import java.io.FileOutputStream
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

internal class AndroidRefreshTokenStore(context: Context) {
    private val file = File(context.noBackupFilesDir, "session-refresh-token")
    private val temporary = File(context.noBackupFilesDir, "session-refresh-token.tmp")

    fun read(): String? = synchronized(lock) {
        val encrypted = try {
            file.readBytes()
        } catch (error: FileNotFoundException) {
            if (file.exists()) throw error
            return@synchronized null
        }

        require(encrypted.size > IV_BYTES + TAG_BITS / Byte.SIZE_BITS) {
            "The saved session is invalid."
        }
        val key = keyStore().getKey(KEY_ALIAS, null) as? SecretKey
            ?: error("The saved session key is unavailable.")
        val cipher = Cipher.getInstance(TRANSFORMATION)
        cipher.init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(TAG_BITS, encrypted, 0, IV_BYTES))
        cipher.doFinal(encrypted, IV_BYTES, encrypted.size - IV_BYTES).decodeToString()
    }

    fun write(token: String?) = synchronized(lock) {
        if (token == null) {
            val cleared = file.delete() || !file.exists()
            val temporaryCleared = temporary.delete() || !temporary.exists()
            check(cleared && temporaryCleared) { "The saved session could not be cleared." }
            keyStore().deleteEntry(KEY_ALIAS)
            return@synchronized
        }

        val cipher = Cipher.getInstance(TRANSFORMATION)
        cipher.init(Cipher.ENCRYPT_MODE, encryptionKey())
        check(cipher.iv.size == IV_BYTES) { "Unexpected session encryption IV size." }
        val encrypted = cipher.iv + cipher.doFinal(token.encodeToByteArray())

        try {
            FileOutputStream(temporary).use { output ->
                output.write(encrypted)
                output.fd.sync()
            }
            Os.rename(temporary.path, file.path)
        } finally {
            temporary.delete()
        }
    }

    private fun encryptionKey(): SecretKey {
        val existing = keyStore().getKey(KEY_ALIAS, null) as? SecretKey
        if (existing != null) return existing

        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE).run {
            init(
                KeyGenParameterSpec.Builder(
                    KEY_ALIAS,
                    KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT,
                )
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                    .setKeySize(256)
                    .build(),
            )
            generateKey()
        }
    }

    private fun keyStore(): KeyStore = KeyStore.getInstance(KEYSTORE).apply { load(null) }

    private companion object {
        val lock = Any()
        const val KEYSTORE = "AndroidKeyStore"
        const val KEY_ALIAS = "blackpearl.session.refresh.v1"
        const val TRANSFORMATION = "AES/GCM/NoPadding"
        const val IV_BYTES = 12
        const val TAG_BITS = 128
    }
}
