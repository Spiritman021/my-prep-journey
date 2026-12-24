package com.vanand.myprepjourney

import android.content.Context
import androidx.glance.appwidget.updateAll
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FieldPath
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FirebaseFirestoreException
import com.google.firebase.firestore.Source
import kotlinx.coroutines.tasks.await
import java.time.Duration
import java.time.LocalDate
import java.time.ZonedDateTime

private const val CHUNK_DAYS = 30L
private const val DAYS_AHEAD = 7L

/** Loads the timetable and redraws the widgets. */
class RefreshWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {

    override suspend fun doWork(): Result {
        val context = applicationContext
        // First with what is saved: after midnight that is already enough to show the new day.
        redraw(context)
        scheduleMidnight(context)

        val uid = FirebaseAuth.getInstance().currentUser?.uid
        if (uid == null) {
            WidgetData.save(context, null)
            redraw(context)
            return Result.success()
        }
        return try {
            val snapshot = load(uid, today())
            // The user may have signed out while this was loading.
            if (FirebaseAuth.getInstance().currentUser?.uid == uid) WidgetData.save(context, snapshot)
            redraw(context)
            Result.success()
        } catch (e: FirebaseFirestoreException) {
            if (runAttemptCount < 3) Result.retry() else Result.success()
        }
    }

    private suspend fun load(uid: String, today: LocalDate): Snapshot {
        var from = today.minusDays(CHUNK_DAYS)
        val days = fetch(uid, from, today.plusDays(DAYS_AHEAD)).toMutableMap()
        fun counted() = days.filterValues { it.counts }.keys.toSet()
        while (needsOlderDays(counted(), today, from)) {
            val older = from.minusDays(CHUNK_DAYS)
            days += fetch(uid, older, from.minusDays(1))
            from = older
        }
        return Snapshot(counted(), days.filterKeys { it >= today.toString() })
    }

    private suspend fun fetch(uid: String, from: LocalDate, to: LocalDate): Map<String, Day> =
        FirebaseFirestore.getInstance().collection("users").document(uid).collection("days")
            .whereGreaterThanOrEqualTo(FieldPath.documentId(), from.toString())
            .whereLessThanOrEqualTo(FieldPath.documentId(), to.toString())
            .get(Source.SERVER).await()
            .documents.associate { it.id to parseDay(it.data.orEmpty()) }

    companion object {
        private val online = Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()

        suspend fun redraw(context: Context) {
            WidgetData.reload(context)
            StreakWidget().updateAll(context)
            TasksWidget().updateAll(context)
        }

        /** [wait] gives the page time to send its last change first. */
        fun refreshNow(context: Context, wait: Duration = Duration.ZERO) {
            WorkManager.getInstance(context).enqueueUniqueWork(
                "refresh",
                ExistingWorkPolicy.REPLACE,
                OneTimeWorkRequestBuilder<RefreshWorker>().setConstraints(online).setInitialDelay(wait).build(),
            )
        }

        /** Picks up changes made on another device. */
        fun refreshRegularly(context: Context) {
            WorkManager.getInstance(context).enqueueUniquePeriodicWork(
                "refresh-regularly",
                ExistingPeriodicWorkPolicy.KEEP,
                PeriodicWorkRequestBuilder<RefreshWorker>(Duration.ofMinutes(30)).setConstraints(online).build(),
            )
        }

        /** No connection is needed to move on to the next day. */
        fun scheduleMidnight(
            context: Context,
            policy: ExistingWorkPolicy = ExistingWorkPolicy.REPLACE,
        ) {
            val now = ZonedDateTime.now(INDIA)
            val midnight = now.toLocalDate().plusDays(1).atStartOfDay(INDIA).plusSeconds(5)
            WorkManager.getInstance(context).enqueueUniqueWork(
                "midnight",
                policy,
                OneTimeWorkRequestBuilder<MidnightWorker>().setInitialDelay(Duration.between(now, midnight)).build(),
            )
        }
    }
}

/** Shows the new day, then loads it. */
class MidnightWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {
    override suspend fun doWork(): Result {
        RefreshWorker.redraw(applicationContext)
        RefreshWorker.refreshNow(applicationContext)
        // Appended: replacing it would cancel this work while it is running.
        RefreshWorker.scheduleMidnight(applicationContext, ExistingWorkPolicy.APPEND_OR_REPLACE)
        return Result.success()
    }
}
