package id.blackpearl.mobile.feature.auth

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Outline
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import id.blackpearl.mobile.R
import id.blackpearl.mobile.core.designsystem.ErrorText
import id.blackpearl.mobile.core.designsystem.SubmitButton
import id.blackpearl.mobile.core.designsystem.WorkspaceBrand
import id.blackpearl.mobile.core.designsystem.WorkspaceGlyph
import id.blackpearl.mobile.core.designsystem.WorkspaceIcon
import id.blackpearl.mobile.core.designsystem.WorkspaceMark
import id.blackpearl.mobile.core.designsystem.workspaceBackdrop
import id.blackpearl.mobile.core.designsystem.workspaceRipples
import id.blackpearl.mobile.core.network.Profile

private object LoginBannerShape : Shape {
    override fun createOutline(size: Size, layoutDirection: LayoutDirection, density: Density): Outline {
        val right = size.width
        val bottom = size.height
        val radius = with(density) { 52.dp.toPx() }.coerceAtMost(minOf(right / 2f, bottom))
        val cornerTop = bottom - radius
        val shoulder = .54f * radius
        val handle = .65f * radius
        val diagonal = .82f * radius

        return Outline.Generic(Path().apply {
            // Keep curvature at zero where the corner meets each straight edge.
            moveTo(0f, 0f)
            lineTo(right, 0f)
            lineTo(right, cornerTop)
            cubicTo(right, cornerTop + shoulder, right, cornerTop + handle,
                right - radius + diagonal, cornerTop + diagonal)
            cubicTo(right - radius + handle, bottom, right - radius + shoulder, bottom,
                right - radius, bottom)
            lineTo(radius, bottom)
            cubicTo(radius - shoulder, bottom, radius - handle, bottom,
                radius - diagonal, cornerTop + diagonal)
            cubicTo(0f, cornerTop + handle, 0f, cornerTop + shoulder, 0f, cornerTop)
            close()
        })
    }
}

@Composable
private fun LoginFrame(content: @Composable ColumnScope.() -> Unit) {
    BoxWithConstraints(
        Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)
            .safeDrawingPadding().imePadding(),
        contentAlignment = Alignment.TopCenter,
    ) {
        val bannerHeight = (maxHeight * 0.39f).coerceIn(144.dp, 320.dp)
        Column(Modifier.widthIn(max = 510.dp).fillMaxWidth().verticalScroll(rememberScrollState())) {
            Box(
                Modifier.fillMaxWidth().height(bannerHeight)
                    .clip(LoginBannerShape)
                    .background(WorkspaceBrand.DeepViolet)
                    .workspaceRipples(),
                contentAlignment = Alignment.Center,
            ) {
                WorkspaceMark(
                    Modifier.size(if (bannerHeight < 180.dp) 72.dp else 96.dp)
                        .semantics { contentDescription = "BlackPearl" },
                )
            }
            Column(
                Modifier.fillMaxWidth().padding(start = 24.dp, end = 24.dp, top = 28.dp, bottom = 24.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Text(
                    "Sign In",
                    Modifier.align(Alignment.CenterHorizontally).padding(bottom = 6.dp).semantics { heading() },
                    style = MaterialTheme.typography.displaySmall,
                    color = MaterialTheme.colorScheme.onBackground,
                )
                content()
            }
        }
    }
}

@Composable
internal fun AuthFrame(title: String, description: String, content: @Composable ColumnScope.() -> Unit) {
    Box(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)
        .safeDrawingPadding().imePadding(), contentAlignment = Alignment.TopCenter) {
        Column(
            Modifier.widthIn(max = 510.dp).fillMaxWidth().verticalScroll(rememberScrollState()),
        ) {
            Column(
                Modifier.fillMaxWidth()
                    .clip(RoundedCornerShape(bottomStart = 32.dp, bottomEnd = 32.dp))
                    .workspaceBackdrop().padding(horizontal = 26.dp, vertical = 23.dp),
                verticalArrangement = Arrangement.spacedBy(17.dp),
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(11.dp)) {
                    WorkspaceMark(Modifier.size(38.dp))
                    Text("BlackPearl", style = MaterialTheme.typography.titleLarge, color = WorkspaceBrand.White)
                }
                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text(title, style = MaterialTheme.typography.displaySmall, color = WorkspaceBrand.White)
                    Text(description, color = WorkspaceBrand.Ice, style = MaterialTheme.typography.bodyMedium)
                }
            }
            Surface(
                modifier = Modifier.fillMaxWidth().padding(horizontal = 18.dp, vertical = 16.dp),
                shape = MaterialTheme.shapes.large,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
            ) {
                Column(Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(10.dp), content = content)
            }
        }
    }
}

@Composable
internal fun LoginScreen(state: AuthUiState, viewModel: AuthViewModel) {
    var identifier by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var visible by remember { mutableStateOf(false) }
    val enabled = state.active == null
    LoginFrame {
        OutlinedTextField(identifier, { identifier = it }, label = { Text("Username or Email") },
            enabled = enabled, modifier = Modifier.fillMaxWidth(), singleLine = true,
            shape = MaterialTheme.shapes.medium,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email))
        OutlinedTextField(password, { password = it }, label = { Text("Password") },
            enabled = enabled, modifier = Modifier.fillMaxWidth(), singleLine = true,
            shape = MaterialTheme.shapes.medium,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
            visualTransformation = if (visible) VisualTransformation.None else PasswordVisualTransformation(),
            trailingIcon = {
                IconButton(onClick = { visible = !visible }, enabled = enabled) {
                    WorkspaceGlyph(
                        if (visible) WorkspaceIcon.VisibilityOff else WorkspaceIcon.Visibility,
                        MaterialTheme.colorScheme.onSurfaceVariant.let { if (enabled) it else it.copy(alpha = 0.38f) },
                        label = if (visible) "Hide password" else "Show password",
                    )
                }
            })
        ErrorText(state.error)
        SubmitButton("Sign In", state.active == AuthAction.PASSWORD, enabled,
            { viewModel.passwordLogin(identifier, password) }, Modifier.fillMaxWidth(), gradient = true)
        TextButton(
            onClick = { viewModel.changeResetScreen(true) }, enabled = enabled,
            modifier = Modifier.align(Alignment.CenterHorizontally),
        ) { Text("Forgot Password?") }
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            HorizontalDivider(Modifier.weight(1f))
            Text("or", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            HorizontalDivider(Modifier.weight(1f))
        }
        OutlinedButton(
            onClick = viewModel::googleLogin, enabled = enabled,
            modifier = Modifier.fillMaxWidth().heightIn(min = 52.dp),
            shape = MaterialTheme.shapes.medium,
        ) {
            if (state.active == AuthAction.GOOGLE) {
                CircularProgressIndicator(Modifier.size(20.dp), strokeWidth = 2.dp)
            } else {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    Image(painterResource(R.drawable.google_mark), contentDescription = null, modifier = Modifier.size(18.dp))
                    Text("Continue with Google")
                }
            }
        }
    }
}

@Composable
internal fun ForgotPasswordScreen(state: AuthUiState, viewModel: AuthViewModel) {
    var email by remember { mutableStateOf("") }
    val enabled = state.active == null
    AuthFrame(
        "Forgot Password",
        "Enter the email address associated with your account and we will send you a reset link.",
    ) {
        if (state.resetRequested) {
            Surface(color = MaterialTheme.colorScheme.secondaryContainer, shape = MaterialTheme.shapes.medium) {
                Text("Jika alamat email terdaftar, tautan reset akan dikirim. Buka tautan tersebut untuk melanjutkan di web.",
                    Modifier.padding(14.dp), color = MaterialTheme.colorScheme.onSecondaryContainer)
            }
        } else {
            OutlinedTextField(email, { email = it }, label = { Text("Email Address") },
                enabled = enabled, modifier = Modifier.fillMaxWidth(), singleLine = true,
                shape = MaterialTheme.shapes.medium,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email))
            ErrorText(state.error)
            SubmitButton("Send Reset Link", state.active == AuthAction.RESET, enabled,
                { viewModel.reset(email) }, Modifier.fillMaxWidth())
        }
        FilledTonalButton(
            onClick = { viewModel.changeResetScreen(false) }, enabled = enabled,
            modifier = Modifier.fillMaxWidth().heightIn(min = 52.dp),
            shape = MaterialTheme.shapes.medium,
        ) { Text("Back To Login") }
    }
}

@Composable
internal fun OnboardingScreen(profile: Profile, state: AuthUiState, viewModel: AuthViewModel) {
    var first by remember(profile.id) { mutableStateOf(profile.firstName.orEmpty()) }
    var last by remember(profile.id) { mutableStateOf(profile.lastName.orEmpty()) }
    var username by remember(profile.id) { mutableStateOf(profile.username) }
    var phone by remember(profile.id) { mutableStateOf(profile.phone.orEmpty()) }
    val enabled = state.active == null
    AuthFrame("Lengkapi profil", "Selesaikan profil Google Anda untuk melanjutkan.") {
        ProfileField("Nama depan", first, enabled) { first = it }
        ProfileField("Nama belakang (opsional)", last, enabled) { last = it }
        ProfileField("Username", username, enabled) { username = it }
        ProfileField("Nomor telepon", phone, enabled, KeyboardType.Phone) { phone = it }
        ErrorText(state.error)
        SubmitButton("Simpan profil", state.active == AuthAction.PROFILE, enabled,
            { viewModel.completeProfile(first, last, username, phone) }, Modifier.fillMaxWidth())
        TextButton(onClick = viewModel::logout, enabled = enabled) { Text("Gunakan akun lain") }
    }
}

@Composable
private fun ProfileField(label: String, value: String, enabled: Boolean,
    keyboardType: KeyboardType = KeyboardType.Text, onChange: (String) -> Unit) {
    OutlinedTextField(value, onChange, label = { Text(label) }, singleLine = true,
        shape = MaterialTheme.shapes.medium,
        enabled = enabled, modifier = Modifier.fillMaxWidth(), keyboardOptions = KeyboardOptions(keyboardType = keyboardType))
}
