package id.blackpearl.mobile.feature.dashboard

import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.disabled
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import id.blackpearl.mobile.core.designsystem.LocalAppDarkTheme
import id.blackpearl.mobile.core.designsystem.WorkspaceBrand
import id.blackpearl.mobile.core.designsystem.WorkspaceGlyph
import id.blackpearl.mobile.core.designsystem.WorkspaceIcon

private val DockTop = 22.dp
private val AddButtonSize = 56.dp
private val LightDockSurface = Color(0xFFE9EDF3)
private val LightDockBorder = Color(0xFFA6B0BE)

@Composable
internal fun WorkspaceDock(
    selected: WorkspaceTab,
    onSelect: (WorkspaceTab) -> Unit,
    modifier: Modifier = Modifier,
) {
    val dark = LocalAppDarkTheme.current
    Box(modifier.fillMaxWidth().notchedDock(dark), contentAlignment = Alignment.TopCenter) {
        Row(
            Modifier.windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.Horizontal + WindowInsetsSides.Bottom))
                .widthIn(max = 540.dp).fillMaxWidth().padding(top = DockTop, start = 6.dp, end = 6.dp)
                .height(62.dp).selectableGroup(),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Row(Modifier.weight(1f), verticalAlignment = Alignment.CenterVertically) {
                DockTab(WorkspaceTab.Home, selected, dark, onSelect, Modifier.weight(1f))
                DockTab(WorkspaceTab.Notifications, selected, dark, onSelect, Modifier.weight(1f))
            }
            Spacer(Modifier.width(AddButtonSize + 26.dp))
            Row(Modifier.weight(1f), verticalAlignment = Alignment.CenterVertically) {
                DockTab(WorkspaceTab.Messages, selected, dark, onSelect, Modifier.weight(1f))
                DockTab(WorkspaceTab.Settings, selected, dark, onSelect, Modifier.weight(1f))
            }
        }
        val buttonBorder = if (dark) Color.White else LightDockBorder
        val dangerRed = Color(0xFFDC2626)
        Box(
            Modifier.size(AddButtonSize)
                .shadow(
                    elevation = 12.dp,
                    shape = CircleShape,
                    ambientColor = dangerRed,
                    spotColor = dangerRed,
                )
                .background(dangerRed, CircleShape)
                .border(1.5.dp, buttonBorder, CircleShape)
                .semantics {
                    contentDescription = "Tambah"
                    role = Role.Button
                    disabled()
                },
            contentAlignment = Alignment.Center,
        ) {
            WorkspaceGlyph(WorkspaceIcon.Add, WorkspaceBrand.White, Modifier.size(30.dp))
        }
    }
}

@Composable
private fun DockTab(
    tab: WorkspaceTab,
    selected: WorkspaceTab,
    dark: Boolean,
    onSelect: (WorkspaceTab) -> Unit,
    modifier: Modifier,
) {
    val active = tab == selected
    val underlineWidth by animateDpAsState(
        targetValue = if (active) 22.dp else 0.dp,
        animationSpec = tween(durationMillis = if (active) 240 else 140),
        label = "Dock underline",
    )
    val activeColor = if (dark) WorkspaceBrand.DockGold else Color(0xFF2356A0)
    val inactiveColor = if (dark) WorkspaceBrand.Ice else Color(0xFF4A596D)
    Box(modifier, contentAlignment = Alignment.Center) {
        Box(
            Modifier.size(48.dp).clip(CircleShape)
                .selectable(selected = active, onClick = { onSelect(tab) }, role = Role.Tab),
            contentAlignment = Alignment.Center,
        ) {
            WorkspaceGlyph(tab.icon, if (active) activeColor else inactiveColor, label = tab.label)
            if (underlineWidth > 0.dp) {
                Box(Modifier.align(Alignment.BottomCenter).padding(bottom = 3.dp).size(width = underlineWidth, height = 4.dp)
                    .background(activeColor, CircleShape))
            }
        }
    }
}

private fun Modifier.notchedDock(dark: Boolean) = drawWithCache {
    val center = size.width / 2
    val top = DockTop.toPx()
    val halfWidth = 57.dp.toPx().coerceAtMost(center)
    val depth = 43.dp.toPx()
    val topEdge = Path().apply {
        moveTo(0f, top)
        lineTo(center - halfWidth, top)
        cubicTo(center - halfWidth * .76f, top, center - halfWidth * .75f, top + depth,
            center, top + depth)
        cubicTo(center + halfWidth * .75f, top + depth, center + halfWidth * .76f, top,
            center + halfWidth, top)
        lineTo(size.width, top)
    }
    val shape = Path().apply {
        addPath(topEdge)
        lineTo(size.width, size.height)
        lineTo(0f, size.height)
        close()
    }
    val dockFill = if (dark) WorkspaceBrand.Dock else LightDockSurface
    val borderColor = if (dark) Color.White else LightDockBorder
    val outerGlow = Stroke(width = 7.dp.toPx(), cap = StrokeCap.Round)
    val innerGlow = Stroke(width = 3.5.dp.toPx(), cap = StrokeCap.Round)
    val borderStroke = Stroke(width = 1.5.dp.toPx(), cap = StrokeCap.Round)
    onDrawBehind {
        drawPath(topEdge, borderColor.copy(alpha = if (dark) .14f else .16f), style = outerGlow)
        drawPath(topEdge, borderColor.copy(alpha = if (dark) .26f else .3f), style = innerGlow)
        drawPath(shape, dockFill)
        drawPath(topEdge, borderColor, style = borderStroke)
    }
}
