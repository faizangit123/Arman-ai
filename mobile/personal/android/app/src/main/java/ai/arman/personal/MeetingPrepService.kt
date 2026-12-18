package ai.arman.personal

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.job.JobParameters
import android.app.job.JobService
import android.content.ContentUris
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.CalendarContract.Instances
import androidx.core.app.NotificationCompat
import org.json.JSONArray
import org.json.JSONObject
import java.text.DateFormat
import java.util.Date
import java.util.concurrent.Executors
import java.util.concurrent.Future
import java.util.concurrent.TimeUnit

// Android can run this short local job after the React activity is backgrounded.
class MeetingPrepService : JobService() {
    private val executor = Executors.newSingleThreadExecutor()
    private val main = Handler(Looper.getMainLooper())
    private var current: JobParameters? = null
    private var work: Future<*>? = null

    override fun onStartJob(params: JobParameters): Boolean {
        val raw = meetingStore(this).getString("pending", null) ?: return false
        current = params
        work = executor.submit {
            val request = JSONObject(raw)
            val facts = JSONObject()
            val brief = try {
                nextMeeting(request, facts)
            } catch (e: SecurityException) {
                "Calendar access was turned off. Allow calendar access and ask me to prepare again."
            } catch (e: Exception) {
                "I couldn’t read your phone calendar. Check that it is available, then ask me again."
            }
            main.post {
                if (current === params) {
                    val store = meetingStore(this)
                    val id = request.getString("id")
                    // Check ownership before publishing in case a newer request replaced this one.
                    if (store.getString("pending", null) == raw) {
                        val history = JSONArray(store.getString("history", "[]"))
                        val edit = store.edit()
                        if (history.length() >= 20) {
                            val oldest = history.remove(0)
                            edit.remove("brief-" + oldest).remove("facts-" + oldest)
                        }
                        history.put(id)
                        val saved = edit.putString("history", history.toString()).putString("brief-" + id, brief)
                            .putString("facts-" + id, facts.put("message", brief).toString())
                            .putString("latest", id).remove("pending").commit()
                        if (saved) postNotification(id)
                        jobFinished(params, !saved)
                    } else jobFinished(params, false)
                    current = null
                }
            }
        }
        return true
    }

    override fun onStopJob(params: JobParameters): Boolean {
        current = null
        work?.cancel(true)
        return true
    }

    override fun onDestroy() {
        executor.shutdownNow()
        super.onDestroy()
    }

    private fun nextMeeting(request: JSONObject, facts: JSONObject): String {
        val material=request.getJSONArray("material")
        val selected=request.has("event")
        val now = System.currentTimeMillis()
        val uri = Instances.CONTENT_URI.buildUpon()
        val first=if(selected)request.getLong("begin") else now
        ContentUris.appendId(uri, first)
        ContentUris.appendId(uri, if(selected)first+1 else now + TimeUnit.DAYS.toMillis(30))
        val fields = arrayOf(Instances.TITLE, Instances.BEGIN, Instances.END, Instances.EVENT_LOCATION, Instances.DESCRIPTION, Instances.EVENT_ID)
        val selection = "begin >= ? AND allDay=0 AND visible=1 AND deleted=0 AND " +
            "(eventStatus IS NULL OR eventStatus != 2) AND (selfAttendeeStatus IS NULL OR selfAttendeeStatus != 2)"
        val filter=if(selected)"$selection AND event_id=? AND begin=?" else selection
        val parameters=if(selected)arrayOf(now.toString(),request.getLong("event").toString(),first.toString()) else arrayOf(now.toString())
        val cursor = contentResolver.query(uri.build(), fields, filter, parameters, "begin ASC, event_id ASC")
            ?: throw IllegalStateException("Calendar provider unavailable")
        cursor.use {
            if (!it.moveToFirst()) return if(selected)"That occurrence changed or is no longer upcoming on your visible calendars. Open My day to choose it again." else "You have no upcoming timed events on your visible phone calendars in the next 30 days."
            val title = it.getString(0)?.trim()?.take(200).orEmpty().ifEmpty { "Untitled event" }
            val begin = it.getLong(1)
            val end = it.getLong(2)
            val location = it.getString(3)?.trim()?.take(300).orEmpty()
            val agenda = it.getString(4)?.trim()?.take(1200).orEmpty()
            val words = Regex("""[\p{L}\p{N}]{3,}""").findAll(title.lowercase()).map { m -> m.value }
                .filterNot { w -> w in setOf("the","with","for","and","meeting","call","weekly","sync","review","event") }.toSet()
            val relevant = (0 until material.length()).map { index ->
                val item = material.getJSONObject(index)
                val tokens = Regex("""[\p{L}\p{N}]{3,}""").findAll((item.getString("label") + " " + item.getString("text")).lowercase())
                    .map { m -> m.value }.toSet()
                Pair(words.intersect(tokens).size, item)
            }.filter { pair -> pair.first > 0 }.sortedByDescending { pair -> pair.first }.take(3)
            val date = DateFormat.getDateTimeInstance(DateFormat.MEDIUM, DateFormat.SHORT)
            val time = DateFormat.getTimeInstance(DateFormat.SHORT)
            facts.put("eventId",it.getLong(5)).put("beginMillis",begin).put("title",title)
            facts.put("location", location).put("start", date.format(Date(begin))).put("agenda", agenda)
            return buildString {
                append(title).append("\n").append(date.format(Date(begin)))
                if (end > begin) append(" – ").append(date.format(Date(end)))
                if (location.isNotEmpty()) append("\nWhere: ").append(location)
                if (agenda.isNotEmpty()) append("\n\nCalendar agenda\n").append(agenda)
                if (relevant.isNotEmpty()) {
                    append("\n\nRelated notes and files")
                    for ((_, item) in relevant) append("\n").append(item.getString("label")).append(" · ").append(item.getString("text").take(350))
                }
                append("\n\nSuggested prep\n")
                if (begin - now > TimeUnit.MINUTES.toMillis(15)) {
                    append("At ").append(time.format(Date(begin - TimeUnit.MINUTES.toMillis(15)))).append(", ")
                } else append("Before it starts, ")
                append(if (agenda.isEmpty()) "write down one outcome you want from this meeting." else "review the agenda and write down one question to resolve.")
            }
        }
    }

    private fun postNotification(id: String) {
        val manager = getSystemService(NotificationManager::class.java)
        if (!manager.areNotificationsEnabled()) return
        if (Build.VERSION.SDK_INT >= 26) {
            manager.createNotificationChannel(NotificationChannel("meeting-prep", "Meeting preparation", NotificationManager.IMPORTANCE_DEFAULT))
        }
        val intent = Intent(this, MainActivity::class.java).setAction(Intent.ACTION_VIEW)
            .setData(Uri.parse("arman://meeting/" + id))
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        val open = PendingIntent.getActivity(this, 0, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val notification = NotificationCompat.Builder(this, "meeting-prep")
            .setColor(getColor(R.color.arman_coral))
            .setSmallIcon(R.drawable.arman_notification).setContentTitle("Meeting preparation")
            .setContentText("Tap to read your calendar update.").setAutoCancel(true)
            .setVisibility(Notification.VISIBILITY_PRIVATE).setContentIntent(open).build()
        try { manager.notify(id, 1, notification) } catch (_: SecurityException) {
            // A revoked notification permission still leaves the saved brief available in the app.
        }
    }
}
