package id.blackpearl.mobile.feature.dashboard

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import id.blackpearl.mobile.core.designsystem.ErrorText
import id.blackpearl.mobile.core.designsystem.LocalAppDarkTheme
import id.blackpearl.mobile.core.designsystem.WorkspaceBrand
import id.blackpearl.mobile.core.designsystem.WorkspaceGlyph
import id.blackpearl.mobile.core.designsystem.WorkspaceIcon
import id.blackpearl.mobile.core.network.Profile
import kotlinx.coroutines.delay

private val AvatarGradient = listOf(Color(0xFFA9A6FF), Color(0xFF6B63FF))

@Composable
internal fun HomePage(
    profile: Profile,
    state: DashboardState,
    select: (WorkspaceTab) -> Unit,
    onProfile: () -> Unit,
) {
    val colors = MaterialTheme.colorScheme
    val dark = LocalAppDarkTheme.current
    LazyColumn(
        Modifier.fillMaxSize(),
        contentPadding = PaddingValues(
            start = 20.dp,
            top = 20.dp,
            end = 20.dp,
            bottom = 20.dp + LocalWorkspaceBottomPadding.current,
        ),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        item { HomeUserContextPanel(profile, onProfile) }
        item {
            Text("Ringkasan", Modifier.padding(top = 2.dp), style = MaterialTheme.typography.titleLarge)
        }
        item {
            val unread = state.overview?.unread
            BoxWithConstraints(Modifier.fillMaxWidth()) {
                if (maxWidth >= 326.dp) {
                    Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        UnreadTile(unread, select, Modifier.weight(1.05f).heightIn(min = 176.dp))
                        InboxShortcut(select, Modifier.weight(1f).heightIn(min = 176.dp))
                    }
                } else {
                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        UnreadTile(unread, select, Modifier.fillMaxWidth())
                        InboxShortcut(select, Modifier.fillMaxWidth())
                    }
                }
            }
        }
        if (state.loading) item { LinearProgressIndicator(Modifier.fillMaxWidth()) }
        if (state.error != null) item { ErrorText(state.error) }
        val recent = state.overview?.notices?.take(3)
        if (recent != null) {
            item {
                Text("Notifikasi terbaru", Modifier.padding(top = 5.dp), style = MaterialTheme.typography.titleLarge)
            }
            item {
                Surface(
                    modifier = Modifier.fillMaxWidth(), shape = MaterialTheme.shapes.large,
                    color = colors.surface.copy(alpha = if (dark) .82f else .9f),
                    border = BorderStroke(1.dp, colors.outlineVariant),
                    contentColor = colors.onSurface,
                ) {
                    if (recent.isEmpty()) {
                        Text("Belum ada notifikasi.", Modifier.padding(18.dp), color = colors.onSurfaceVariant)
                    } else {
                        Column {
                            recent.forEachIndexed { index, notice ->
                                if (index > 0) HorizontalDivider(color = colors.outlineVariant)
                                Surface(onClick = { select(WorkspaceTab.Notifications) }, color = Color.Transparent) {
                                    Row(Modifier.fillMaxWidth().padding(15.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                                        WorkspaceGlyph(WorkspaceIcon.Bell, when {
                                            notice.unread && dark -> WorkspaceBrand.Mint
                                            notice.unread -> colors.primary
                                            else -> colors.onSurfaceVariant
                                        })
                                        Column(Modifier.weight(1f)) {
                                            Text(notice.title, style = MaterialTheme.typography.titleMedium,
                                                maxLines = 2, overflow = TextOverflow.Ellipsis)
                                            notice.body?.takeIf(String::isNotBlank)?.let {
                                                Text(it, color = colors.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                            }
                                        }
                                        WorkspaceGlyph(WorkspaceIcon.Forward, colors.onSurfaceVariant, Modifier.padding(3.dp))
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun rememberJakartaClock(): JakartaClockParts {
    var clock by remember { mutableStateOf(currentJakartaClock()) }
    LaunchedEffect(Unit) {
        while (true) {
            delay(1_000L)
            clock = currentJakartaClock()
        }
    }
    return clock
}

@Composable
private fun HomeUserContextPanel(profile: Profile, onProfile: () -> Unit) {
    val colors = MaterialTheme.colorScheme
    val dark = LocalAppDarkTheme.current
    val clock = rememberJakartaClock()
    val displayName = profile.name?.takeIf(String::isNotBlank)
        ?: listOfNotNull(profile.firstName, profile.lastName)
            .filter(String::isNotBlank)
            .joinToString(" ")
            .ifBlank { profile.username }
    val roleLabel = formatRoleLabel(profile.role)
    val initials = formatUserInitials(displayName)

    Surface(
        onClick = onProfile,
        modifier = Modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.large,
        color = colors.surface.copy(alpha = if (dark) .82f else .92f),
        contentColor = colors.onSurface,
        border = BorderStroke(1.dp, colors.outlineVariant),
    ) {
        Column(Modifier.fillMaxWidth()) {
            Column(
                Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 16.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Box(
                    Modifier.size(64.dp)
                        .clip(CircleShape)
                        .background(Brush.linearGradient(AvatarGradient))
                        .border(
                            width = 2.dp,
                            color = if (dark) WorkspaceBrand.White.copy(alpha = .38f) else Color.White,
                            shape = CircleShape,
                        ),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        initials,
                        style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
                        color = Color.White,
                    )
                }
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(2.dp),
                ) {
                    Text(
                        displayName,
                        style = MaterialTheme.typography.titleLarge,
                        color = colors.onSurface,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        textAlign = TextAlign.Center,
                    )
                    Text(
                        roleLabel,
                        style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold),
                        color = colors.primary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        textAlign = TextAlign.Center,
                    )
                    Text(
                        profile.email,
                        style = MaterialTheme.typography.bodySmall,
                        color = colors.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        textAlign = TextAlign.Center,
                    )
                }
            }
            HorizontalDivider(color = colors.outlineVariant)
            BoxWithConstraints(Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 12.dp)) {
                val dateText = clock.formatDate()
                val dayText = clock.formatDay()
                val timeText = clock.formatTime()
                if (maxWidth >= 300.dp) {
                    Row(
                        Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        ContextMetric("Date", dateText, Modifier.weight(1.35f))
                        ContextDivider()
                        ContextMetric("Day", dayText, Modifier.weight(.85f))
                        ContextDivider()
                        ContextMetric("Time (WIB)", timeText, Modifier.weight(.95f), tabular = true)
                    }
                } else {
                    Column(
                        Modifier.fillMaxWidth(),
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        ContextMetric("Date", dateText, Modifier.fillMaxWidth())
                        HorizontalDivider(color = colors.outlineVariant)
                        Row(
                            Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            ContextMetric("Day", dayText, Modifier.weight(1f))
                            ContextDivider()
                            ContextMetric("Time (WIB)", timeText, Modifier.weight(1f), tabular = true)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun ContextDivider() {
    Box(
        Modifier.width(1.dp)
            .height(30.dp)
            .background(MaterialTheme.colorScheme.outlineVariant),
    )
}

@Composable
private fun ContextMetric(
    label: String,
    value: String,
    modifier: Modifier,
    tabular: Boolean = false,
) {
    val colors = MaterialTheme.colorScheme
    Column(
        modifier = modifier.padding(horizontal = 6.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        Text(
            label,
            style = MaterialTheme.typography.labelSmall.copy(
                fontWeight = FontWeight.Medium,
                letterSpacing = 0.sp,
            ),
            color = colors.onSurfaceVariant,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
        Text(
            value,
            style = MaterialTheme.typography.bodyMedium.copy(
                fontWeight = FontWeight.Bold,
                fontFeatureSettings = if (tabular) "tnum" else null,
            ),
            color = colors.onSurface,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            textAlign = TextAlign.Center,
        )
    }
}

@Composable
private fun UnreadTile(unread: Int?, select: (WorkspaceTab) -> Unit, modifier: Modifier) {
    OverviewTile(WorkspaceTab.Notifications, WorkspaceBrand.UnreadTile, select, modifier) {
        Text("Notifikasi", style = MaterialTheme.typography.titleMedium)
        Text(unread?.toString() ?: "—", style = MaterialTheme.typography.displaySmall)
        Text("Belum dibaca", style = MaterialTheme.typography.bodyMedium, color = WorkspaceBrand.Ice)
    }
}

@Composable
private fun InboxShortcut(select: (WorkspaceTab) -> Unit, modifier: Modifier) {
    OverviewTile(WorkspaceTab.Messages, WorkspaceBrand.MailTile, select, modifier) {
        Text("Pesan", style = MaterialTheme.typography.titleMedium)
        Text("Kotak masuk", style = MaterialTheme.typography.titleLarge)
        Text("Lihat pesan", style = MaterialTheme.typography.bodyMedium, color = WorkspaceBrand.Ice)
    }
}

@Composable
private fun OverviewTile(tab: WorkspaceTab, tones: List<Color>, select: (WorkspaceTab) -> Unit,
    modifier: Modifier, content: @Composable () -> Unit) {
    Surface(
        onClick = { select(tab) }, modifier = modifier, shape = MaterialTheme.shapes.large,
        color = tones.last(), contentColor = WorkspaceBrand.White,
        border = BorderStroke(1.dp, WorkspaceBrand.White.copy(alpha = .24f)),
    ) {
        Column(Modifier.fillMaxWidth().background(Brush.linearGradient(tones)).padding(15.dp),
            verticalArrangement = Arrangement.spacedBy(7.dp)) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                WorkspaceGlyph(tab.icon, WorkspaceBrand.White)
                WorkspaceGlyph(WorkspaceIcon.Forward, WorkspaceBrand.Ice, Modifier.padding(3.dp))
            }
            content()
        }
    }
}

@Composable
internal fun InboxPage(state: InboxState, loadMore: () -> Unit) {
    val colors = MaterialTheme.colorScheme
    val dark = LocalAppDarkTheme.current
    val cardColor = colors.surface.copy(alpha = if (dark) .82f else .9f)
    LazyColumn(
        Modifier.fillMaxSize(),
        contentPadding = PaddingValues(
            start = 20.dp,
            top = 20.dp,
            end = 20.dp,
            bottom = 20.dp + LocalWorkspaceBottomPadding.current,
        ),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item { Text("Kotak masuk", style = MaterialTheme.typography.headlineMedium) }
        if (state.loading) item { LinearProgressIndicator(Modifier.fillMaxWidth()) }
        if (state.error != null) item { ErrorText(state.error) }
        val result = state.result
        if (result != null) {
            if (result.items.isEmpty()) item {
                Surface(
                    modifier = Modifier.fillMaxWidth(), shape = MaterialTheme.shapes.large,
                    color = cardColor, contentColor = colors.onSurface,
                    border = BorderStroke(1.dp, colors.outlineVariant),
                ) {
                    Text("Belum ada pesan di kotak masuk.", Modifier.padding(18.dp), color = colors.onSurfaceVariant)
                }
            }
            items(result.items, key = { it.id }) { message ->
                val unread = message.unread > 0
                Surface(
                    modifier = Modifier.fillMaxWidth(), shape = MaterialTheme.shapes.medium,
                    color = if (unread) colors.primaryContainer else cardColor,
                    contentColor = if (unread) colors.onPrimaryContainer else colors.onSurface,
                    border = BorderStroke(1.dp, colors.outlineVariant),
                ) {
                    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text(
                            message.sender,
                            style = MaterialTheme.typography.labelMedium,
                            color = if (unread) colors.onPrimaryContainer else colors.onSurfaceVariant,
                        )
                        Text(message.subject, style = MaterialTheme.typography.titleMedium)
                        message.preview?.takeIf(String::isNotBlank)?.let {
                            Text(
                                it,
                                maxLines = 2,
                                overflow = TextOverflow.Ellipsis,
                                color = if (unread) colors.onPrimaryContainer else colors.onSurfaceVariant,
                            )
                        }
                        if (unread) Text("${message.unread} belum dibaca", style = MaterialTheme.typography.labelMedium)
                    }
                }
            }
            if (result.hasMore) item {
                OutlinedButton(onClick = loadMore, enabled = !state.loading, modifier = Modifier.fillMaxWidth()) {
                    Text("Tampilkan lebih banyak")
                }
            }
        }
    }
}
