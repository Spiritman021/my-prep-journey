package com.vanand.myprepjourney

import android.content.Context
import androidx.work.BackoffPolicy
import androidx.work.CoroutineWorker
import androidx.work.ExistingWorkPolicy
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import androidx.work.workDataOf
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.DocumentReference
import com.google.firebase.firestore.FieldPath
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FirebaseFirestoreException
import com.google.firebase.firestore.FirebaseFirestoreException.Code
import com.google.firebase.firestore.SetOptions
import com.google.firebase.firestore.Source
import kotlinx.coroutines.tasks.await
import java.time.Duration

private const val UID = "uid"
private const val DAY = "day"
private const val TASK = "task"
private const val DONE = "done"

/** Saves a task marked in the widget, the same way as `setTaskDone` in src/data/plan.ts. */
class MarkWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {

    override suspend fun doWork(): Result {
        val uid = inputData.getString(UID) ?: return Result.failure()
        val day = inputData.getString(DAY) ?: return Result.failure()
        val taskId = inputData.getString(TASK) ?: return Result.failure()
        // Someone else may have signed in since the tap.
        if (FirebaseAuth.getInstance().currentUser?.uid != uid) return Result.success()
        try {
            save(uid, day, taskId, inputData.getBoolean(DONE, false))
        } catch (e: FirebaseFirestoreException) {
            // Anything else was refused for good, and the refresh then shows what is really saved.
            val temporary = e.code == Code.UNAVAILABLE || e.code == Code.DEADLINE_EXCEEDED || e.code == Code.ABORTED
            if (temporary) return Result.retry()
        }
        RefreshWorker.refreshNow(applicationContext)
        return Result.success()
    }

    private suspend fun save(uid: String, day: String, taskId: String, done: Boolean) {
        val user = FirebaseFirestore.getInstance().collection("users").document(uid)
        val days = user.collection("days")
        val change = if (done) FieldValue.arrayUnion(taskId) else FieldValue.arrayRemove(taskId)
        days.document(day).set(mapOf("doneTaskIds" to change), SetOptions.merge()).await()

        // The mini goal still counts a task that stays done on another day.
        if (!done) {
            val doneOn = days.whereArrayContains("doneTaskIds", taskId).get(Source.SERVER).await()
            if (doneOn.documents.any { it.id != day }) return
        }
        val inGoal = FieldPath.of("tasks", taskId)
        for (goal in user.collection("goals").get(Source.SERVER).await()) {
            if (goal.get(inGoal) != null) markInGoal(goal.reference, inGoal, done)
        }
    }

    private suspend fun markInGoal(goal: DocumentReference, task: FieldPath, done: Boolean) {
        try {
            goal.update(task, done).await()
        } catch (e: FirebaseFirestoreException) {
            // The mini goal was deleted meanwhile.
            if (e.code != Code.NOT_FOUND && e.code != Code.PERMISSION_DENIED) throw e
        }
    }

    companion object {
        /** Saved at once, or as soon as there is a connection. The last tap on a task wins. */
        fun enqueue(context: Context, day: String, taskId: String, done: Boolean) {
            val uid = FirebaseAuth.getInstance().currentUser?.uid ?: return
            WorkManager.getInstance(context).enqueueUniqueWork(
                "mark/$day/$taskId",
                ExistingWorkPolicy.REPLACE,
                OneTimeWorkRequestBuilder<MarkWorker>()
                    .setConstraints(RefreshWorker.online)
                    .setBackoffCriteria(BackoffPolicy.LINEAR, Duration.ofSeconds(30))
                    .setInputData(workDataOf(UID to uid, DAY to day, TASK to taskId, DONE to done))
                    .build(),
            )
        }
    }
}
