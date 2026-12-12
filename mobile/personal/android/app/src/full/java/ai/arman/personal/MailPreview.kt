package ai.arman.personal

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.RemoteInput
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import androidx.core.app.NotificationCompat
import java.security.MessageDigest
import java.util.Calendar
import org.json.JSONObject
import org.json.JSONArray

class MailAlerts : NotificationListenerService() {
    companion object {
        @Volatile var connected: MailAlerts? = null
            private set
    }
    override fun onListenerConnected() { connected = this }
    override fun onListenerDisconnected() { connected = null }
    override fun onDestroy() { if (connected === this) connected = null; super.onDestroy() }
    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        if(sbn==null || !MailPreview.monitoring(this) || !MailPreview.supports(sbn)) return
        val manager=getSystemService(NotificationManager::class.java)
        val prefs=getSharedPreferences("priority-alerts",Context.MODE_PRIVATE)
        if(!MailPreview.selected(this,sbn))return
        val local=Calendar.getInstance()
        val time=String.format(java.util.Locale.ROOT,"%02d:%02d",local.get(Calendar.HOUR_OF_DAY),local.get(Calendar.MINUTE))
        val period=prefs.getString("quiet","21:00-08:00") ?: "21:00-08:00"
        val start=period.take(5);val end=period.takeLast(5)
        val quiet=if(start>end) time>=start || time<end else time>=start && time<end
        if(quiet || manager.currentInterruptionFilter != NotificationManager.INTERRUPTION_FILTER_ALL)return
        val title=MailPreview.title(sbn)
        val body=MailPreview.content(sbn)
        if(!MailPreview.needsAttention(sbn))return
        val digest=MailPreview.hash(sbn.packageName+"|"+title+"|"+body)
        val now=System.currentTimeMillis()
        if(now-prefs.getLong(digest,0)<86400000 || now-prefs.getLong("last",0)<120000)return
        if(Build.VERSION.SDK_INT>=26)manager.createNotificationChannel(NotificationChannel("priority-attention","Important communications",NotificationManager.IMPORTANCE_DEFAULT))
        val launch=packageManager.getLaunchIntentForPackage(packageName) ?: return
        val alert=NotificationCompat.Builder(this,"priority-attention")
            .setSmallIcon(R.drawable.arman_notification).setContentTitle("A message may need your attention")
            .setContentText("Open Arman and ask for your important messages.")
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE).setOnlyAlertOnce(true).setAutoCancel(true)
            .setContentIntent(PendingIntent.getActivity(this,23,launch,PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)).build()
        try {
            if(!manager.areNotificationsEnabled())return
            manager.notify(749018,alert)
            prefs.edit().also { edit ->
                prefs.all.forEach { (key,value) -> if(value is Long && now-value>86400000)edit.remove(key) }
                edit.putLong("last",now).putLong(digest,now).apply()
            }
        } catch (_: SecurityException) { /* Android notification permission was revoked. */ }
    }
    fun summaries(): List<String> = activeNotifications.orEmpty().asSequence()
        .filter { it.packageName in mailPackages && MailPreview.selected(this,it) && it.notification.flags and Notification.FLAG_GROUP_SUMMARY == 0 }
        .sortedByDescending { it.postTime }.mapNotNull {
            it.notification.extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()?.trim()?.take(140)
        }.filter { it.isNotEmpty() }.take(5).toList()
}

internal object MailPreview {
    const val supported = true
    val enabled get() = MailAlerts.connected != null
    fun summaries() = MailAlerts.connected?.summaries()
    private val whatsapp=setOf("com.whatsapp","com.whatsapp.w4b")
    private val sms=setOf("com.google.android.apps.messaging","com.android.mms","com.samsung.android.messaging")
    private val calendars=setOf("com.google.android.calendar","com.android.calendar","com.samsung.android.calendar")
    private val dialers=setOf("com.google.android.dialer","com.android.dialer","com.samsung.android.dialer")
    fun source(s:StatusBarNotification)=when(s.packageName){
        in whatsapp->"whatsapp";in sms->"sms";in calendars->"calendar";in dialers->"calls"
        "com.google.android.youtube"->"youtube";in mailPackages->"email";else->"app."+s.packageName
    }
    fun selected(ctx:Context,s:StatusBarNotification):Boolean{
        val channel=source(s)
        return ctx.getSharedPreferences("priority-alerts",Context.MODE_PRIVATE)
            .getBoolean("source."+channel,channel in setOf("email","sms","whatsapp"))
    }
    fun monitoring(ctx:Context)=ctx.getSharedPreferences("priority-alerts",Context.MODE_PRIVATE).getBoolean("enabled",false)
    fun supports(s:StatusBarNotification)=s.notification.flags and Notification.FLAG_GROUP_SUMMARY==0 &&
        (s.packageName in mailPackages || s.packageName in whatsapp || s.packageName in sms ||
         s.packageName in calendars || s.packageName=="com.google.android.youtube" ||
         s.packageName in dialers && (s.notification.category=="missed_call" || important(title(s))) ||
         (s.packageName!=MailAlerts.connected?.packageName && MailAlerts.connected?.let { selected(it,s) }==true && source(s).startsWith("app.")))
    fun title(s:StatusBarNotification)=s.notification.extras.getCharSequence(Notification.EXTRA_TITLE)?.toString().orEmpty().trim().take(140)
    fun content(s:StatusBarNotification):String {
        val extras=s.notification.extras
        val latest=androidx.core.app.NotificationCompat.MessagingStyle
            .extractMessagingStyleFromNotification(s.notification)?.messages?.lastOrNull()?.text
        return listOf(latest,extras.getCharSequence(Notification.EXTRA_BIG_TEXT),extras.getCharSequence(Notification.EXTRA_TEXT),
            extras.getCharSequenceArray(Notification.EXTRA_TEXT_LINES)?.joinToString(" "))
            .mapNotNull { it?.toString()?.trim()?.takeIf(String::isNotEmpty) }
            .firstOrNull { !it.equals("Sensitive notification content hidden", ignoreCase=true) }.orEmpty().take(1000)
    }
    private val priority=Regex("\\b(?:deadline|urgent|interview|confirm|due today|by \\d{1,2}|missed call)\\b",RegexOption.IGNORE_CASE)
    fun important(text:String)=priority.containsMatchIn(text)
    fun hash(s:String)=MessageDigest.getInstance("SHA-256").digest(s.toByteArray()).joinToString(""){ "%02x".format(it) }
    private fun active():List<StatusBarNotification>{
        val listener=checkNotNull(MailAlerts.connected){"Enable notification access in Connections first."}
        return listener.activeNotifications.orEmpty().filter { selected(listener,it) && supports(it) }.sortedByDescending { it.postTime }
    }
    private fun key(s:StatusBarNotification)=hash(s.key+"|"+s.postTime+"|"+title(s)+"|"+content(s))
    private fun replyAction(s:StatusBarNotification)=s.notification.actions.orEmpty().firstOrNull { action ->
        action.remoteInputs.orEmpty().any { it.allowFreeFormInput } &&
        (Build.VERSION.SDK_INT<28 || action.semanticAction==Notification.Action.SEMANTIC_ACTION_REPLY ||
            action.semanticAction==Notification.Action.SEMANTIC_ACTION_NONE && action.title.toString().equals("Reply",true))
    }
    fun needsAttention(s:StatusBarNotification)=important(title(s)+" "+content(s)) ||
        s.notification.category=="missed_call" || source(s) in setOf("calendar","youtube")
    fun selectable():List<String>{
        return MailAlerts.connected?.activeNotifications.orEmpty().filter {
            it.packageName!=MailAlerts.connected?.packageName && source(it).startsWith("app.")
        }.map { it.packageName }.distinct().sorted()
    }
    fun diagnostic():String{
        return try {
            val items=active()
            val readable=items.count { content(it).isNotBlank() }
            "${items.size} supported active alerts, ${readable} with preview text."
        } catch(_:Exception){"Android has not made the current alerts available."}
    }
    fun messages(priorityOnly:Boolean=true):String {
        val alerts=active()
        val service=checkNotNull(MailAlerts.connected)
        val entries=alerts.filter { selected(service,it) && (!priorityOnly || needsAttention(it)) }.take(8).map { s ->
            val label=when(source(s)){"whatsapp"->"WhatsApp";"sms"->"SMS";"calendar"->"Calendar";"calls"->"Missed call";"youtube"->"YouTube";"email"->"Email";else->s.packageName}
            label+" preview · "+title(s)+"\n"+content(s).take(220).ifBlank { "Android did not share the message text." }
        }
        return entries.joinToString("\n\n").ifEmpty {
            if(alerts.isEmpty()) "No active alerts from supported mail or messaging apps are visible to Arman."
            else "No priority words in the available previews from "+alerts.size+" active alerts."
        }
    }
    fun replyTarget():String {
        val latest=active().firstOrNull { it.packageName in whatsapp } ?: error("There is no active WhatsApp notification.")
        val title=title(latest)
        check(title.isNotBlank() && replyAction(latest)!=null){"The latest WhatsApp notification has no identifiable conversation with a reply action."}
        return JSONObject().put("name",title).put("key",key(latest)).toString()
    }
    fun whatsAppPreviews():String{
        val list=JSONArray()
        active().filter { it.packageName in whatsapp }.take(8).forEach { alert ->
            val name=title(alert)
            list.put(JSONObject().put("name",name.ifBlank { "Unknown conversation" }).put("key",key(alert))
                .put("body",content(alert).take(300)).put("important",needsAttention(alert))
                .put("reply",name.isNotBlank() && replyAction(alert)!=null))
        }
        return list.toString()
    }
    fun reply(id:String,body:String):String{
        require(body.isNotBlank() && body.length<=4000)
        val s=active().firstOrNull { it.packageName in whatsapp && key(it)==id } ?: error("The notification changed. Review the latest conversation again.")
        val action=replyAction(s) ?: error("WhatsApp no longer offers a reply action.")
        val inputs=action.remoteInputs.filter { it.allowFreeFormInput }.toTypedArray()
        val intent=Intent()
        RemoteInput.addResultsToIntent(inputs,intent,Bundle().apply { putCharSequence(inputs.first().resultKey,body) })
        action.actionIntent.send(checkNotNull(MailAlerts.connected),0,intent)
        return "Submitted the reply to WhatsApp through its notification. Delivery is unconfirmed."
    }
}
