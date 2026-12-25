package ai.arman.personal

import android.content.Intent
import android.net.Uri
import android.provider.Settings
import com.facebook.react.bridge.*
import java.util.Locale

internal val mailPackages = setOf("com.google.android.gm", "com.microsoft.office.outlook", "com.samsung.android.email.provider", "com.yahoo.mobile.client.android.mail", "com.fsck.k9", "net.thunderbird.android")

class DeviceApps(private val ctx:ReactApplicationContext): ReactContextBaseJavaModule(ctx),
    com.facebook.react.bridge.LifecycleEventListener {
    override fun getName() = "ArmanApps"
    @ReactMethod fun takeVoiceTap(p:Promise){
        UiThreadUtil.runOnUiThread {
            p.resolve(ctx.currentActivity is MainActivity && ctx.lifecycleState==com.facebook.react.common.LifecycleState.RESUMED && VoiceEntry.consume())
        }
    }
    @ReactMethod fun chooseLocalTime(initial: Double, result: Promise) {
        UiThreadUtil.runOnUiThread {
            val activity = ctx.currentActivity
            if (activity == null || activity.isFinishing || activity.isDestroyed) {
                result.reject("NO_ACTIVITY", "Open Arman to choose a time.")
                return@runOnUiThread
            }
            val choice = java.util.Calendar.getInstance().apply { timeInMillis = initial.toLong() }
            try {
                android.app.DatePickerDialog(activity, { _, year, month, day ->
                    if (activity.isDestroyed || activity.isFinishing) {
                        result.resolve(null)
                    } else try {
                        android.app.TimePickerDialog(activity, { _, hour, minute ->
                            choice.clear()
                            choice.isLenient = false
                            choice.set(year, month, day, hour, minute)
                            try { result.resolve(choice.timeInMillis.toDouble()) }
                            catch (_: IllegalArgumentException) { result.reject("INVALID_TIME", "That local time does not exist. Choose another time.") }
                        }, choice.get(java.util.Calendar.HOUR_OF_DAY), choice.get(java.util.Calendar.MINUTE),
                            android.text.format.DateFormat.is24HourFormat(activity)).apply {
                            setOnCancelListener { result.resolve(null) }
                        }.show()
                    } catch (e: RuntimeException) { result.reject("TIME_PICKER", "Could not open the Android clock.", e) }
                }, choice.get(java.util.Calendar.YEAR), choice.get(java.util.Calendar.MONTH),
                    choice.get(java.util.Calendar.DAY_OF_MONTH)).apply {
                    datePicker.minDate = System.currentTimeMillis()
                    setOnCancelListener { result.resolve(null) }
                }.show()
            } catch (e: RuntimeException) { result.reject("DATE_PICKER", "Could not open the Android calendar.", e) }
        }
    }
    override fun getConstants(): Map<String,Any> = mapOf("mailPreviewsSupported" to MailPreview.supported,
        "directSmsSupported" to (BuildConfig.FLAVOR == "full"), "edition" to BuildConfig.FLAVOR,
        "appVersion" to BuildConfig.VERSION_NAME, "buildNumber" to BuildConfig.VERSION_CODE)
    private val shares=object: BaseActivityEventListener() {
        override fun onNewIntent(intent: Intent) {
            if(intent.action==Intent.ACTION_SEND && intent.type=="text/plain" && ctx.hasActiveReactInstance()) {
                ctx.emitDeviceEvent("ArmanSharedText",null)
            }
        }
    }
    private var lastUnlock=0L
    private val unlock=object:android.content.BroadcastReceiver(){
        override fun onReceive(context:android.content.Context,intent:Intent){
            if(intent.action!=Intent.ACTION_USER_PRESENT)return
            lastUnlock=System.currentTimeMillis()
            if(ctx.hasActiveReactInstance())ctx.emitDeviceEvent("ArmanUnlocked",null)
        }
    }
    init {
        ctx.addLifecycleEventListener(this)
        ctx.addActivityEventListener(shares)
        androidx.core.content.ContextCompat.registerReceiver(ctx,unlock,android.content.IntentFilter(Intent.ACTION_USER_PRESENT),
            androidx.core.content.ContextCompat.RECEIVER_NOT_EXPORTED)
    }
    @ReactMethod fun presenceStatus(p:Promise){
        try{
            val audio=ctx.getSystemService(android.media.AudioManager::class.java)
            val manager=ctx.getSystemService(android.app.NotificationManager::class.java)
            val locked=ctx.getSystemService(android.app.KeyguardManager::class.java).isKeyguardLocked
            val prefs=ctx.getSharedPreferences("priority-alerts",0)
            val quiet=prefs.getString("quiet","21:00-08:00") ?: "21:00-08:00"
            val time=java.text.SimpleDateFormat("HH:mm",Locale.ROOT).format(java.util.Date())
            val start=quiet.take(5);val end=quiet.takeLast(5)
            val night=if(start>end) time>=start || time<end else time>=start && time<end
            val available=!locked && !night && audio.mode==android.media.AudioManager.MODE_NORMAL &&
                manager.currentInterruptionFilter==android.app.NotificationManager.INTERRUPTION_FILTER_ALL
            p.resolve(Arguments.createMap().apply{
                putBoolean("eligible",available);putBoolean("audible",available && audio.ringerMode==android.media.AudioManager.RINGER_MODE_NORMAL)
                putDouble("unlock",lastUnlock.toDouble())
            })
        } catch(e:Exception){p.reject("PRESENCE","Could not check whether now is a good time to greet you.",e)}
    }
    // Returning to the same Activity within five seconds must not restore
    // an unconsumed authorization from before a pause or screen lock.
    override fun onHostPause(){grant.set(null)}
    override fun onHostDestroy(){grant.set(null)}
    override fun onHostResume(){}
    override fun invalidate() {
        grant.set(null)
        ctx.removeLifecycleEventListener(this)
        ctx.unregisterReceiver(unlock)
        ctx.removeActivityEventListener(shares)
        super.invalidate()
    }
    @ReactMethod fun takeSharedText(p:Promise) {
        UiThreadUtil.runOnUiThread {
            val intent=ctx.currentActivity?.intent
            if(intent?.action!=Intent.ACTION_SEND || intent.type!="text/plain") { p.resolve(null);return@runOnUiThread }
            try {
                val text=intent.getCharSequenceExtra(Intent.EXTRA_TEXT)?.take(4000)?.toString()?.trim()
                intent.removeExtra(Intent.EXTRA_TEXT)
                p.resolve(text)
            } catch(e:RuntimeException){p.reject("SHARE","Android could not read the shared text.",e)}
        }
    }
    private val pm get() = ctx.packageManager
    private fun launcher() = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
    private fun apps() = pm.queryIntentActivities(launcher(),0).filter { it.activityInfo.packageName != ctx.packageName }
    private fun category(name:String) = Intent.makeMainSelectorActivity(Intent.ACTION_MAIN,name)
    private fun knownApp(id:String) = pm.getLaunchIntentForPackage(id)
    private fun link(url:String) = Intent(Intent.ACTION_VIEW,Uri.parse(url))
    private fun followHandoff(){
        if(BuildConfig.FLAVOR!="full" || !FloatingControl.allowed(ctx) || FloatingControl.running()) return
        if(!ctx.getSharedPreferences("floating-assistant",android.content.Context.MODE_PRIVATE).getBoolean("follow",true))return
        if(ctx.currentActivity?.hasWindowFocus()==true)runCatching{FloatingControl.start(ctx)}
    }
    @ReactMethod fun openPublicSource(url:String, checked:Double, result:Promise) {
        UiThreadUtil.runOnUiThread {
            val activity=ctx.currentActivity
            val uri=Uri.parse(url)
            val now=System.currentTimeMillis()
            val stamp=checked.toLong()
            if(activity==null||activity.isFinishing||activity.isDestroyed||!activity.hasWindowFocus()||
                ctx.lifecycleState!=com.facebook.react.common.LifecycleState.RESUMED||
                ctx.getSystemService(android.app.KeyguardManager::class.java).isDeviceLocked||
                stamp<=0||stamp.toDouble()!=checked||now-stamp !in 0L until 900000L||
                uri.scheme!="https"||uri.host.isNullOrEmpty()||uri.encodedAuthority!=uri.host||
                uri.query!=null||uri.fragment!=null||url.length>1600||url.any{it.isWhitespace()||it.isISOControl()||it=='\\'}){
                result.reject("HANDOFF","Source no longer available for handoff.")
                return@runOnUiThread
            }
            val target=link(url)
            // Capture eligibility before startActivity transfers focus. A
            // user-hidden orb stays hidden and Shared never starts a service.
            val follow=BuildConfig.FLAVOR=="full"&&FloatingControl.allowed(ctx)&&
                ctx.getSharedPreferences("floating-assistant",android.content.Context.MODE_PRIVATE).getBoolean("follow",true)
            if(target.dataString!=url||!launch(target,false)){
                result.reject("HANDOFF","Android did not accept the source link.")
                return@runOnUiThread
            }
            val state=runCatching {
                when {
                    !follow -> "in-app"
                    FloatingControl.visible() -> "visible"
                    FloatingControl.running() -> "in-app"
                    else -> {FloatingControl.start(ctx);"requested"}
                }
            }.getOrDefault("in-app")
            result.resolve(Arguments.createMap().apply{
                putString("url",target.dataString)
                putDouble("checked",checked)
                putDouble("accepted",System.currentTimeMillis().toDouble())
                putString("companion",state)
            })
        }
    }
    @ReactMethod fun openWebsite(url:String, result:Promise) {
        UiThreadUtil.runOnUiThread {
            val uri = Uri.parse(url)
            if (uri.scheme !in setOf("http","https") || uri.host.isNullOrEmpty() ||
                uri.userInfo != null || url.any { it.isISOControl() || it == '\\' }) {
                result.reject("URL", "Choose a web address without embedded credentials.")
            } else if (!launch(link(url))) {
                result.reject("HANDOFF", "Android could not open this page.")
            } else result.resolve(true)
        }
    }
    private fun launch(intent:Intent?,autoFollow:Boolean=true):Boolean {
        if(intent==null) return false
        val activity = ctx.currentActivity ?: return false
        return try {
            val follow = intent.action in listOf(Intent.ACTION_MAIN, Intent.ACTION_VIEW) &&
                intent.data?.scheme !in listOf("tel", "sms", "package")
            VoiceLifecycle.handoff(false)
            activity.startActivity(intent)
            VoiceLifecycle.handoff(follow && (intent.action == Intent.ACTION_MAIN ||
                intent.data?.scheme in setOf("https", "http")))
            // A failed or unavailable overlay must not turn an accepted
            // destination into a failed launch that might be repeated.
            if (follow&&autoFollow) runCatching { followHandoff() }
            true
        }
        catch (_:android.content.ActivityNotFoundException){false}
        catch (_:SecurityException){false}
    }

    private fun writableCalendars(): Map<Long,String> {

        return buildMap {
            ctx.contentResolver.query(android.provider.CalendarContract.Calendars.CONTENT_URI, arrayOf("_id", "calendar_displayName"),
                "visible=1 AND calendar_access_level>=?", arrayOf(android.provider.CalendarContract.Calendars.CAL_ACCESS_CONTRIBUTOR.toString()), null)?.use { rows ->
                while(rows.moveToNext()) put(rows.getLong(0), rows.getString(1) ?: "Calendar")
            }
        }
    }

    @ReactMethod fun eventCalendars(p:Promise) {
        try {
            val result=Arguments.createArray()
            for((id,name) in writableCalendars()) result.pushMap(Arguments.createMap().apply {
                putString("id",id.toString()); putString("name",name)
            })
            p.resolve(result)
        } catch(e:Exception){p.reject("CALENDAR_READ","Android could not list writable calendars.",e)}
    }

    @ReactMethod fun dayAgenda(startMs:Double, endMs:Double, p:Promise) {
        try {
            val start = startMs.toLong()
            val end = endMs.toLong()
            require(end - start in 1L..(27 * 3600000L))
            val day = 86400000L
            val uri = android.provider.CalendarContract.Instances.CONTENT_URI.buildUpon().apply {
                android.content.ContentUris.appendId(this, start - day)
                android.content.ContentUris.appendId(this, end + day)
            }.build()
            val result = Arguments.createArray()
            val fields = arrayOf("event_id", "title", "begin", "end", "allDay", "eventLocation", "calendar_displayName", "eventStatus", "selfAttendeeStatus")
            val rows = ctx.contentResolver.query(uri, fields, "visible=1", null, "begin,event_id")
                ?: error("Android did not return the calendar.")
            rows.use {
                while (it.moveToNext()) {
                    if (it.getInt(7) == android.provider.CalendarContract.Events.STATUS_CANCELED ||
                        it.getInt(8) == android.provider.CalendarContract.Attendees.ATTENDEE_STATUS_DECLINED) continue
                    val allDay = it.getInt(4) != 0
                    val begin = if (allDay) localMidnight(it.getLong(2)) else it.getLong(2)
                    val finish = if (allDay) localMidnight(it.getLong(3)) else it.getLong(3)
                    if (begin >= end || finish <= start) continue
                    result.pushMap(Arguments.createMap().apply {
                        putString("id", it.getString(0))
                        putString("title", it.getString(1).orEmpty().ifBlank { "Untitled event" })
                        putDouble("start", begin.toDouble())
                        putDouble("end", finish.toDouble())
                        putBoolean("allDay", allDay)
                        putString("place", it.getString(5).orEmpty())
                        putString("source", it.getString(6).orEmpty())
                    })
                }
            }
            p.resolve(result)
        } catch (e:Exception) { p.reject("AGENDA", "Android could not read this day from your calendar.", e) }
    }

    @ReactMethod fun checkEventConflicts(id:String,title:String,startMs:Double,endMs:Double,p:Promise) {
        try {
            p.resolve(calendarConflicts(ctx.contentResolver,id.toLong(),title,startMs.toLong(),endMs.toLong()).response())
        } catch(e:Exception){p.reject("CALENDAR_READ","Could not check existing events. Check your calendar permission.",e)}
    }

    @ReactMethod fun saveEvent(id:String,title:String,startMs:Double,endMs:Double,reviewedSignature:String,p:Promise) {
        val events=android.provider.CalendarContract.Events.CONTENT_URI
        var inserted=false
        try {
            val calendar=id.toLong()
            val start=startMs.toLong()
            val end=endMs.toLong()
            require(calendar in writableCalendars() && start>System.currentTimeMillis() && end>start &&
                end-start<=86400000 && title.isNotBlank() && title.length<=160)
            val resolver=ctx.contentResolver
            val filter="calendar_id=? AND title=? AND dtstart=? AND dtend=? AND deleted=0"
            val keys=arrayOf(id,title,start.toString(),end.toString())
            val exists=resolver.query(events,arrayOf("_id"),filter,keys,null)?.use { it.moveToFirst() }
                ?: error("Calendar query unavailable")
            if(exists){p.resolve(Arguments.createMap().apply { putString("state","present") });return}
            val conflicts=calendarConflicts(resolver,calendar,title,start,end)
            if(conflicts.signature.isNotEmpty() && conflicts.signature!=reviewedSignature){
                p.resolve(conflicts.response());return
            }
            val values=android.content.ContentValues().apply {
                put("calendar_id",calendar); put("title",title); put("dtstart",start); put("dtend",end)
                put("eventTimezone",java.util.TimeZone.getDefault().id)
            }
            val uri=resolver.insert(events,values) ?: error("Android declined the event")
            inserted=true
            val verified=resolver.query(uri,arrayOf("calendar_id","title","dtstart","dtend"),null,null,null)?.use {
                it.moveToFirst() && it.getLong(0)==calendar && it.getString(1)==title && it.getLong(2)==start && it.getLong(3)==end
            }
            check(verified==true)
            p.resolve(Arguments.createMap().apply { putString("state","inserted") })
        } catch(e:Exception){
            p.reject("CALENDAR_WRITE",if(inserted) "Android accepted the event but verification failed. Check your calendar." else "Could not save this event. Check the time, calendar and permissions.",e)
        }
    }
    @ReactMethod fun connections(p:Promise) {
        try {
            val items=Arguments.createArray()
            val launchers=Arguments.createArray()
            val installed=apps().map { it.loadLabel(pm).toString() to android.content.ComponentName(it.activityInfo.packageName,it.activityInfo.name) }
                .distinctBy { it.second }.sortedBy { it.first.lowercase(Locale.ROOT) }
            installed.map { it.first }.distinct().forEach { items.pushString(it) }
            installed.forEach { (name,component)->launchers.pushMap(Arguments.createMap().apply {
                putString("name",name);putString("component",component.flattenToString());putString("appId",component.packageName)
            }) }
            val result=Arguments.createMap()
            result.putArray("apps",items)
            result.putArray("launchers",launchers)
            result.putBoolean("mailAlerts",MailPreview.enabled)
            result.putBoolean("supportsMailAlerts",MailPreview.supported)
            val granted=androidx.core.app.NotificationManagerCompat.getEnabledListenerPackages(ctx).contains(ctx.packageName)
            val restricted=android.os.Build.VERSION.SDK_INT>=28 && ctx.getSystemService(android.app.ActivityManager::class.java).isBackgroundRestricted
            result.putString("listenerStatus",when{
                !MailPreview.supported->"Available in the full edition"
                !granted->"Notification access is off"
                !MailPreview.enabled->"Access is on. Android has not connected the listener."
                else->"Connected. "+MailPreview.diagnostic()
            }+(if(restricted)" Android reports that background activity is restricted." else ""))
            result.putBoolean("canNotify",androidx.core.app.NotificationManagerCompat.from(ctx).areNotificationsEnabled())
            val prefs=ctx.getSharedPreferences("priority-alerts",0)
            result.putBoolean("priorityAlerts",prefs.getBoolean("enabled",false))
            result.putString("quietHours",prefs.getString("quiet","21:00-08:00"))
            val channels=Arguments.createMap()
            listOf("email","sms","whatsapp","calendar","calls","youtube").forEach { channels.putBoolean(it,prefs.getBoolean("source."+it,it in setOf("email","sms","whatsapp"))) }
            val optional=Arguments.createArray()
            val saved=prefs.all.keys.filter { it.startsWith("source.app.") }.map { it.removePrefix("source.app.") }
            for(pkg in (saved+MailPreview.selectable()).distinct()){
                val key="app."+pkg
                val label=try{pm.getApplicationLabel(pm.getApplicationInfo(pkg,0)).toString()}catch(_:Exception){pkg}
                optional.pushMap(Arguments.createMap().apply { putString("key",key);putString("label",label) })
                channels.putBoolean(key,prefs.getBoolean("source."+key,false))
            }
            result.putArray("optionalSources",optional)
            result.putMap("prioritySources",channels)
            result.putBoolean("overlayAllowed",FloatingControl.allowed(ctx))
            result.putBoolean("overlayRunning",FloatingControl.running())
            result.putBoolean("overlayHidden", FloatingControl.running() &&
                !ctx.getSharedPreferences("floating-assistant",0).getBoolean("follow",true))
            result.putString("locale",Locale.getDefault().toLanguageTag())
            p.resolve(result)
        } catch(e:Exception){p.reject("CONNECTIONS","Could not inspect available Android apps.",e)}
    }
    @ReactMethod fun mailSettings(p:Promise) {
        p.resolve(MailPreview.supported && launch(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)))
    }
    @ReactMethod fun alertPreference(key:String,value:String,p:Promise){
        if(!MailPreview.supported){p.reject("UNAVAILABLE","Priority alerts require the full edition.");return}
        val editor=ctx.getSharedPreferences("priority-alerts",0).edit()
        val clock="(?:[01][0-9]|2[0-3]):[0-5][0-9]"
        when {
            key=="quiet" && Regex("$clock-$clock").matches(value) && value.take(5)!=value.takeLast(5) -> editor.putString(key,value)
            key in setOf("email","sms","whatsapp","calendar","calls","youtube") && value in setOf("on","off") -> editor.putBoolean("source."+key,value=="on")
            key.startsWith("app.") && key.length<=260 && value in setOf("on","off") &&
                (key.removePrefix("app.") in MailPreview.selectable() || ctx.getSharedPreferences("priority-alerts",0).contains("source."+key)) ->
                    editor.putBoolean("source."+key,value=="on")
            else -> {p.reject("INVALID","Use two different 24-hour times or a supported alert source.");return}
        }
        if(editor.commit())p.resolve(true) else p.reject("PREFERENCES","Android could not save the alert setting.")
    }
    @ReactMethod fun priorityAlerts(enabled:Boolean,p:Promise){
        if(enabled && !MailPreview.enabled){p.reject("ACCESS","Enable Android notification access first.");return}
        p.resolve(ctx.getSharedPreferences("priority-alerts",0).edit().putBoolean("enabled",enabled).commit())
    }
    @ReactMethod fun floating(action:String,p:Promise){
        UiThreadUtil.runOnUiThread {
            try {
                if(BuildConfig.FLAVOR!="full")error("The floating assistant requires the full edition.")
                when(action){
                    "phase:Ready","phase:Thinking","phase:Searching","phase:Comparing","phase:Writing","phase:Saving","phase:Saved","phase:Review","phase:Message","phase:Offline","phase:Retry","phase:Locked","phase:Done","phase:Idle","phase:Listening","phase:Speaking","phase:Working","phase:Paused","phase:Complete","phase:Executing"->{FloatingControl.phase(action.substringAfter(':'));p.resolve(true)}
                    "check"->p.resolve(ctx.currentActivity?.intent?.getBooleanExtra("floating-panel",false)==true && FloatingControl.running())
                    "permission"->p.resolve(launch(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:"+ctx.packageName))))
                    "start"->{FloatingControl.start(ctx);p.resolve(true)}
                    "stop"->{FloatingControl.stop(ctx);p.resolve(true)}
                    "expanded"->p.resolve(ctx.currentActivity?.intent?.getBooleanExtra("resume-conversation",false)==true)
                    "expand"->p.resolve((ctx.currentActivity as? MainActivity)?.expandPanel()==true)
                    "minimize"->p.resolve(ctx.currentActivity?.moveTaskToBack(true)==true)
                    else->error("Unknown floating assistant control.")
                }
            } catch(e:Exception){p.reject("FLOATING",e.message,e)}
        }
    }
    @ReactMethod fun automaticReply(action:String,name:String,body:String,p:Promise){
        try{p.resolve(MailPreview.automatic(action,name,body))}
        catch(e:Exception){p.reject("REPLY",e.message?:"No automatic reply was enabled.")}
    }
    @ReactMethod fun notificationAction(kind:String,id:String,body:String,p:Promise){
        try {
            p.resolve(when(kind){
                "priorityRows","previewRows"->MailPreview.previewRows(kind=="priorityRows")
                "list"->MailPreview.messages()
                "previews"->MailPreview.messages(false)
                "target"->MailPreview.replyTarget()
                  "whatsapp"->MailPreview.whatsAppPreviews()
                else->error("Unknown notification action.")
            })
        } catch(e:Exception){p.reject("ALERT",e.message ?: "The notification action is unavailable.",e)}
    }
    // An approval is one-use, bound to the exact foreground activity,
    // destination and contents. Never persist an unconsumed grant.
    private data class Grant(val id:String,val kind:String,val number:String,val body:String,
        val owner:java.lang.ref.WeakReference<android.app.Activity>,val expires:Long)
    private val grant=java.util.concurrent.atomic.AtomicReference<Grant?>()
    private fun foreground()=ctx.currentActivity?.takeIf {
        !it.isFinishing && !it.isDestroyed &&
            ctx.getSystemService(android.app.KeyguardManager::class.java)?.isDeviceLocked==false &&
            ctx.getSystemService(android.os.PowerManager::class.java)?.isInteractive==true &&
            ctx.lifecycleState==com.facebook.react.common.LifecycleState.RESUMED
    }
    @ReactMethod fun reserveChannel(kind:String,number:String,body:String,p:Promise) {
        val owner=foreground()
        val validTarget=if(kind=="notificationReply") {
            BuildConfig.FLAVOR=="full" && body.isNotBlank() && number.length in 66..465 &&
                number[64]==':' && number.substring(0,64).matches(Regex("[a-f0-9]{64}")) &&
                number.substring(65).isNotBlank()
        } else number.matches(Regex("[+]?[0-9]{6,15}"))
        if(owner==null || kind !in setOf("dial","call","sms","whatsapp","directSms","notificationReply") ||
            !validTarget || body.length>4000 ||
            (kind in setOf("call","dial") && body.isNotEmpty()) ||
            (kind=="directSms" && (body.isBlank() || BuildConfig.FLAVOR!="full"))) {
            p.reject("REVIEW","Return to the foreground and review the destination.")
            return
        }
        val id=java.util.UUID.randomUUID().toString()
        val lease=Grant(id,kind,number,body,java.lang.ref.WeakReference(owner),android.os.SystemClock.elapsedRealtime()+5000)
        grant.set(lease)
        if(foreground()!==owner){
            grant.compareAndSet(lease,null)
            p.reject("REVIEW","Communication review expired.")
            return
        }
        android.os.Handler(android.os.Looper.getMainLooper()).postDelayed({grant.compareAndSet(lease,null)},5000)
        p.resolve(id)
    }
    @ReactMethod fun revokeChannel(id:String) {
        val active=grant.get() ?: return
        if(active.id==id)grant.compareAndSet(active,null)
    }
    private fun consumeChannel(id:String,kind:String,number:String,body:String):Boolean {
        val active=grant.get() ?: return false
        val owner=foreground() ?: return false
        return active.id==id && active.owner.get()===owner && active.kind==kind && active.number==number &&
            active.body==body && android.os.SystemClock.elapsedRealtime()<active.expires && grant.compareAndSet(active,null)
    }
    private fun channelReceipt(id:String,kind:String,stage:String)=Arguments.createMap().apply {
        putString("id",id);putString("kind",kind);putString("stage",stage)
        putDouble("checked",System.currentTimeMillis().toDouble())
    }
    @ReactMethod fun communicate(kind:String,number:String,body:String,id:String,p:Promise) {
        if(kind=="notificationReply"){
            try{
                check(BuildConfig.FLAVOR=="full")
                MailPreview.reply(number.substringBefore(':'),number.substringAfter(':'),body){
                    consumeChannel(id,kind,number,body)
                }
                p.resolve(channelReceipt(id,kind,"submitted"))
            }catch(_:Exception){
                p.reject("REPLY","Reply unconfirmed. Check the original conversation before trying again.")
            }
            return
        }
        if(!number.matches(Regex("[+]?[0-9]{6,15}")) || body.length>4000) {
            p.reject("CONTACT","Choose a valid phone number and a message under 4,001 characters.")
            return
        }
        val intent=when(kind) {
            "call" -> Intent(Intent.ACTION_CALL,Uri.fromParts("tel",number,null))
            "dial" -> Intent(Intent.ACTION_DIAL,Uri.fromParts("tel",number,null))
            "sms" -> Intent(Intent.ACTION_SENDTO,Uri.fromParts("smsto",number,null)).putExtra("sms_body",body)
            "whatsapp" -> link("https://wa.me/"+number.removePrefix("+")+"?text="+Uri.encode(body)).setPackage("com.whatsapp")
            else -> { p.reject("CHANNEL","Unsupported communication channel."); return }
        }
        UiThreadUtil.runOnUiThread {
            if(!consumeChannel(id,kind,number,body)){
                p.reject("REVIEW","Communication review expired.")
            }else if(!launch(intent)){
                p.reject("HANDOFF","Android could not start the requested action.")
            }else p.resolve(channelReceipt(id,kind,if(kind=="call") "requested" else "handoff"))
        }
    }
    @ReactMethod fun sendSms(number:String,body:String,id:String,p:Promise) {
        if(BuildConfig.FLAVOR != "full"){p.reject("UNAVAILABLE","Use the SMS composer in this edition.");return}
        ApprovedSms.send(ctx,number,body,p,{consumeChannel(id,"directSms",number,body)},
            {channelReceipt(id,"directSms","submitted")})
    }
    private fun attachmentInfo(uri:Uri):Pair<Int,String> {
        require(uri.scheme=="content"){"Choose a file with Android’s document picker."}
        val stream=ctx.contentResolver.openInputStream(uri) ?: error("The attachment is no longer readable.")
        return stream.use {
            val buffer=ByteArray(16384);var count=0
            val digest=java.security.MessageDigest.getInstance("SHA-256")
            while(true){val bytes=it.read(buffer);if(bytes<0)break;count+=bytes
                require(count<=16*1024*1024){"Choose an attachment under 16 MB."};digest.update(buffer,0,bytes)}
            require(count>0){"The selected attachment is empty."}
            count to digest.digest().joinToString(""){"%02x".format(it)}
        }
    }
    @ReactMethod fun mailAttachment(value:String,expected:String,p:Promise){
        try {
            val uri=Uri.parse(value)
            require(uri.scheme=="content" && expected.matches(Regex("[0-9a-f]{64}")))
            val output=java.io.ByteArrayOutputStream()
            ctx.contentResolver.openInputStream(uri)!!.use { stream ->
                val buffer=ByteArray(16384)
                while(true){
                    val count=stream.read(buffer)
                    if(count<0)break
                    require(output.size()+count<=2*1024*1024)
                    output.write(buffer,0,count)
                }
            }
            val bytes=output.toByteArray()
            val digest=java.security.MessageDigest.getInstance("SHA-256").digest(bytes).joinToString(""){"%02x".format(it)}
            require(digest==expected)
            p.resolve(android.util.Base64.encodeToString(bytes,android.util.Base64.NO_WRAP))
        }catch(e:Exception){p.reject("ATTACHMENT","The reviewed attachment changed, is unavailable or exceeds 2 MB.",e)}
    }
    @ReactMethod fun checkAttachment(value:String,p:Promise){
        try{
            val uri=Uri.parse(value)
            val (size,digest)=attachmentInfo(uri)
            val resolver=ctx.contentResolver
            val prefs=ctx.getSharedPreferences("reviewed-attachment",android.content.Context.MODE_PRIVATE)
            val previous=prefs.getString("uri",null)
            resolver.takePersistableUriPermission(uri,Intent.FLAG_GRANT_READ_URI_PERMISSION)
            if(previous!=null && previous!=value){
                try{resolver.releasePersistableUriPermission(Uri.parse(previous),Intent.FLAG_GRANT_READ_URI_PERMISSION)}
                catch(_:SecurityException){ /* The previous provider may already have revoked its grant. */ }
            }
            prefs.edit().putString("uri",value).apply()
            p.resolve(Arguments.createMap().apply { putInt("size",size);putString("digest",digest) })
        }catch(e:Exception){p.reject("ATTACHMENT",e.message,e)}
    }
    @ReactMethod fun emailDraft(address:String,subject:String,body:String,file:String,expectedDigest:String,p:Promise) {
        if(!android.util.Patterns.EMAIL_ADDRESS.matcher(address).matches() || subject.contains('\n') || subject.contains('\r')) {
            p.reject("EMAIL","Review the email address and subject.");return
        }
        val uri=Uri.parse("mailto:"+Uri.encode(address,"@")+"?subject="+Uri.encode(subject)+"&body="+Uri.encode(body))
        if(file.isNotEmpty()){
            try{
                val doc=Uri.parse(file)
                check(attachmentInfo(doc).second==expectedDigest){"The attachment changed. Select it again."}
                val send=Intent(Intent.ACTION_SEND).setType(ctx.contentResolver.getType(doc) ?: "application/octet-stream")
                    .putExtra(Intent.EXTRA_EMAIL,arrayOf(address)).putExtra(Intent.EXTRA_SUBJECT,subject)
                    .putExtra(Intent.EXTRA_TEXT,body).putExtra(Intent.EXTRA_STREAM,doc)
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                send.clipData=android.content.ClipData.newUri(ctx.contentResolver,"Attachment",doc)
                val clients=pm.queryIntentActivities(Intent(Intent.ACTION_SENDTO,uri),0)
                    .map { it.activityInfo.packageName }.distinct().map { Intent(send).setPackage(it) }
                    .filter { it.resolveActivity(pm)!=null }
                check(clients.isNotEmpty()){"No installed email app accepts this attachment."}
                val intent=if(clients.size==1)clients.first() else Intent.createChooser(clients.first(),"Choose email app")
                    .putExtra(Intent.EXTRA_INITIAL_INTENTS,clients.drop(1).toTypedArray())
                check(launch(intent)){"Android could not open the attachment in an email app."}
                p.resolve("Opened the email draft with your attachment. Review the account and tap Send in your email app.")
            }catch(e:Exception){p.reject("ATTACHMENT",e.message ?: "Select the attachment again.",e)}
            return
        }
        if(launch(Intent(Intent.ACTION_SENDTO,uri)))p.resolve("Opened the draft in your email app. Review the sending account and tap Send there.")
        else p.reject("EMAIL","No email app could open this draft.")
    }
    @ReactMethod fun voiceFile(tree:String,action:String,name:String,folder:String,text:String,result:Promise){
        val uri=Uri.parse(tree)
        Thread({
            try {
                val grant=ctx.contentResolver.persistedUriPermissions.firstOrNull{it.uri==uri}
                if(uri.scheme!="content" || grant?.isReadPermission!=true)throw SecurityException()
                val files = VoiceFiles(ctx,uri)
                if (action=="folder" || action=="file" || action=="reopen") {
                    val (intent, title) = files.openIntent(name, action=="folder", if(action=="reopen")text else null, folder)
                    UiThreadUtil.runOnUiThread {
                        if (ctx.lifecycleState != com.facebook.react.common.LifecycleState.RESUMED)
                            result.reject("BACKGROUND","Return to Arman to open the item.")
                        else if (launch(intent)) result.resolve(Arguments.createMap().apply{
                            putString("kind",action)
                            putString("name",title)
                            putBoolean("accepted",true)
                        })
                        else result.reject("OPEN","Android could not open this item. Check access and installed viewers.")
                    }
                } else {
                    if(!grant.isWritePermission)throw SecurityException()
                    result.resolve(files.run(action,name,folder,text))
                }
            }catch(e:android.content.ActivityNotFoundException){result.reject("OPEN","No app can open this item on this device.")}
            catch(e:SecurityException){result.reject("ACCESS","Choose your workspace again to restore access.")}
            catch(e:Exception){result.reject("FILE",e.message?:"The file action could not be verified.")}
        },"Arman files").start()
    }
    @ReactMethod fun releaseWorkspace(tree:String,result:Promise){
        val uri=Uri.parse(tree)
        val grant=ctx.contentResolver.persistedUriPermissions.firstOrNull{it.uri==uri}
        if(grant!=null)runCatching{ctx.contentResolver.releasePersistableUriPermission(uri,
            (if(grant.isReadPermission)Intent.FLAG_GRANT_READ_URI_PERMISSION else 0) or
            (if(grant.isWritePermission)Intent.FLAG_GRANT_WRITE_URI_PERMISSION else 0))}
        result.resolve(true)
    }
    @ReactMethod fun currentEmailAlerts(p:Promise) {
        try {
            val rows = MailPreview.summaries()
            if (rows == null) { p.resolve(null); return }
            p.resolve(Arguments.createArray().apply { rows.forEach { pushString(it) } })
        } catch (e: Exception) { p.reject("PREVIEW", "Email previews unavailable", e) }
    }

    @ReactMethod fun execute(kind:String,value:String,p:Promise) {
        try {
            // Crossing the Activity boundary proves only that startActivity
            // accepted the intent. The destination cannot attest an outcome.
            check(ctx.lifecycleState==com.facebook.react.common.LifecycleState.RESUMED && ctx.currentActivity!=null)
            val destination=when(kind) {
                "launcher" -> {
                    val target=android.content.ComponentName.unflattenFromString(value)
                    val exact=apps().firstOrNull{it.activityInfo.packageName==target?.packageName && it.activityInfo.name==target.className}
                        ?: throw IllegalStateException("That app is no longer available. Refresh the installed apps.")
                    if(launch(launcher().setComponent(target)))exact.loadLabel(pm).toString()
                    else throw IllegalStateException("Android could not launch this app.")
                }
                "app" -> {
                    val matches=apps().filter { it.loadLabel(pm).toString().equals(value,true) }
                    when {
                        matches.isEmpty() -> throw IllegalStateException("I couldn’t find an installed app named “$value”. Check Connections for its name.")
                        matches.size>1 -> throw IllegalStateException("More than one installed app is named “$value”. Open it from your launcher to choose.")
                        else -> {
                            val info=matches.first().activityInfo
                            if(launch(launcher().setClassName(info.packageName,info.name))) value else throw IllegalStateException("Android couldn’t open $value.")
                        }
                    }
                }
                "store" -> {
                    require(value.isNotBlank() && value.length<=100)
                    val excel=value=="com.microsoft.office.excel"
                    val query=Uri.encode(value)
                    val market=if(excel)"market://details?id=$query" else "market://search?q=$query&c=apps"
                    val web=if(excel)"https://play.google.com/store/apps/details?id=$query" else "https://play.google.com/store/search?q=$query&c=apps"
                    if(launch(link(market).setPackage("com.android.vending")) || launch(link(web)))
                        "Google Play"
                    else throw IllegalStateException("Android couldn’t open Google Play or a browser.")
                }
                "calendar" -> if(launch(category(Intent.CATEGORY_APP_CALENDAR)) || launch(knownApp("com.google.android.calendar"))) "Calendar"
                    else if(launch(link("https://calendar.google.com/"))) "Google Calendar" else throw IllegalStateException("Install a calendar app or browser to open your calendar.")
                "mail" -> {
                    val opened=launch(category(Intent.CATEGORY_APP_EMAIL)) || mailPackages.any { launch(knownApp(it)) }
                    if(opened) "Mail app" else if(launch(link("https://mail.google.com/"))) "Gmail browser"
                    else throw IllegalStateException("No mail app or browser is available.")
                }
                "youtube","maps","web" -> {
                    val q=Uri.encode(value)
                    val url=when(kind) {
                        "youtube" -> if(value.isEmpty()) "https://www.youtube.com/" else "https://www.youtube.com/results?search_query=$q"
                        "maps" -> if(value.isEmpty()) "https://maps.google.com/" else "https://www.google.com/maps/search/?api=1&query=$q"
                        else -> "https://www.google.com/search?q=$q"
                    }
                    val preferred=when(kind){"youtube"->"com.google.android.youtube";"maps"->"com.google.android.apps.maps";else->null}
                    val opened=(preferred!=null && launch(link(url).setPackage(preferred))) || launch(link(url))
                    val name=when(kind){"youtube"->"YouTube";"maps"->"Maps";else->"Google"}
                    if(!opened) throw IllegalStateException("Android handoff unavailable") else name
                }
                else -> throw IllegalArgumentException("Unknown Android action")
            }
            p.resolve(Arguments.createMap().apply {
                putString("kind",kind)
                putString("target",value)
                putString("destination",destination)
                putString("stage","handoff")
            })
        } catch(e:IllegalStateException){p.reject("ACTION",e.message,e)}
        catch(e:Exception){p.reject("ACTION","Android could not complete this request.",e)}
    }
}
