package com.vanand.myprepjourney

import android.content.Context
import androidx.core.content.edit
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import java.time.LocalDate
import java.time.ZoneId

/** Days always change at midnight in India, whatever the phone is set to. */
val INDIA: ZoneId = ZoneId.of("Asia/Kolkata")

fun today(): LocalDate = LocalDate.now(INDIA)

/** What the widgets need, kept on the phone so they also work offline and after midnight. */
@Serializable
data class Snapshot(val counted: Set<String>, val upcoming: Map<String, Day>) {
    /** The same with one task marked done or not done. */
    fun mark(date: String, taskId: String, done: Boolean): Snapshot {
        val before = upcoming[date] ?: return this
        val day = before.copy(doneIds = if (done) before.doneIds + taskId else before.doneIds - taskId)
        return Snapshot(if (day.counts) counted + date else counted - date, upcoming + (date to day))
    }
}

/** [snapshot] is null when signed out. */
data class WidgetState(val snapshot: Snapshot?, val today: LocalDate) {
    val day get() = snapshot?.upcoming?.get(today.toString()) ?: Day()
    val streak get() = currentStreak(snapshot?.counted.orEmpty(), today)
}

object WidgetData {
    private const val KEY = "snapshot"

    /** Read by the widgets while they are being drawn, so they follow every change. */
    val state = MutableStateFlow(WidgetState(null, today()))

    private fun store(context: Context) = context.getSharedPreferences("widgets", Context.MODE_PRIVATE)

    fun reload(context: Context) {
        val snapshot = store(context).getString(KEY, null)
            ?.let { runCatching { Json.decodeFromString<Snapshot>(it) }.getOrNull() }
        state.value = WidgetState(snapshot, today())
    }

    fun save(context: Context, snapshot: Snapshot?) {
        store(context).edit {
            if (snapshot == null) remove(KEY) else putString(KEY, Json.encodeToString(snapshot))
        }
        reload(context)
    }
}
