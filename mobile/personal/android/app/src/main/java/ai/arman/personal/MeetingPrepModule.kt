package ai.arman.personal

import android.app.job.JobInfo
import android.app.job.JobScheduler
import android.content.ComponentName
import android.content.Context
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.*
import com.facebook.react.uimanager.ViewManager
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

internal const val PREP_JOB = 749016
internal fun meetingStore(context: Context) =
    context.getSharedPreferences("meeting-preparation", Context.MODE_PRIVATE)

class MeetingPrepModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    override fun getName() = "MeetingPrep"

    @ReactMethod
    fun enqueue(material: String, promise: Promise) {
        queue(material,null,0,promise)
    }

    @ReactMethod
    fun enqueueOccurrence(material:String,eventId:String,begin:Double,promise:Promise) {
        val event=eventId.toLongOrNull()
        if(event==null || event<=0 || !begin.isFinite() || begin<=System.currentTimeMillis()){
            promise.reject("prep_event","Select a future timed event from your calendar.")
            return
        }
        queue(material,event,begin.toLong(),promise)
    }

    private fun queue(material:String,event:Long?,begin:Long,promise:Promise) {
        try {
            val store = meetingStore(context)
            val scheduler = context.getSystemService(JobScheduler::class.java)
            val pending = store.getString("pending", null)
            var id = pending?.let { JSONObject(it).getString("id") }
            if(pending!=null && scheduler.getPendingJob(PREP_JOB)!=null){
                val active=JSONObject(pending)
                if(active.optLong("event",-1)!=(event ?: -1L) || active.optLong("begin")!=begin){
                    promise.reject("prep_busy","A different brief is being prepared. Try this event again when that brief is ready.")
                    return
                }
            }
            if (pending == null || scheduler.getPendingJob(PREP_JOB) == null) {
                id = UUID.randomUUID().toString()
                val request = JSONObject().put("id", id)
                    .put("material", JSONArray(material))
                if(event!=null)request.put("event",event).put("begin",begin)
                check(store.edit().putString("pending", request.toString()).commit())
                val job = JobInfo.Builder(PREP_JOB, ComponentName(context, MeetingPrepService::class.java))
                    .setOverrideDeadline(0).build()
                check(scheduler.schedule(job) == JobScheduler.RESULT_SUCCESS)
            }
            promise.resolve(id)
        } catch (e: Exception) {
            promise.reject("prep_schedule", "Android could not queue the meeting brief. Please try again.", e)
        }
    }

    @ReactMethod
    fun readMeetingFacts(id: String, promise: Promise) {
        val store = meetingStore(context)
        val pending = store.getString("pending", null)
        if (pending != null && JSONObject(pending).optString("id") == id) {
            promise.resolve(JSONObject().put("pending", true).put("message", "I’m still preparing that meeting brief.").toString())
            return
        }
        promise.resolve(store.getString("facts-" + id, null))
    }

    // A spoken question about a time or a room is a read, not a request to
    // prepare a briefing. Never ingest notes, enqueue work or post an alert.
    @ReactMethod
    fun inspectOccurrence(eventKey: String?, promise: Promise) {
        try {
            val now = System.currentTimeMillis()
            val anchor = eventKey?.split(':')
            val first = anchor?.get(2)?.toLong() ?: now
            val uri = android.provider.CalendarContract.Instances.CONTENT_URI.buildUpon()
            android.content.ContentUris.appendId(uri, first)
            android.content.ContentUris.appendId(uri, if (anchor == null) now + 30L*86400000 else first+1)
            val filter = "allDay=0 AND visible=1 AND deleted=0 AND " +
                "(eventStatus IS NULL OR eventStatus!=2) AND (selfAttendeeStatus IS NULL OR selfAttendeeStatus!=2) AND " +
                if (anchor == null) "begin>=?" else "event_id=? AND begin=? AND end>?"
            val args = if (anchor == null) arrayOf(now.toString()) else arrayOf(anchor[1],first.toString(),now.toString())
            val fields = arrayOf("event_id","begin","title","eventLocation","description")
            val cursor = context.contentResolver.query(uri.build(), fields, filter, args, "begin ASC, event_id ASC")
                ?: error("Calendar unavailable")
            cursor.use {
                if (!it.moveToFirst()) { promise.resolve(null); return }
                val start = it.getLong(1)
                promise.resolve(JSONObject().put("key","live:" + it.getLong(0) + ":" + start)
                    .put("title",it.getString(2)?.trim()?.take(200).orEmpty().ifEmpty { "Untitled event" })
                    .put("start",start).put("location",it.getString(3)?.trim()?.take(300).orEmpty())
                    .put("agenda",it.getString(4)?.trim()?.take(1200).orEmpty()).toString())
            }
        } catch (e:Exception) {
            promise.reject("CALENDAR_QUERY","I couldn’t read this event. Check calendar access and try again.",e)
        }
    }

    // A series ID alone cannot identify a moved instance. Exclude series,
    // exceptions and detached instances, then recheck visibility in Instances.
    @ReactMethod
    fun singleEventStart(eventId: String, promise: Promise) {
        try {
            val id = eventId.toLongOrNull()
            if (id == null || id <= 0) { promise.resolve(null); return }
            val uri = android.content.ContentUris.withAppendedId(
                android.provider.CalendarContract.Events.CONTENT_URI, id)
            val selection = "deleted=0 AND allDay=0 AND original_id IS NULL AND original_sync_id IS NULL " +
                "AND originalInstanceTime IS NULL AND (rrule IS NULL OR rrule='') AND (rdate IS NULL OR rdate='')"
            val start = context.contentResolver.query(uri, arrayOf("dtstart"), selection, null, null)?.use {
                if (it.count == 1 && it.moveToFirst() && !it.isNull(0)) it.getLong(0) else null
            }
            promise.resolve(start?.toDouble())
        } catch (error: Exception) {
            promise.reject("CALENDAR_QUERY", "I couldn’t check the new meeting time.", error)
        }
    }

    @ReactMethod
    fun verifiedMeeting(id:String,p:Promise){
        try{
            val facts=if(id.startsWith("live:")) {
                val parts=id.split(':')
                JSONObject().put("eventId",parts[1].toLong()).put("beginMillis",parts[2].toLong())
            } else JSONObject(meetingStore(context).getString("facts-"+id,null) ?: error("No meeting brief"))
            val begin=facts.getLong("beginMillis");val event=facts.getLong("eventId")
            val instances=android.provider.CalendarContract.Instances.CONTENT_URI.buildUpon()
            android.content.ContentUris.appendId(instances,begin)
            android.content.ContentUris.appendId(instances,begin+1)
            val filter="event_id=? AND begin=? AND visible=1 AND deleted=0 AND (eventStatus IS NULL OR eventStatus!=2) AND (selfAttendeeStatus IS NULL OR selfAttendeeStatus!=2)"
            val title=context.contentResolver.query(instances.build(),arrayOf("title"),filter,arrayOf(event.toString(),begin.toString()),null)?.use {
                if(it.moveToFirst())it.getString(0) ?: "Untitled event" else null
            } ?: error("Event moved or unavailable")
            p.resolve(JSONObject().put("id",event).put("title",title).put("start",begin).toString())
        }catch(e:Exception){p.reject("MEETING_CHANGED","I couldn’t verify that meeting. Ask for a fresh meeting brief.",e)}
    }
    @ReactMethod
    fun briefSnapshot(id: String?, promise: Promise) {
        try {
            val entries = meetingStore(context).all
            val pending = (entries["pending"] as? String)?.let { JSONObject(it).getString("id") }
            val wanted = id ?: pending ?: entries["latest"] as? String
            val text = entries["brief-" + wanted] as? String
            val facts = (entries["facts-" + wanted] as? String)?.let { JSONObject(it) }
            promise.resolve(JSONObject().apply {
                put("id", wanted ?: JSONObject.NULL)
                put("text", text ?: if (pending != null && pending == wanted) "I’m still preparing your meeting brief." else "There is no saved brief for this meeting.")
                put("hasEvent", facts?.has("eventId") == true)
            }.toString())
        } catch (error: Exception) {
            promise.reject("BRIEF_READ", "Could not open the saved meeting brief.", error)
        }
    }

    @ReactMethod
    fun readBrief(id: String?, promise: Promise) {
        val store = meetingStore(context)
        if (id == null && store.contains("pending") &&
            context.getSystemService(JobScheduler::class.java).getPendingJob(PREP_JOB) != null) {
            promise.resolve("I’m still preparing your meeting brief.")
            return
        }
        val wanted = id ?: store.getString("latest", null)
        promise.resolve(wanted?.let { store.getString("brief-" + it, null) })
    }
}

class MeetingPrepPackage : ReactPackage {
    override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> =
        listOf(MeetingPrepModule(context), OnDeviceModule(context), DeviceApps(context), ScheduleWorkbook(context), NewsModule(context), MailAuthorization(context), MailWork(context), AssistantSpeech(context), NotesFile(context))
    override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> = listOf(CompanionManager(), ArmanStageManager(), RibbonFilmManager())
}
