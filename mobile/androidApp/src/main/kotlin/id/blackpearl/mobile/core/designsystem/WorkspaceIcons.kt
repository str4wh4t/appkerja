package id.blackpearl.mobile.core.designsystem

import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp
import id.blackpearl.mobile.R

internal enum class WorkspaceIcon { Home, Bell, Message, Help, Add, User, Refresh, Back, Forward, Visibility, VisibilityOff }

@Composable
internal fun WorkspaceGlyph(
    icon: WorkspaceIcon,
    tint: Color,
    modifier: Modifier = Modifier,
    label: String? = null,
) {
    val resource = when (icon) {
        WorkspaceIcon.Home -> R.drawable.symbol_home
        WorkspaceIcon.Bell -> R.drawable.symbol_notifications
        WorkspaceIcon.Message -> R.drawable.symbol_chat_bubble
        WorkspaceIcon.Help -> R.drawable.symbol_help
        WorkspaceIcon.Add -> R.drawable.symbol_add
        WorkspaceIcon.User -> R.drawable.symbol_person
        WorkspaceIcon.Refresh -> R.drawable.symbol_refresh
        WorkspaceIcon.Back -> R.drawable.symbol_arrow_back
        WorkspaceIcon.Forward -> R.drawable.symbol_arrow_forward
        WorkspaceIcon.Visibility -> R.drawable.symbol_visibility
        WorkspaceIcon.VisibilityOff -> R.drawable.symbol_visibility_off
    }
    Icon(painterResource(resource), contentDescription = label, modifier = modifier.size(24.dp), tint = tint)
}
