package id.blackpearl.mobile.core.designsystem

import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.size
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp
import id.blackpearl.mobile.R

internal object WorkspaceBrand {
    val Navy = Color(0xFF11213D)
    val Lagoon = Color(0xFF27669E)
    val Indigo = Color(0xFF323979)
    val Plum = Color(0xFF351950)
    val DeepViolet = Color(0xFF21162F)
    val Lilac = Color(0xFFE0C8FF)
    val Ice = Color(0xFFDCE7FF)
    val White = Color(0xFFF9FBFF)
    val Mint = Color(0xFFB0F0DE)
    val Dock = Color(0xFF312346)
    val DockGold = Color(0xFFF5CB6D)
    val Outline = Color(0xFF937FB8)
    val Spotlight = listOf(Color(0xFFB359B9), Color(0xFF5944A5))
    val Action = listOf(Color(0xFF903F96), Color(0xFF5142A2))
    val UnreadTile = listOf(Color(0xFF7E3D8D), Color(0xFF493B8E))
    val MailTile = listOf(Color(0xFF245E84), Color(0xFF373F7C))
}

internal val GradientWorkspaceColors = darkColorScheme(
    primary = WorkspaceBrand.Lilac, onPrimary = WorkspaceBrand.DeepViolet,
    primaryContainer = Color(0xFF534174), onPrimaryContainer = WorkspaceBrand.White,
    surface = Color(0xFF36284E), onSurface = WorkspaceBrand.White, onSurfaceVariant = WorkspaceBrand.Ice,
    surfaceVariant = Color(0xFF4A3C65), outline = WorkspaceBrand.Outline,
    outlineVariant = Color(0xFF6D5E8B),
)

private val WorkspaceGradient = Brush.verticalGradient(
    listOf(WorkspaceBrand.Lagoon, WorkspaceBrand.Indigo, WorkspaceBrand.Plum, WorkspaceBrand.DeepViolet)
)

private val LightWorkspaceGradient = Brush.verticalGradient(
    listOf(Color(0xFFE2EDFB), Color(0xFFF3EBFA))
)

internal fun Modifier.lightWorkspaceBackdrop(): Modifier =
    drawBehind { drawRect(LightWorkspaceGradient) }.workspaceRipples(
        color = WorkspaceBrand.Indigo.copy(alpha = .12f),
        strokeWidthDp = 1.25f,
    )

internal fun Modifier.workspaceBackdrop(): Modifier =
    drawBehind { drawRect(WorkspaceGradient) }.workspaceRipples()

internal fun Modifier.workspaceRipples(
    color: Color = WorkspaceBrand.Ice.copy(alpha = .16f),
    strokeWidthDp: Float = 1f,
): Modifier = drawBehind {
    val center = Offset(size.width * .97f, size.height * .1f)
    val spacing = size.minDimension * .15f
    for (ring in 1..4) {
        drawCircle(color, spacing * ring, center, style = Stroke(strokeWidthDp.dp.toPx()))
    }
}

@Composable
internal fun WorkspaceMark(modifier: Modifier = Modifier) {
    Image(painterResource(R.drawable.blackpearl_square), contentDescription = null, modifier = modifier.size(44.dp))
}
