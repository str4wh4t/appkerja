package id.blackpearl.mobile.feature.settings

import androidx.annotation.DrawableRes
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp
import id.blackpearl.mobile.R
import id.blackpearl.mobile.core.designsystem.LocalAppDarkTheme
import id.blackpearl.mobile.feature.dashboard.LocalWorkspaceBottomPadding

@Composable
internal fun SettingsScreen(mode: ThemeMode, info: SoftwareInfo, onMode: (ThemeMode) -> Unit) {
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
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        item {
            Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                Text("Tema", style = MaterialTheme.typography.titleLarge)
                Text(
                    "Pilih tema terang, gelap, atau ikuti pengaturan perangkat.",
                    color = colors.onSurfaceVariant,
                )
            }
        }
        item {
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = MaterialTheme.shapes.large,
                color = cardColor,
                contentColor = colors.onSurface,
                border = BorderStroke(1.dp, colors.outlineVariant),
            ) {
                Column(Modifier.selectableGroup()) {
                    ThemeMode.entries.forEachIndexed { index, option ->
                        if (index > 0) HorizontalDivider(color = colors.outlineVariant)
                        val selected = option == mode
                        val icon = when (option) {
                            ThemeMode.Light -> R.drawable.symbol_light_mode
                            ThemeMode.Dark -> R.drawable.symbol_dark_mode
                            ThemeMode.System -> R.drawable.symbol_desktop_windows
                        }
                        Row(
                            Modifier.fillMaxWidth()
                                .background(
                                    if (selected) colors.primaryContainer.copy(alpha = if (dark) .45f else .55f)
                                    else Color.Transparent,
                                )
                                .heightIn(min = 56.dp)
                                .selectable(selected, onClick = { onMode(option) }, role = Role.RadioButton)
                                .padding(horizontal = 16.dp, vertical = 10.dp),
                            horizontalArrangement = Arrangement.spacedBy(12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            RadioButton(selected = selected, onClick = null)
                            Icon(
                                painterResource(icon),
                                contentDescription = null,
                                tint = if (selected) colors.primary else colors.onSurfaceVariant,
                            )
                            Text(
                                option.label,
                                style = MaterialTheme.typography.bodyLarge,
                                color = if (selected) colors.onPrimaryContainer else colors.onSurface,
                            )
                        }
                    }
                }
            }
        }
        item {
            Text(
                "Informasi aplikasi",
                Modifier.padding(top = 6.dp),
                style = MaterialTheme.typography.titleLarge,
            )
        }
        item {
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = MaterialTheme.shapes.large,
                color = cardColor,
                contentColor = colors.onSurface,
                border = BorderStroke(1.dp, colors.outlineVariant),
            ) {
                Column {
                    SoftwareDetail(R.drawable.symbol_sell, "Versi", info.version)
                    HorizontalDivider(color = colors.outlineVariant)
                    SoftwareDetail(R.drawable.symbol_tag, "Build", info.build)
                }
            }
        }
    }
}

@Composable
private fun SoftwareDetail(@DrawableRes icon: Int, label: String, value: String) {
    Row(
        Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 14.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(painterResource(icon), contentDescription = null, tint = MaterialTheme.colorScheme.onSurfaceVariant)
        Column {
            Text(label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Text(value, style = MaterialTheme.typography.bodyLarge)
        }
    }
}
