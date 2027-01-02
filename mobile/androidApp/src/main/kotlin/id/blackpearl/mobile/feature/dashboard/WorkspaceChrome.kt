package id.blackpearl.mobile.feature.dashboard

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.IconButton
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import id.blackpearl.mobile.core.designsystem.GradientWorkspaceColors
import id.blackpearl.mobile.core.designsystem.LocalAppDarkTheme
import id.blackpearl.mobile.core.designsystem.WorkspaceBrand
import id.blackpearl.mobile.core.designsystem.WorkspaceGlyph
import id.blackpearl.mobile.core.designsystem.WorkspaceIcon
import id.blackpearl.mobile.core.designsystem.lightWorkspaceBackdrop
import id.blackpearl.mobile.core.designsystem.workspaceBackdrop

internal val LocalWorkspaceBottomPadding = staticCompositionLocalOf<Dp> { 0.dp }

internal enum class WorkspaceTab(val title: String, val label: String, val icon: WorkspaceIcon) {
    Home("Dashboard", "Home", WorkspaceIcon.Home),
    Notifications("Notifikasi", "Notifikasi", WorkspaceIcon.Bell),
    Messages("Pesan", "Pesan", WorkspaceIcon.Message),
    Settings("Pengaturan", "Bantuan dan pengaturan", WorkspaceIcon.Help),
}

@Composable
internal fun WorkspaceChrome(
    title: String,
    tab: WorkspaceTab,
    onTab: (WorkspaceTab) -> Unit,
    profile: (() -> Unit)?,
    back: (() -> Unit)?,
    backEnabled: Boolean,
    refresh: (() -> Unit)?,
    refreshing: Boolean,
    content: @Composable () -> Unit,
) {
    val mainScreen = back == null
    val darkWorkspace = mainScreen && LocalAppDarkTheme.current
    val colors = MaterialTheme.colorScheme
    val backdrop = when {
        darkWorkspace -> Modifier.workspaceBackdrop()
        mainScreen -> Modifier.lightWorkspaceBackdrop()
        else -> Modifier.background(colors.background)
    }

    Column(Modifier.fillMaxSize().imePadding()) {
        Surface(
            modifier = Modifier.fillMaxWidth(),
            color = colors.surface,
            contentColor = colors.onSurface,
        ) {
            Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
                Row(
                    Modifier.windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.Top + WindowInsetsSides.Horizontal))
                        .widthIn(max = 760.dp)
                        .fillMaxWidth()
                        .heightIn(min = 60.dp)
                        .padding(start = if (back == null) 20.dp else 8.dp, end = 8.dp, top = 6.dp, bottom = 6.dp),
                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    if (back != null) {
                        GlyphButton(WorkspaceIcon.Back, "Kembali", enabled = backEnabled, onClick = back)
                    }
                    Text(
                        title,
                        Modifier.weight(1f),
                        style = MaterialTheme.typography.titleLarge,
                        color = colors.onSurface,
                    )
                    if (refresh != null) {
                        GlyphButton(WorkspaceIcon.Refresh, "Muat ulang", enabled = !refreshing, onClick = refresh)
                    }
                    if (profile != null) {
                        GlyphButton(WorkspaceIcon.User, "Profil pengguna", onClick = profile)
                    }
                }
                HorizontalDivider(thickness = 1.dp, color = colors.outlineVariant)
            }
        }

        val bodyInsets = if (mainScreen) {
            WindowInsets.safeDrawing.only(WindowInsetsSides.Horizontal)
        } else {
            WindowInsets.safeDrawing.only(WindowInsetsSides.Horizontal + WindowInsetsSides.Bottom)
        }
        val dockBottomInset = if (mainScreen) {
            84.dp + WindowInsets.safeDrawing.only(WindowInsetsSides.Bottom).asPaddingValues().calculateBottomPadding()
        } else {
            0.dp
        }
        Box(
            Modifier.weight(1f).fillMaxWidth().then(backdrop),
            contentAlignment = Alignment.TopCenter,
        ) {
            Box(
                Modifier.fillMaxSize()
                    .windowInsetsPadding(bodyInsets)
                    .widthIn(max = 760.dp)
                    .fillMaxWidth(),
            ) {
                CompositionLocalProvider(LocalWorkspaceBottomPadding provides dockBottomInset) {
                    if (darkWorkspace) {
                        MaterialTheme(colorScheme = GradientWorkspaceColors) {
                            CompositionLocalProvider(LocalContentColor provides WorkspaceBrand.White, content = content)
                        }
                    } else content()
                }
            }
            if (mainScreen) {
                WorkspaceDock(tab, onTab, Modifier.align(Alignment.BottomCenter))
            }
        }
    }
}

@Composable
private fun GlyphButton(icon: WorkspaceIcon, label: String, enabled: Boolean = true, onClick: () -> Unit) {
    val tint = MaterialTheme.colorScheme.primary
    IconButton(onClick = onClick, enabled = enabled) {
        Box(Modifier.size(36.dp), contentAlignment = Alignment.Center) {
            WorkspaceGlyph(icon, tint.copy(alpha = if (enabled) 1f else .48f), label = label)
        }
    }
}
