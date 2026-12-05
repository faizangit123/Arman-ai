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
        try {
            val store = meetingStore(context)
            val scheduler = context.getSystemService(JobScheduler::class.java)
            val pending = store.getString("pending", null)
            var id = pending?.let { JSONObject(it).getString("id") }
            if (pending == null || scheduler.getPendingJob(PREP_JOB) == null) {
                id = UUID.randomUUID().toString()
                val request = JSONObject().put("id", id)
                    .put("material", JSONArray(material))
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
            promise.resolve(JSONObject().put("message", "I’m still preparing that meeting brief.").toString())
            return
        }
        promise.resolve(store.getString("facts-" + id, null))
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
        listOf(MeetingPrepModule(context), OnDeviceModule(context), DeviceApps(context), ScheduleWorkbook(context), NewsModule(context))
    override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> = emptyList()
}
