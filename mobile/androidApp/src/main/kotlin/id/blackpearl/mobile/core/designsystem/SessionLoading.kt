package id.blackpearl.mobile.core.designsystem

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import id.blackpearl.mobile.R
import io.github.alexzhirkevich.compottie.Compottie
import io.github.alexzhirkevich.compottie.LottieCompositionSpec
import io.github.alexzhirkevich.compottie.animateLottieCompositionAsState
import io.github.alexzhirkevich.compottie.rememberLottieComposition
import io.github.alexzhirkevich.compottie.rememberLottiePainter

@Composable
internal fun SessionSplash() {
    BoxWithConstraints(Modifier.fillMaxSize().background(WorkspaceBrand.Navy).safeDrawingPadding()) {
        val compact = maxHeight < 360.dp
        Column(
            Modifier.align(Alignment.Center).padding(16.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            Image(painterResource(R.drawable.blackpearl_square), contentDescription = null,
                modifier = Modifier.size(if (compact) 52.dp else 84.dp))
            Text("BlackPearl", style = MaterialTheme.typography.headlineMedium, color = WorkspaceBrand.White)
        }
        Column(
            Modifier.align(Alignment.BottomCenter).padding(horizontal = 16.dp, vertical = 22.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            if (!compact) SessionLoading()
            Text("Menyiapkan sesi Anda…", style = MaterialTheme.typography.bodySmall, color = WorkspaceBrand.Ice)
        }
    }
}

@Composable
private fun SessionLoading() {
    val context = LocalContext.current
    val composition by rememberLottieComposition {
        val json = context.resources.openRawResource(R.raw.session_loading).bufferedReader().use { it.readText() }
        LottieCompositionSpec.JsonString(json)
    }
    val progress by animateLottieCompositionAsState(composition, iterations = Compottie.IterateForever)
    if (composition == null) {
        Box(Modifier.size(56.dp), contentAlignment = Alignment.Center) {
            CircularProgressIndicator(Modifier.size(28.dp).semantics { contentDescription = "Memeriksa sesi" },
                color = WorkspaceBrand.Ice)
        }
    } else {
        Image(
            painter = rememberLottiePainter(composition, progress = { progress }),
            contentDescription = "Memeriksa sesi",
            modifier = Modifier.size(56.dp),
        )
    }
}
