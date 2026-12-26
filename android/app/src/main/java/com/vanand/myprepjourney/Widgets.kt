package com.vanand.myprepjourney

import android.content.Context
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.glance.ColorFilter
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.Image
import androidx.glance.ImageProvider
import androidx.glance.action.ActionParameters
import androidx.glance.action.actionParametersOf
import androidx.glance.action.actionStartActivity
import androidx.glance.action.clickable
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetReceiver
import androidx.glance.appwidget.action.ActionCallback
import androidx.glance.appwidget.action.actionRunCallback
import androidx.glance.appwidget.appWidgetBackground
import androidx.glance.appwidget.cornerRadius
import androidx.glance.appwidget.lazy.LazyColumn
import androidx.glance.appwidget.lazy.items
import androidx.glance.appwidget.provideContent
import androidx.glance.background
import androidx.glance.color.ColorProvider
import androidx.glance.layout.Alignment
import androidx.glance.layout.Column
import androidx.glance.layout.Row
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.fillMaxWidth
import androidx.glance.layout.padding
import androidx.glance.layout.size
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextDecoration
import androidx.glance.text.TextStyle

// The same colours as src/index.css. Widgets follow the phone's light or dark mode.
private val CARD = ColorProvider(day = Color(0xFFFFFFFF), night = Color(0xFF18201D))
private val INK = ColorProvider(day = Color(0xFF17221D), night = Color(0xFFE7EEEB))
private val MUTED = ColorProvider(day = Color(0xFF52625A), night = Color(0xFFA3B2AB))
private val ACCENT = ColorProvider(day = Color(0xFF0F6B56), night = Color(0xFF74D2B6))

private val small = TextStyle(color = MUTED, fontSize = 13.sp)
private val open = actionStartActivity<MainActivity>()

class StreakWidget : GlanceAppWidget() {
    override suspend fun provideGlance(context: Context, id: GlanceId) {
        WidgetData.reload(context)
        provideContent {
            val state by WidgetData.state.collectAsState()
            Column(
                modifier = card().clickable(open),
                verticalAlignment = Alignment.CenterVertically,
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                if (state.snapshot == null) {
                    Text("Open Prep Journey and sign in", style = small)
                } else {
                    Text(
                        "${state.streak}",
                        style = TextStyle(color = ACCENT, fontSize = 44.sp, fontWeight = FontWeight.Bold),
                    )
                    Text(
                        "day streak",
                        style = TextStyle(color = INK, fontSize = 15.sp, fontWeight = FontWeight.Medium),
                    )
                    Text(todayLine(state.day), style = small, maxLines = 2)
                }
            }
        }
    }
}

private fun todayLine(day: Day): String {
    val left = day.needed - day.done
    return when {
        day.tasks.isEmpty() -> "Nothing planned today"
        day.counts -> "Today counts"
        else -> "$left more to count today"
    }
}

class TasksWidget : GlanceAppWidget() {
    override suspend fun provideGlance(context: Context, id: GlanceId) {
        WidgetData.reload(context)
        provideContent {
            val state by WidgetData.state.collectAsState()
            val day = state.day
            Column(modifier = card().clickable(open)) {
                Row(modifier = GlanceModifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        "Today's tasks",
                        modifier = GlanceModifier.defaultWeight(),
                        style = TextStyle(color = INK, fontSize = 16.sp, fontWeight = FontWeight.Bold),
                    )
                    if (day.tasks.isNotEmpty()) {
                        Text("${day.done} of ${day.tasks.size}", style = small.copy(color = ACCENT))
                    }
                    Image(
                        provider = ImageProvider(R.drawable.ic_refresh),
                        contentDescription = "Refresh",
                        colorFilter = ColorFilter.tint(MUTED),
                        modifier = GlanceModifier.size(48.dp).padding(14.dp)
                            .clickable(actionRunCallback<RefreshAction>()),
                    )
                }
                when {
                    state.snapshot == null -> Text("Open Prep Journey and sign in", style = small)
                    day.tasks.isEmpty() -> Text("Nothing planned for today. Tap to add tasks.", style = small)
                    else -> LazyColumn(modifier = GlanceModifier.fillMaxSize()) {
                        items(day.tasks) { TaskRow(it, it.id in day.doneIds, state.today.toString()) }
                    }
                }
            }
        }
    }
}

@Composable
private fun TaskRow(task: Task, done: Boolean, date: String) {
    Row(
        modifier = GlanceModifier.fillMaxWidth().clickable(open),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Image(
            provider = ImageProvider(if (done) R.drawable.ic_done else R.drawable.ic_open),
            contentDescription = if (done) "Mark as not done: ${task.text}" else "Mark done: ${task.text}",
            colorFilter = ColorFilter.tint(if (done) ACCENT else MUTED),
            // Large enough to tap, with the circle itself 20 dp wide.
            modifier = GlanceModifier.size(48.dp).padding(14.dp).clickable(
                actionRunCallback<MarkAction>(
                    actionParametersOf(MARK_DATE to date, MARK_TASK to task.id, MARK_DONE to !done),
                ),
            ),
        )
        Column(modifier = GlanceModifier.defaultWeight()) {
            Text(
                task.text,
                maxLines = 2,
                style = TextStyle(
                    color = if (done) MUTED else INK,
                    fontSize = 15.sp,
                    textDecoration = if (done) TextDecoration.LineThrough else TextDecoration.None,
                ),
            )
            Text(
                listOf(task.time, task.subject, "${task.minutes} min").filter { it.isNotEmpty() }.joinToString(" · "),
                style = small,
            )
        }
    }
}

private val MARK_DATE = ActionParameters.Key<String>("date")
private val MARK_TASK = ActionParameters.Key<String>("task")
private val MARK_DONE = ActionParameters.Key<Boolean>("done")

/** Shows the change at once, then saves it. */
class MarkAction : ActionCallback {
    override suspend fun onAction(context: Context, glanceId: GlanceId, parameters: ActionParameters) {
        val date = parameters[MARK_DATE] ?: return
        val taskId = parameters[MARK_TASK] ?: return
        val done = parameters[MARK_DONE] ?: return
        MarkWorker.enqueue(context, date, taskId, done)
        WidgetData.reload(context)
        val snapshot = WidgetData.state.value.snapshot ?: return
        WidgetData.save(context, snapshot.mark(date, taskId, done))
        RefreshWorker.redraw(context)
    }
}

private fun card() = GlanceModifier.fillMaxSize().appWidgetBackground().background(CARD)
    .cornerRadius(20.dp).padding(horizontal = 16.dp, vertical = 8.dp)

class RefreshAction : ActionCallback {
    override suspend fun onAction(context: Context, glanceId: GlanceId, parameters: ActionParameters) =
        RefreshWorker.refreshNow(context)
}

class StreakWidgetReceiver : GlanceAppWidgetReceiver() {
    override val glanceAppWidget = StreakWidget()

    override fun onEnabled(context: Context) {
        super.onEnabled(context)
        RefreshWorker.refreshNow(context)
    }
}

class TasksWidgetReceiver : GlanceAppWidgetReceiver() {
    override val glanceAppWidget = TasksWidget()

    override fun onEnabled(context: Context) {
        super.onEnabled(context)
        RefreshWorker.refreshNow(context)
    }
}
