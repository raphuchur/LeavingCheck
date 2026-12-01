package com.leavingcheck.app.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.Nfc
import androidx.compose.material.icons.rounded.Verified
import androidx.compose.material.icons.rounded.Widgets
import androidx.compose.material.icons.rounded.Wifi
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties

private data class TutorialStep(
    val title: String,
    val description: String,
    val icon: ImageVector
)

private val TUTORIAL_STEPS = listOf(
    TutorialStep(
        title = "Alles geprüft vor dem Gehen",
        description = "Tippe Prüfpunkte wie Herd, Fenster oder Schlüssel einfach ab. Die Status-Karte oben wird grün, sobald alles erledigt ist – und merkt sich jederzeit den letzten Prüfzeitpunkt.",
        icon = Icons.Rounded.Verified
    ),
    TutorialStep(
        title = "NFC-Sticker für Direktstart",
        description = "Klebe NFC-Sticker (NTAG213/215/216) an Herd, Balkon- oder Haustür und beschreibe sie im Tab „NFC-Tags“. Danach öffnet dein entsperrtes Handy selbst bei geschlossener App direkt LeavingCheck und hakt sofort ab.",
        icon = Icons.Rounded.Nfc
    ),
    TutorialStep(
        title = "Mehrere Zuhause & gemeinsame Tags",
        description = "Lege mehrere Wohnungen an (z. B. Mein Zuhause & Bei Freundin) und wechsle oben in der Leiste oder automatisch per WLAN und NFC. Beschriebene Tags enthalten Namen und Zuhause offline – perfekt für zwei Handys ohne Account.",
        icon = Icons.Rounded.Home
    ),
    TutorialStep(
        title = "Automatischer Reset beim Heimkommen",
        description = "Hinterlege deine Heim-WLANs in den Einstellungen. Haken werden erst zurückgesetzt, wenn du nach der Karenzzeit (Standard 10 Min.) wieder heimkommst – niemals unterwegs und nicht beim kurzen Müllrausbringen.",
        icon = Icons.Rounded.Wifi
    ),
    TutorialStep(
        title = "Homescreen-Widget immer im Blick",
        description = "Halte deinen Android-Startbildschirm gedrückt → Widgets → LeavingCheck (2×1 bis 4×2). So siehst du schon vor der Tür, ob noch etwas offen ist, und öffnest die App mit einem Tipp.",
        icon = Icons.Rounded.Widgets
    )
)

@Composable
fun OnboardingTutorialDialog(
    onFinish: () -> Unit
) {
    var stepIndex by remember { mutableIntStateOf(0) }
    val currentStep = TUTORIAL_STEPS[stepIndex]
    val isFirstStep = stepIndex == 0
    val isLastStep = stepIndex == TUTORIAL_STEPS.lastIndex

    Dialog(
        onDismissRequest = onFinish,
        properties = DialogProperties(
            dismissOnBackPress = true,
            dismissOnClickOutside = true,
            usePlatformDefaultWidth = false
        )
    ) {
        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 24.dp),
            shape = RoundedCornerShape(28.dp),
            tonalElevation = 6.dp,
            color = MaterialTheme.colorScheme.surface
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 24.dp, vertical = 20.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                // Header: Schrittzähler links, jederzeit Überspringen rechts
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "Schritt ${stepIndex + 1} von ${TUTORIAL_STEPS.size}",
                        style = MaterialTheme.typography.labelLarge,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    TextButton(onClick = onFinish) {
                        Text("Überspringen")
                    }
                }

                // Icon + Titel + Kurztext
                Column(
                    modifier = Modifier.fillMaxWidth(),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(56.dp)
                            .clip(CircleShape)
                            .background(MaterialTheme.colorScheme.primaryContainer),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = currentStep.icon,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.onPrimaryContainer,
                            modifier = Modifier.size(28.dp)
                        )
                    }

                    Text(
                        text = currentStep.title,
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.SemiBold,
                        color = MaterialTheme.colorScheme.onSurface
                    )

                    Text(
                        text = currentStep.description,
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }

                Spacer(modifier = Modifier.height(4.dp))

                // 5-Segmente-Fortschrittsanzeige
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    TUTORIAL_STEPS.indices.forEach { index ->
                        val isReached = index <= stepIndex
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .height(4.dp)
                                .clip(RoundedCornerShape(2.dp))
                                .background(
                                    if (isReached) {
                                        MaterialTheme.colorScheme.primary
                                    } else {
                                        MaterialTheme.colorScheme.surfaceVariant
                                    }
                                )
                        )
                    }
                }

                // Aktionsleiste: Zurück + Weiter / Los geht's
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    if (!isFirstStep) {
                        TextButton(onClick = { stepIndex -= 1 }) {
                            Text("Zurück")
                        }
                    } else {
                        Spacer(modifier = Modifier.height(1.dp))
                    }

                    Button(
                        onClick = {
                            if (isLastStep) {
                                onFinish()
                            } else {
                                stepIndex += 1
                            }
                        }
                    ) {
                        Text(if (isLastStep) "Los geht’s" else "Weiter")
                    }
                }
            }
        }
    }
}
