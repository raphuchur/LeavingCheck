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
import com.leavingcheck.app.i18n.LocalAppStrings

private data class TutorialStep(
    val title: String,
    val description: String,
    val icon: ImageVector
)

@Composable
fun OnboardingTutorialDialog(
    onFinish: () -> Unit
) {
    val strings = LocalAppStrings.current
    val steps = remember(strings.languageCode) {
        listOf(
            TutorialStep(
                title = strings["tutorial.step1_title"],
                description = strings["tutorial.step1_desc"],
                icon = Icons.Rounded.Verified
            ),
            TutorialStep(
                title = strings["tutorial.step2_title"],
                description = strings["tutorial.step2_desc"],
                icon = Icons.Rounded.Nfc
            ),
            TutorialStep(
                title = strings["tutorial.step3_title"],
                description = strings["tutorial.step3_desc"],
                icon = Icons.Rounded.Home
            ),
            TutorialStep(
                title = strings["tutorial.step4_title"],
                description = strings["tutorial.step4_desc"],
                icon = Icons.Rounded.Wifi
            ),
            TutorialStep(
                title = strings["tutorial.step5_title"],
                description = strings["tutorial.step5_desc"],
                icon = Icons.Rounded.Widgets
            )
        )
    }
    var stepIndex by remember { mutableIntStateOf(0) }
    val currentStep = steps[stepIndex]
    val isFirstStep = stepIndex == 0
    val isLastStep = stepIndex == steps.lastIndex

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
                        text = strings.format(
                            "tutorial.step_counter",
                            "step" to (stepIndex + 1),
                            "steps" to steps.size
                        ),
                        style = MaterialTheme.typography.labelLarge,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    TextButton(onClick = onFinish) {
                        Text(strings["tutorial.skip"])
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
                    steps.indices.forEach { index ->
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
                            Text(strings["tutorial.back"])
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
                        Text(if (isLastStep) strings["tutorial.done"] else strings["tutorial.next"])
                    }
                }
            }
        }
    }
}
