package ai.arman.personal

import android.content.ContentResolver
import android.content.ContentUris
import android.provider.CalendarContract.Attendees
import android.provider.CalendarContract.Events
import android.provider.CalendarContract.Instances
import com.facebook.react.bridge.Arguments
import org.json.JSONArray
import java.security.MessageDigest
import java.util.Calendar
import java.util.TimeZone

internal data class CalendarConflicts(val signature: String, val description: String) {
    fun response() = Arguments.createMap().apply {
        putString("signature", signature)
        putString("description", description)
    }
}

// Android stores an all-day event’s civil dates at midnight UTC.
internal fun localMidnight(utcMillis: Long): Long {
    val utc = Calendar.getInstance(TimeZone.getTimeZone("UTC")).apply { timeInMillis = utcMillis }
    return Calendar.getInstance().apply {
        clear()
        set(utc.get(Calendar.YEAR), utc.get(Calendar.MONTH), utc.get(Calendar.DAY_OF_MONTH))
    }.timeInMillis
}

internal fun calendarConflicts(resolver: ContentResolver, calendar: Long, title: String, start: Long, end: Long): CalendarConflicts {
    val day = 86400000L
    val range = Instances.CONTENT_URI.buildUpon().apply {
        ContentUris.appendId(this, start - day)
        ContentUris.appendId(this, end + day)
    }.build()
    val fields = arrayOf(Instances.EVENT_ID, Instances.CALENDAR_ID, Instances.TITLE, Instances.BEGIN, Instances.END,
        Instances.ALL_DAY, Instances.AVAILABILITY, Instances.STATUS, Instances.SELF_ATTENDEE_STATUS)
    val digest = MessageDigest.getInstance("SHA-256")
    val names = mutableListOf<String>()
    var count = 0
    val cursor = resolver.query(range, fields, "${Instances.VISIBLE}=1", null, "${Instances.BEGIN}, ${Instances.EVENT_ID}")
        ?: error("Android could not check calendar availability.")
    cursor.use { rows ->
        while (rows.moveToNext()) {
            if (rows.getInt(6) == Events.AVAILABILITY_FREE || rows.getInt(7) == Events.STATUS_CANCELED ||
                rows.getInt(8) == Attendees.ATTENDEE_STATUS_DECLINED) continue
            val name = rows.getString(2).orEmpty()
            val allDay = rows.getInt(5) != 0
            val begin = if (allDay) localMidnight(rows.getLong(3)) else rows.getLong(3)
            val finish = if (allDay) localMidnight(rows.getLong(4)) else rows.getLong(4)
            if (begin >= end || finish <= start) continue
            if (rows.getLong(1) == calendar && name == title && begin == start && finish == end) continue
            val record = JSONArray().put(rows.getLong(0)).put(name).put(begin).put(finish)
            digest.update(record.toString().toByteArray(Charsets.UTF_8))
            if (count < 3) names.add(name.take(100).ifBlank { "Busy event" })
            count++
        }
    }
    if (count == 0) return CalendarConflicts("", "")
    val signature = android.util.Base64.encodeToString(digest.digest(), android.util.Base64.NO_WRAP)
    val extra = if (count > names.size) " and ${count - names.size} more" else ""
    return CalendarConflicts(signature, names.joinToString(", ") + extra)
}
