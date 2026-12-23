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

/** Immutable, explicit notification action. A stale notification cannot stop
 * a newly authorized rule. No recipient or message travels in this intent. */
class StopOneReply : android.content.BroadcastReceiver() {
    override fun onReceive(context:Context,intent:Intent) {
        MailPreview.stopFromNotification(intent.getStringExtra("instance"))
    }
}

class MailAlerts : NotificationListenerService() {
    companion object {
        @Volatile var connected: MailAlerts? = null
            private set
    }
    override fun onListenerConnected() {
        connected = this
        MailPreview.restoreStatus(this)
    }
    override fun onListenerDisconnected() { MailPreview.clearRule(); connected = null }
    override fun onDestroy() { if (connected === this) { MailPreview.clearRule(); connected = null }; super.onDestroy() }
    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        if(sbn!=null)runCatching{MailPreview.incoming(this,sbn)}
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
            .setColor(getColor(R.color.arman_coral))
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
    fun previewRows(priorityOnly:Boolean):String {
        val alerts=active()
        val service=checkNotNull(MailAlerts.connected)
        val rows=JSONArray()
        alerts.filter { selected(service,it) && (!priorityOnly || needsAttention(it)) }.take(8).forEach {
            rows.put(JSONObject().put("source",source(it)).put("title",title(it).take(140)).put("body",content(it).take(220)))
        }
        return rows.toString()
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
    // One rule in memory, bound to a single visible WhatsApp direct conversation.
    private val once = OneReply({android.os.SystemClock.elapsedRealtime()}, System::currentTimeMillis)
    private fun privateScreen(ctx:Context):Boolean {
        val lock=ctx.getSystemService(android.app.KeyguardManager::class.java)
        return lock.isDeviceLocked || lock.isKeyguardLocked ||
            !ctx.getSystemService(android.os.PowerManager::class.java).isInteractive
    }
    private fun journal(ctx:Context)=ctx.getSharedPreferences("one-reply-status",Context.MODE_PRIVATE)
    private fun persist(ctx:Context,outcome:OneReply.Outcome)=
        journal(ctx).edit().putString("last",outcome.name).commit()
    private fun previous(ctx:Context?)=ctx?.let{service->
        val code=journal(service).getString("last",null)
        OneReply.Outcome.values().firstOrNull{it.name==code}
    }
    @Suppress("DEPRECATION")
    private fun lastMessage(s:StatusBarNotification):Bundle? =
        s.notification.extras.getParcelableArray(Notification.EXTRA_MESSAGES)?.lastOrNull() as? Bundle
    private fun direct(s:StatusBarNotification):Boolean{
        if(Build.VERSION.SDK_INT<28||s.packageName !in whatsapp||!supports(s)||s.notification.shortcutId.isNullOrBlank())return false
        val extra=s.notification.extras
        if(extra.getBoolean(Notification.EXTRA_IS_GROUP_CONVERSATION,true)||extra.getCharSequence(Notification.EXTRA_CONVERSATION_TITLE)!=null)return false
        val message=lastMessage(s)?:return false
        val style=NotificationCompat.MessagingStyle.extractMessagingStyleFromNotification(s.notification)?:return false
        // MessagingStyle leaves the sender empty for local replies. A self
        // identity or a different sender is never a direct incoming turn.
        val sender=style.messages.lastOrNull()?.person?:return false
        val user=style.user
        if(sender.name?.toString()?.trim()!=title(s) || sender.name==user.name ||
            (sender.key!=null && sender.key==user.key) || (sender.uri!=null && sender.uri==user.uri))return false
        val action=replyAction(s)?:return false
        return message.getCharSequence("sender")?.toString()?.trim()==title(s) &&
            action.actionIntent.creatorPackage==s.packageName &&
            action.actionIntent.creatorUserHandle==s.user &&
            action.remoteInputs.orEmpty().count{it.allowFreeFormInput}==1
    }
    private fun target(s:StatusBarNotification)=OneReply.Target(
        s.packageName, s.user.toString()+"|"+s.notification.shortcutId.orEmpty(), title(s))
    private fun canReport(context:Context):Boolean{
        val manager=context.getSystemService(NotificationManager::class.java)
        return manager.areNotificationsEnabled() &&
            manager.getNotificationChannel("arman-one-reply")?.let{it.importance!=NotificationManager.IMPORTANCE_NONE}==true
    }
    private fun current(rule:OneReply.Review,id:String):StatusBarNotification? {
        val item=active().filter{it.packageName in whatsapp && title(it).equals(rule.target.name,true)}.singleOrNull()
        return item?.takeIf{direct(it) && target(it)==rule.target && key(it)==id}
    }
    private var notificationInstance:String?=null
    @Synchronized fun stopFromNotification(id:String?){
        if(id!=null && id==notificationInstance && once.isArmed())clearRule()
    }
    @Synchronized fun restoreStatus(service:MailAlerts){
        if(!once.isArmed()){
            val manager=service.getSystemService(NotificationManager::class.java)
            // Process death discards consent. Remove an old enabled notice,
            // leaving the generic outcome available through the status command.
            if(manager.activeNotifications.any { it.id==749020 && !it.notification.actions.isNullOrEmpty() })
                manager.cancel(749020)
        }
    }
    private fun receipt(context:Context,copy:String,active:Boolean=false){
        val mgr=context.getSystemService(NotificationManager::class.java)
        val channel="arman-one-reply"
        if(Build.VERSION.SDK_INT>=26)mgr.createNotificationChannel(NotificationChannel(channel,"Automatic reply status",NotificationManager.IMPORTANCE_DEFAULT))
        check(mgr.areNotificationsEnabled()&&(Build.VERSION.SDK_INT<26||mgr.getNotificationChannel(channel)?.importance!=NotificationManager.IMPORTANCE_NONE)){"Allow status notifications first."}
        val alert=NotificationCompat.Builder(context,channel)
            .setSmallIcon(R.drawable.arman_notification).setContentTitle("Arman · WhatsApp")
            .setContentText(copy).setVisibility(NotificationCompat.VISIBILITY_PRIVATE).setTimeoutAfter(900000)
        if(active){
            val instance=java.util.UUID.randomUUID().toString()
            notificationInstance=instance
            val stop=Intent(context,StopOneReply::class.java).putExtra("instance",instance)
            val cancel=PendingIntent.getBroadcast(context,49,stop,
                PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_CANCEL_CURRENT)
            alert.addAction(R.drawable.arman_notification,"Stop automatic reply",cancel)
                .setDeleteIntent(cancel)
        }
        val launch=context.packageManager.getLaunchIntentForPackage(context.packageName)
        if(launch!=null)alert.setContentIntent(PendingIntent.getActivity(context,48,launch,PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
        mgr.notify(749020,alert.build())
    }
    @Synchronized fun clearRule(){
        val wasArmed=once.isArmed()
        once.cancel()
        notificationInstance=null
        MailAlerts.connected?.let{service->
            service.getSystemService(NotificationManager::class.java).cancel(749020)
            if(wasArmed)persist(service,OneReply.Outcome.OFF)
        }
    }
    @Synchronized fun automatic(action:String,name:String,body:String):String{
        val listener=MailAlerts.connected
        if(action=="stop"){
            clearRule()
            return OneReply.Outcome.OFF.detail
        }
        if(action=="status")return once.status(previous(listener),listener==null||privateScreen(listener))
        once.requireAvailable()
        val service=checkNotNull(listener){"Connect notification access first."}
        check(Build.VERSION.SDK_INT>=28)
        check(!privateScreen(service)){"Unlock your phone to set a reply."}
        if(action=="review"){
            once.cancel()
            require(name.isNotBlank()&&body.isNotBlank()&&body.length<=500)
            val s=active().filter { it.packageName in whatsapp&&title(it).equals(name,true) }.singleOrNull()
            check(s!=null&&direct(s)){"I need one identifiable direct WhatsApp alert for that contact with a reply action."}
            once.review(OneReply.Review(target(s),body,key(s)))
            return "For the next message from "+title(s)+" within 15 minutes, reply once with “"+body+"”. Say “enable this auto reply” within a minute, or “stop auto replies”."
        }
        check(action=="enable")
        val rule=once.enable { current(it,it.key)!=null && !privateScreen(service) }
        try {
            // A restarted process must never claim to have restored a rule.
            check(persist(service,OneReply.Outcome.OFF)){"I couldn't save the reply status. No rule enabled."}
            receipt(service,"One automatic reply enabled for up to 15 minutes.",active=true)
        }catch(e:Exception){
            once.cancel()
            throw e
        }
        return "One automatic reply enabled for "+rule.target.name+". Say “stop auto replies” to cancel."
    }
    @Synchronized fun incoming(service:Context,s:StatusBarNotification){
        if(!once.isArmed() || Build.VERSION.SDK_INT<28 || s.packageName !in whatsapp || service!==MailAlerts.connected)return
        val message=lastMessage(s)
        val id=key(s)
        val observed=replyAction(s)?.actionIntent
        val sent=message?.getLong("time")?:0L
        val event=OneReply.Incoming(target(s),s.postTime,if(sent>0)sent else s.postTime,
            sent>0 && direct(s),message?.getCharSequence("text")?.toString().orEmpty(),needsAttention(s))
        val result=once.receive(event,
            safe={rule -> service===MailAlerts.connected && !privateScreen(service) &&
                current(rule,id)!=null && canReport(service)},
            persist={persist(service,it)},
            submit={rule ->
                val exact=checkNotNull(current(rule,id))
                check(service===MailAlerts.connected && !privateScreen(service) && canReport(service))
                check(replyAction(exact)?.actionIntent==observed)
                check(lastMessage(exact)?.getLong("time")==sent &&
                    lastMessage(exact)?.getCharSequence("text")?.toString()==event.text)
                send(exact,rule.body)
            }
        )?:return
        notificationInstance=null
        if(result==OneReply.Outcome.REVIEW)persist(service,result)
        runCatching{receipt(service,result.detail)}
    }

    fun reply(id:String,name:String,body:String,consume:()->Boolean){
        require(name.isNotBlank() && body.isNotBlank() && body.length<=4000)
        val s=active().singleOrNull { it.packageName in whatsapp && key(it)==id && title(it)==name }
            ?: error("The notification changed. Review the latest conversation again.")
        send(s,body,consume)
    }
    private fun send(s:StatusBarNotification,body:String,consume:(()->Boolean)?=null):String{
        val action=replyAction(s) ?: error("WhatsApp no longer offers a reply action.")
        check(action.actionIntent.creatorPackage==s.packageName){"Review the latest WhatsApp notification again."}
        val inputs=action.remoteInputs.filter { it.allowFreeFormInput }.toTypedArray()
        val intent=Intent()
        RemoteInput.addResultsToIntent(inputs,intent,Bundle().apply { putCharSequence(inputs.first().resultKey,body) })
        val service=checkNotNull(MailAlerts.connected)
        check(!privateScreen(service)){"Unlock your phone and review the message again."}
        if(consume!=null){
            // The displayed snapshot and its remote action must still be
            // current at the final dispatch boundary. No retry on failure.
            val current=active().singleOrNull{it.packageName==s.packageName && key(it)==key(s)}
            check(current!=null && replyAction(current)?.actionIntent==action.actionIntent)
            check(service===MailAlerts.connected && !privateScreen(service) && consume())
        }
        action.actionIntent.send(service,0,intent)
        return OneReply.Outcome.SUBMITTED.detail
    }
}
