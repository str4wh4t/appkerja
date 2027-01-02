package id.blackpearl.mobile.core.designsystem

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Text
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import id.blackpearl.mobile.feature.settings.ThemeMode

private val Light = lightColorScheme(
    primary = Color(0xFF2356A0), onPrimary = Color.White,
    primaryContainer = Color(0xFFE1EDFF), onPrimaryContainer = WorkspaceBrand.Navy,
    secondary = Color(0xFF465D7B), secondaryContainer = Color(0xFFE6EFF9),
    background = Color(0xFFF3F6FB), surface = Color.White,
    onBackground = Color(0xFF111A2E), onSurface = Color(0xFF111A2E),
    onSurfaceVariant = Color(0xFF4A596D), outline = Color(0xFF667790),
    outlineVariant = Color(0xFFB7C6DA), surfaceVariant = Color(0xFFE6EDF7),
)

private val Dark = darkColorScheme(
    primary = Color(0xFFA8CDFF), onPrimary = Color(0xFF102C54),
    primaryContainer = Color(0xFF234A79), onPrimaryContainer = Color(0xFFDCEAFF),
    secondary = Color(0xFFB7C9E3), secondaryContainer = Color(0xFF2C3D54),
    background = Color(0xFF111A2E), surface = Color(0xFF172238),
    onBackground = Color(0xFFEDF3FF), onSurface = Color(0xFFEDF3FF),
    onSurfaceVariant = Color(0xFFBFCCE0), outline = Color(0xFF8595AD),
    outlineVariant = Color(0xFF3C4B62), surfaceVariant = Color(0xFF27354C),
)

private val Defaults = Typography()
private val WorkspaceTypography = Defaults.copy(
    displaySmall = Defaults.displaySmall.copy(fontWeight = FontWeight.Bold, letterSpacing = (-1).sp),
    headlineMedium = Defaults.headlineMedium.copy(fontWeight = FontWeight.Bold, letterSpacing = (-.6).sp),
    titleLarge = Defaults.titleLarge.copy(fontWeight = FontWeight.SemiBold),
    labelSmall = Defaults.labelSmall.copy(fontWeight = FontWeight.Bold, letterSpacing = 1.4.sp),
)

internal val LocalAppDarkTheme = staticCompositionLocalOf { false }

@Composable
internal fun AppTheme(mode: ThemeMode, content: @Composable () -> Unit) {
    val dark = mode.isDark(isSystemInDarkTheme())
    MaterialTheme(
        colorScheme = if (dark) Dark else Light,
        typography = WorkspaceTypography,
        shapes = Shapes(medium = RoundedCornerShape(14.dp), large = RoundedCornerShape(24.dp)),
    ) {
        CompositionLocalProvider(LocalAppDarkTheme provides dark, content = content)
    }
}

@Composable
internal fun SubmitButton(
    label: String,
    busy: Boolean,
    enabled: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    gradient: Boolean = false,
) {
    val showGradient = gradient && enabled && !busy
    val shape = MaterialTheme.shapes.medium
    val fill = if (showGradient) Modifier.clip(shape).background(Brush.horizontalGradient(WorkspaceBrand.Action)) else Modifier
    Button(onClick = onClick, enabled = enabled && !busy, shape = shape,
        colors = if (showGradient) ButtonDefaults.buttonColors(containerColor = Color.Transparent, contentColor = Color.White)
            else ButtonDefaults.buttonColors(),
        modifier = modifier.heightIn(min = 52.dp).then(fill)) {
        Box(contentAlignment = Alignment.Center) {
            if (busy) {
                CircularProgressIndicator(
                    modifier = Modifier.size(20.dp).semantics { contentDescription = "Memproses" },
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    strokeWidth = 2.dp,
                )
            } else Text(label)
        }
    }
}

@Composable
internal fun ErrorText(message: String?) {
    if (!message.isNullOrBlank()) {
        Text(message, color = MaterialTheme.colorScheme.error,
            modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite })
    }
}
