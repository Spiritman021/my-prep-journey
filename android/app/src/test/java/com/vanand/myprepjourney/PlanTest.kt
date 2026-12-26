package com.vanand.myprepjourney

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDate

class PlanTest {
    private val today = LocalDate.parse("2026-03-10")
    private fun counted(vararg daysAgo: Long) = daysAgo.map { today.minusDays(it).toString() }.toSet()
    private fun task(time: String = "") =
        mapOf("text" to "DI sets", "subject" to "Quant", "minutes" to 25L, "time" to time)

    private fun day(total: Int, done: Int) =
        parseDay(mapOf("plan" to (0 until total).associate { "t$it" to task() }, "doneTaskIds" to List(done) { "t$it" }))

    @Test
    fun `a day counts from 60 percent`() {
        assertTrue(day(5, 3).counts)
        assertFalse(day(5, 2).counts)
        assertTrue(day(1, 1).counts)
        assertFalse(day(4, 2).counts)
        assertTrue(day(4, 3).counts)
        assertEquals(8, day(12, 0).needed)
        assertFalse(day(0, 0).counts)
    }

    @Test
    fun `the streak survives until today is over`() {
        assertEquals(3, currentStreak(counted(0, 1, 2), today))
        assertEquals(2, currentStreak(counted(1, 2), today))
        assertEquals(0, currentStreak(counted(2, 3), today))
        assertEquals(1, currentStreak(counted(0, 2), today))
        assertEquals(0, currentStreak(emptySet(), today))
    }

    @Test
    fun `older days are needed only while the streak is unbroken`() {
        assertTrue(needsOlderDays(counted(0, 1, 2), today, today.minusDays(2)))
        assertFalse(needsOlderDays(counted(0, 1), today, today.minusDays(2)))
        assertFalse(needsOlderDays(emptySet(), today, today.minusDays(2)))
    }

    @Test
    fun `tasks are sorted like on the website`() {
        val plan = mapOf("1" to task("06:00"), "2" to task(), "3" to task(), "4" to task("05:00"))
        assertEquals(listOf("4", "1", "2", "3"), parseDay(mapOf("plan" to plan)).tasks.map { it.id })
        val arranged = parseDay(mapOf("plan" to plan, "order" to listOf("3", "1", "gone")))
        assertEquals(listOf("3", "1", "4", "2"), arranged.tasks.map { it.id })
    }

    @Test
    fun `a finished task that was deleted does not count`() {
        val day = parseDay(mapOf("plan" to mapOf("a" to task()), "doneTaskIds" to listOf("a", "gone")))
        assertEquals(1, day.done)
    }

    @Test
    fun `marking a task changes its day and the streak`() {
        val date = today.toString()
        val before = Snapshot(counted(1), mapOf(date to day(2, 1)))
        val marked = before.mark(date, "t1", done = true)
        assertEquals(2, marked.upcoming[date]?.done)
        assertEquals(2, currentStreak(marked.counted, today))
        assertEquals(before, marked.mark(date, "t1", done = false))
        assertEquals(before, before.mark("2026-03-09", "t1", done = true))
    }

    @Test
    fun `days from the first version are empty`() {
        assertEquals(Day(), parseDay(mapOf("tasks" to listOf(mapOf("id" to "1")))))
    }
}
