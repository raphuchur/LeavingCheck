package com.leavingcheck.app.ui.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Verified
import androidx.compose.material.icons.rounded.WarningAmber
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.leavingcheck.app.i18n.LocalAppStrings

@Composable
fun StatusSummaryCard(
    checkedCount: Int,
    totalCount: Int,
    homeName: String? = null,
    modifier: Modifier = Modifier
) {
    val strings = LocalAppStrings.current
    val allChecked = totalCount > 0 && checkedCount == totalCount
    val remaining = (totalCount - checkedCount).coerceAtLeast(0)

    val containerColor = when {
        totalCount == 0 -> MaterialTheme.colorScheme.surfaceVariant
        allChecked -> MaterialTheme.colorScheme.secondaryContainer
        else -> MaterialTheme.colorScheme.tertiaryContainer
    }

    val contentColor = when {
        totalCount == 0 -> MaterialTheme.colorScheme.onSurfaceVariant
        allChecked -> MaterialTheme.colorScheme.onSecondaryContainer
        else -> MaterialTheme.colorScheme.onTertiaryContainer
    }

    val title = when {
        totalCount == 0 -> strings["status.empty_title"]
        allChecked -> strings["status.ready_title"]
        else -> strings.format(
            "status.pending_title",
            "remaining" to remaining,
            "total" to totalCount
        )
    }

    val homePrefix = homeName?.takeIf { it.isNotBlank() }?.let { "$it · " } ?: ""

    val subtitle = when {
        totalCount == 0 -> "$homePrefix${strings["status.empty_subtitle"]}"
        allChecked -> "$homePrefix${strings.format("status.ready_subtitle", "total" to totalCount)}"
        else -> "$homePrefix${strings.format("status.pending_subtitle", "checked" to checkedCount, "total" to totalCount)}"
    }

    Card(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(20.dp),
        colors = CardDefaults.cardColors(
            containerColor = containerColor,
            contentColor = contentColor
        )
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp, vertical = 18.dp),
            horizontalArrangement = Arrangement.spacedBy(16.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Icon(
                imageVector = if (allChecked) Icons.Rounded.Verified else Icons.Rounded.WarningAmber,
                contentDescription = null,
                modifier = Modifier.size(32.dp)
            )
            Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(
                    text = title,
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold
                )
                Text(
                    text = subtitle,
                    style = MaterialTheme.typography.bodySmall,
                    color = contentColor.copy(alpha = 0.85f)
                )
            }
        }
    }
}
