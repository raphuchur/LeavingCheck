package com.leavingcheck.app.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import android.view.View
import android.widget.RemoteViews
import com.leavingcheck.app.LeavingCheckApplication
import com.leavingcheck.app.MainActivity
import com.leavingcheck.app.R
import com.leavingcheck.app.data.CheckItem
import com.leavingcheck.app.i18n.AppStrings
import com.leavingcheck.app.i18n.LANGUAGE_SYSTEM
import com.leavingcheck.app.i18n.LocalizationManager
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch

private data class WidgetSnapshot(
    val activeHomeName: String,
    val hasMultipleHomes: Boolean,
    val items: List<CheckItem>,
    val strings: AppStrings
)

class LeavingCheckWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray
    ) {
        val pendingResult = goAsync()
        CoroutineScope(Dispatchers.IO).launch {
            try {
                val snapshot = loadSnapshot(context)
                appWidgetIds.forEach { widgetId ->
                    val options = appWidgetManager.getAppWidgetOptions(widgetId)
                    val views = buildRemoteViews(context, snapshot, options)
                    appWidgetManager.updateAppWidget(widgetId, views)
                }
            } finally {
                pendingResult.finish()
            }
        }
    }

    override fun onAppWidgetOptionsChanged(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetId: Int,
        newOptions: Bundle
    ) {
        val pendingResult = goAsync()
        CoroutineScope(Dispatchers.IO).launch {
            try {
                val snapshot = loadSnapshot(context)
                val views = buildRemoteViews(context, snapshot, newOptions)
                appWidgetManager.updateAppWidget(appWidgetId, views)
            } finally {
                pendingResult.finish()
            }
        }
    }

    private suspend fun loadSnapshot(context: Context): WidgetSnapshot {
        val app = context.applicationContext as? LeavingCheckApplication
        val locManager = app?.localizationManager ?: LocalizationManager(context)
        val defaultStrings = locManager.getStrings(LANGUAGE_SYSTEM)
        if (app == null) {
            return WidgetSnapshot(defaultStrings["defaults.home_name"], false, emptyList(), defaultStrings)
        }
        return runCatching {
            val data = app.repository.dataFlow.first()
            val strings = locManager.getStrings(data.settings.languageCode)
            WidgetSnapshot(
                activeHomeName = data.activeHome.name,
                hasMultipleHomes = data.homes.size > 1,
                items = data.activeHomeItems,
                strings = strings
            )
        }.getOrDefault(
            WidgetSnapshot(defaultStrings["defaults.home_name"], false, emptyList(), defaultStrings)
        )
    }

    private fun buildRemoteViews(
        context: Context,
        snapshot: WidgetSnapshot,
        options: Bundle
    ): RemoteViews {
        val views = RemoteViews(context.packageName, R.layout.widget_leaving_check)
        val items = snapshot.items
        val strings = snapshot.strings
        val homePrefix = if (snapshot.hasMultipleHomes) "${snapshot.activeHomeName} · " else ""

        val total = items.size
        val checked = items.count { it.isChecked }
        val openItems = items.filterNot { it.isChecked }
        val allChecked = total > 0 && openItems.isEmpty()

        val lastCheckedTs = items.mapNotNull { it.lastCheckedTimestamp }.maxOrNull()
        val formattedTime = strings.formatWidgetTimestamp(lastCheckedTs)

        val minHeightDp = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 40)
        val minWidthDp = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 110)
        val isExpanded = minHeightDp >= 95 || (minWidthDp >= 220 && minHeightDp >= 80)

        when {
            total == 0 -> {
                views.setInt(R.id.widget_root, "setBackgroundResource", R.drawable.widget_bg_empty)
                views.setImageViewResource(R.id.widget_icon, R.drawable.ic_widget_pending)
                views.setTextViewText(R.id.widget_title, "$homePrefix${strings["widget.empty_title"]}")
                views.setTextColor(R.id.widget_title, Color.parseColor("#0F172A"))
                views.setTextViewText(R.id.widget_timestamp, strings["widget.empty_subtitle"])
                views.setTextColor(R.id.widget_timestamp, Color.parseColor("#475569"))
            }

            allChecked -> {
                views.setInt(R.id.widget_root, "setBackgroundResource", R.drawable.widget_bg_ready)
                views.setImageViewResource(R.id.widget_icon, R.drawable.ic_widget_ready)
                views.setTextViewText(R.id.widget_title, "$homePrefix${strings["widget.ready_title"]}")
                views.setTextColor(R.id.widget_title, Color.parseColor("#14532D"))
                views.setTextViewText(
                    R.id.widget_timestamp,
                    strings.format("widget.last_checked", "time" to formattedTime)
                )
                views.setTextColor(R.id.widget_timestamp, Color.parseColor("#166534"))
            }

            else -> {
                views.setInt(R.id.widget_root, "setBackgroundResource", R.drawable.widget_bg_pending)
                views.setImageViewResource(R.id.widget_icon, R.drawable.ic_widget_pending)
                views.setTextViewText(
                    R.id.widget_title,
                    "$homePrefix${strings.format("widget.pending_title", "remaining" to openItems.size, "total" to total)}"
                )
                views.setTextColor(R.id.widget_title, Color.parseColor("#78350F"))
                views.setTextViewText(
                    R.id.widget_timestamp,
                    strings.format("widget.last_checked", "time" to formattedTime)
                )
                views.setTextColor(R.id.widget_timestamp, Color.parseColor("#92400E"))
            }
        }

        if (isExpanded) {
            views.setViewVisibility(R.id.widget_expanded_container, View.VISIBLE)
            val detailText = when {
                total == 0 -> strings.format("widget.detail_empty", "home" to snapshot.activeHomeName)
                allChecked -> strings.format(
                    "widget.detail_ready",
                    "total" to total,
                    "home" to snapshot.activeHomeName
                )
                else -> openItems.take(3).joinToString(separator = "\n") { "• ${it.title}" } +
                    if (openItems.size > 3) {
                        "\n" + strings.format("widget.detail_more", "count" to (openItems.size - 3))
                    } else {
                        ""
                    }
            }
            views.setTextViewText(R.id.widget_details, detailText)
            views.setTextViewText(
                R.id.widget_footer_hint,
                if (allChecked) {
                    strings.format("widget.footer_ready", "checked" to checked, "total" to total)
                } else {
                    strings.format("widget.footer_pending", "home" to snapshot.activeHomeName)
                }
            )
        } else {
            views.setViewVisibility(R.id.widget_expanded_container, View.GONE)
        }

        val launchIntent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val pendingIntent = PendingIntent.getActivity(
            context,
            0,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        views.setOnClickPendingIntent(R.id.widget_root, pendingIntent)

        return views
    }

    companion object {
        fun requestUpdate(context: Context) {
            val appContext = context.applicationContext
            val manager = AppWidgetManager.getInstance(appContext)
            val component = ComponentName(appContext, LeavingCheckWidgetProvider::class.java)
            val ids = manager.getAppWidgetIds(component)
            if (ids.isEmpty()) return

            val updateIntent = Intent(appContext, LeavingCheckWidgetProvider::class.java).apply {
                action = AppWidgetManager.ACTION_APPWIDGET_UPDATE
                putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids)
            }
            appContext.sendBroadcast(updateIntent)
        }
    }
}
