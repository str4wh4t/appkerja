package id.blackpearl.mobile

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialException
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.android.libraries.identity.googleid.GoogleIdTokenParsingException
import id.blackpearl.mobile.core.logging.initializeSentry

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        initializeSentry(dsn = BuildConfig.SENTRY_DSN, isDebug = BuildConfig.DEBUG)
        installSplashScreen()
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        val platform = AndroidPlatformServices(this)
        setContent {
            App(
                apiBaseUrl = BuildConfig.API_BASE_URL,
                platform = platform,
                isDebug = BuildConfig.DEBUG,
            )
        }
    }
}

private class AndroidPlatformServices(private val activity: ComponentActivity) : PlatformServices {
    private val credentials = CredentialManager.create(activity)
    private val refreshTokens = AndroidRefreshTokenStore(activity.applicationContext)

    override suspend fun googleIdToken(): String? {
        val clientId = BuildConfig.GOOGLE_SERVER_CLIENT_ID.trim()
        check(clientId.isNotEmpty()) { "Google Sign-In is not configured." }

        val request = GetCredentialRequest.Builder()
            .addCredentialOption(GetSignInWithGoogleOption.Builder(clientId).build())
            .build()

        val credential = try {
            credentials.getCredential(context = activity, request = request).credential
        } catch (_: GetCredentialCancellationException) {
            return null
        } catch (_: GetCredentialException) {
            throw IllegalStateException("Google Sign-In could not be completed.")
        }

        check(
            credential is CustomCredential &&
                credential.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL,
        ) { "Google Sign-In returned an unexpected credential." }
        return try {
            GoogleIdTokenCredential.createFrom(credential.data).idToken
        } catch (_: GoogleIdTokenParsingException) {
            throw IllegalStateException("Google Sign-In returned an invalid credential.")
        }
    }

    override fun readRefreshToken(): String? = refreshTokens.read()

    override fun writeRefreshToken(token: String?) = refreshTokens.write(token)
}
