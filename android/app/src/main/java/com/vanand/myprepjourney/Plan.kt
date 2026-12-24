package com.vanand.myprepjourney

import kotlinx.serialization.Serializable
import java.time.LocalDate

/*
 * The timetable and streak rules, the same as in src/lib/plan.ts and src/lib/streaks.ts.
 * Change them in both places.
 */

@Serializable
data class Task(val id: String, val text: String, val subject: String, val minutes: Long, val time: String)

@Serializable
data class Day(val tasks: List<Task> = emptyList(), val doneIds: Set<String> = emptySet()) {
    val done get() = tasks.count { it.id in doneIds }

    /** Tasks that must be done for the day to count: 60%, rounded up. */
    val needed get() = (tasks.size * 3 + 4) / 5
    val counts get() = tasks.isNotEmpty() && done >= needed
}

/** Reads one users/{uid}/days/{date} document. */
fun parseDay(data: Map<String, Any?>): Day {
    val plan = data["plan"] as? Map<*, *> ?: emptyMap<Any, Any>()
    val order = (data["order"] as? List<*>).orEmpty()
    val tasks = plan.mapNotNull { (id, value) ->
        val task = value as? Map<*, *> ?: return@mapNotNull null
        Task(
            id = id as String,
            text = task["text"] as? String ?: "",
            subject = task["subject"] as? String ?: "",
            minutes = (task["minutes"] as? Number)?.toLong() ?: 0,
            time = task["time"] as? String ?: "",
        )
    }
    return Day(
        // Tasks arranged by hand first, then by start time, then in the order added.
        tasks = tasks.sortedWith(
            compareBy(
                { order.indexOf(it.id).let { i -> if (i == -1) order.size else i } },
                { it.time.ifEmpty { "~" } },
                { it.id },
            ),
        ),
        doneIds = (data["doneTaskIds"] as? List<*>).orEmpty().filterIsInstance<String>().toSet(),
    )
}

/** Days in a row that count. Today cannot break the streak before it is over. */
fun currentStreak(counted: Set<String>, today: LocalDate): Int {
    var day = if (today.toString() in counted) today else today.minusDays(1)
    var length = 0
    while (day.toString() in counted) {
        length++
        day = day.minusDays(1)
    }
    return length
}

/** True when the streak reaches the oldest loaded day, so it may go back further. */
fun needsOlderDays(counted: Set<String>, today: LocalDate, loadedFrom: LocalDate): Boolean {
    val end = if (today.toString() in counted) today else today.minusDays(1)
    val length = currentStreak(counted, today)
    return length > 0 && end.minusDays(length - 1L) <= loadedFrom
}
