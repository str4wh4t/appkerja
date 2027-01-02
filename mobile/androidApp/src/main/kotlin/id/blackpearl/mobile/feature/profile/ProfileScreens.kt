package id.blackpearl.mobile.feature.profile

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import id.blackpearl.mobile.core.designsystem.ErrorText
import id.blackpearl.mobile.core.designsystem.SubmitButton
import id.blackpearl.mobile.core.network.Profile

@Composable
internal fun ProfilePage(
    profile: Profile,
    saved: Boolean,
    signingOut: Boolean,
    error: String?,
    edit: () -> Unit,
    logout: () -> Unit,
) {
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)) {
        Surface(Modifier.fillMaxWidth(), shape = MaterialTheme.shapes.large,
            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)) {
            Column(Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
                Text(profile.name?.takeIf(String::isNotBlank)
                    ?: listOfNotNull(profile.firstName, profile.lastName).joinToString(" ").ifBlank { profile.username },
                    style = MaterialTheme.typography.headlineMedium)
                ProfileDetail("Username", profile.username)
                ProfileDetail("Email", profile.email)
                ProfileDetail("Nomor telepon", profile.phone)
                ProfileDetail("Role aktif", profile.role)
            }
        }
        if (saved) Text("Profil berhasil diperbarui.", color = MaterialTheme.colorScheme.primary)
        ErrorText(error)
        SubmitButton("Update Profil", busy = false, enabled = !signingOut, onClick = edit,
            modifier = Modifier.fillMaxWidth())
        OutlinedButton(onClick = logout, enabled = !signingOut,
            modifier = Modifier.fillMaxWidth().heightIn(min = 52.dp), shape = MaterialTheme.shapes.medium) {
            Text(if (signingOut) "Keluar…" else "Keluar", color = MaterialTheme.colorScheme.error)
        }
    }
}

@Composable
private fun ProfileDetail(label: String, value: String?) {
    Column {
        Text(label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(value?.takeIf(String::isNotBlank) ?: "—")
    }
}

@Composable
internal fun EditProfilePage(profile: Profile, state: ProfileEditState, save: (String, String, String) -> Unit) {
    var firstName by rememberSaveable(profile.id) { mutableStateOf(profile.firstName.orEmpty()) }
    var lastName by rememberSaveable(profile.id) { mutableStateOf(profile.lastName.orEmpty()) }
    var phone by rememberSaveable(profile.id) { mutableStateOf(profile.phone.orEmpty()) }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)) {
        Text("Ubah nama dan nomor telepon. Username dan email tidak dapat diubah dari halaman ini.",
            color = MaterialTheme.colorScheme.onSurfaceVariant)
        EditField("Nama depan", firstName, !state.saving, onChange = { firstName = it })
        EditField("Nama belakang (opsional)", lastName, !state.saving, onChange = { lastName = it })
        EditField("Nomor telepon", phone, !state.saving, KeyboardType.Phone) { phone = it }
        ErrorText(state.error)
        SubmitButton("Simpan perubahan", busy = state.saving, enabled = !state.saving,
            onClick = { save(firstName, lastName, phone) }, modifier = Modifier.fillMaxWidth())
    }
}

@Composable
private fun EditField(label: String, value: String, enabled: Boolean, keyboard: KeyboardType = KeyboardType.Text,
    onChange: (String) -> Unit) {
    OutlinedTextField(value, onChange, label = { Text(label) }, modifier = Modifier.fillMaxWidth(),
        enabled = enabled, shape = MaterialTheme.shapes.medium, singleLine = true,
        keyboardOptions = KeyboardOptions(keyboardType = keyboard))
}
