package id.blackpearl.mobile.feature.dashboard

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import id.blackpearl.mobile.core.designsystem.ErrorText
import id.blackpearl.mobile.core.designsystem.LocalAppDarkTheme
import id.blackpearl.mobile.core.network.Notice

@Composable
internal fun DashboardScreen(
    state: DashboardState,
    loadMore: () -> Unit,
    markRead: (String) -> Unit,
) {
    val data = state.overview
    val colors = MaterialTheme.colorScheme
    val dark = LocalAppDarkTheme.current
    val cardColor = colors.surface.copy(alpha = if (dark) .82f else .9f)
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(
            start = 20.dp,
            top = 20.dp,
            end = 20.dp,
            bottom = 20.dp + LocalWorkspaceBottomPadding.current,
        ),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        item {
            if (data != null) {
                Text("${data.unread} belum dibaca", style = MaterialTheme.typography.labelMedium,
                    color = colors.onSurfaceVariant)
            }
            ErrorText(state.error)
            if (state.loading && data != null) LinearProgressIndicator(Modifier.fillMaxWidth())
        }
        if (state.loading && data == null) {
            items(3) {
                Surface(
                    modifier = Modifier.fillMaxWidth().height(62.dp),
                    color = colors.surface.copy(alpha = if (dark) .35f else .65f),
                    shape = MaterialTheme.shapes.medium,
                    border = BorderStroke(1.dp, colors.outlineVariant),
                ) {}
            }
        } else if (data != null) {
            if (data.notices.isEmpty()) item {
                Surface(
                    modifier = Modifier.fillMaxWidth(), shape = MaterialTheme.shapes.large,
                    color = cardColor,
                    contentColor = colors.onSurface,
                    border = BorderStroke(1.dp, colors.outlineVariant),
                ) {
                    Column(Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text("Belum ada notifikasi", style = MaterialTheme.typography.titleMedium)
                        Text("Pembaruan ruang kerja akan muncul di sini.",
                            color = colors.onSurfaceVariant)
                    }
                }
            }
            items(data.notices, key = { it.id }) { notice ->
                NotificationCard(notice, cardColor = cardColor, enabled = !state.loading) { markRead(notice.id) }
            }
            if (data.hasMore) item {
                OutlinedButton(onClick = loadMore, enabled = !state.loading,
                    modifier = Modifier.fillMaxWidth()) { Text("Tampilkan lebih banyak") }
            }
        }
    }
}

@Composable
private fun NotificationCard(
    notice: Notice,
    cardColor: Color,
    enabled: Boolean,
    markRead: () -> Unit,
) {
    val colors = MaterialTheme.colorScheme
    Surface(
        shape = MaterialTheme.shapes.medium,
        color = if (notice.unread) colors.primaryContainer else cardColor,
        contentColor = if (notice.unread) colors.onPrimaryContainer else colors.onSurface,
        border = BorderStroke(1.dp, colors.outlineVariant),
    ) {
        Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
            Text(notice.title, fontWeight = if (notice.unread) FontWeight.Bold else FontWeight.Medium)
            notice.body?.takeIf { it.isNotBlank() }?.let {
                Text(it, color = if (notice.unread) colors.onPrimaryContainer else colors.onSurfaceVariant)
            }
            if (notice.unread) TextButton(onClick = markRead, enabled = enabled) { Text("Tandai dibaca") }
        }
    }
}
