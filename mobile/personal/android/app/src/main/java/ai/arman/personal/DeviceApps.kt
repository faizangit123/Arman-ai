package ai.arman.personal

import android.app.Notification
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import android.service.notification.NotificationListenerService
import com.facebook.react.bridge.*
import java.util.Locale

private val mailPackages = setOf("com.google.android.gm", "com.microsoft.office.outlook", "com.samsung.android.email.provider", "com.yahoo.mobile.client.android.mail", "com.fsck.k9", "net.thunderbird.android")

class MailAlerts : NotificationListenerService() {
    companion object {
        @Volatile var connected: MailAlerts? = null
            private set
    }
    override fun onListenerConnected() { connected = this }
    override fun onListenerDisconnected() { connected = null }
    override fun onDestroy() { if (connected === this) connected = null; super.onDestroy() }
    fun summaries(): List<String> = activeNotifications.orEmpty().asSequence()
        .filter { it.packageName in mailPackages && it.notification.flags and Notification.FLAG_GROUP_SUMMARY == 0 }
        .sortedByDescending { it.postTime }.mapNotNull {
            it.notification.extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()?.trim()?.take(140)
        }.filter { it.isNotEmpty() }.take(5).toList()
}

class DeviceApps(private val ctx:ReactApplicationContext): ReactContextBaseJavaModule(ctx) {
    override fun getName() = "ArmanApps"
    private val pm get() = ctx.packageManager
    private fun launcher() = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
    private fun apps() = pm.queryIntentActivities(launcher(),0).filter { it.activityInfo.packageName != ctx.packageName }
    private fun category(name:String) = Intent.makeMainSelectorActivity(Intent.ACTION_MAIN,name)
    private fun knownApp(id:String) = pm.getLaunchIntentForPackage(id)
    private fun link(url:String) = Intent(Intent.ACTION_VIEW,Uri.parse(url))
    private fun launch(intent:Intent?):Boolean {
        if(intent==null) return false
        val activity = ctx.currentActivity ?: return false
        return try { activity.startActivity(intent); true }
        catch (_:android.content.ActivityNotFoundException){false}
        catch (_:SecurityException){false}
    }

    @ReactMethod fun connections(p:Promise) {
        try {
            val items=Arguments.createArray()
            apps().map { it.loadLabel(pm).toString() }.distinct().sorted().forEach { items.pushString(it) }
            val result=Arguments.createMap()
            result.putArray("apps",items)
            result.putBoolean("mailAlerts",MailAlerts.connected!=null)
            result.putString("locale",Locale.getDefault().toLanguageTag())
            p.resolve(result)
        } catch(e:Exception){p.reject("CONNECTIONS","Could not inspect available Android apps.",e)}
    }
    @ReactMethod fun mailSettings(p:Promise) {
        p.resolve(launch(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)))
    }
    @ReactMethod fun communicate(kind:String,number:String,body:String,p:Promise) {
        if(!number.matches(Regex("[+]?[0-9]{6,15}")) || body.length>4000) {
            p.reject("CONTACT","Choose a valid phone number and a message under 4,001 characters.")
            return
        }
        val intent=when(kind) {
            "dial" -> Intent(Intent.ACTION_DIAL,Uri.fromParts("tel",number,null))
            "sms" -> Intent(Intent.ACTION_SENDTO,Uri.fromParts("smsto",number,null)).putExtra("sms_body",body)
            "whatsapp" -> link("https://wa.me/"+number.removePrefix("+")+"?text="+Uri.encode(body)).setPackage("com.whatsapp")
            else -> { p.reject("CHANNEL","Unsupported communication channel."); return }
        }
        if(!launch(intent)) {p.resolve("Android could not open the requested "+kind+" app."); return}
        p.resolve(if(kind=="dial") "Opened the dialer for "+number+". Tap Call when ready."
                  else "Opened a "+(if(kind=="sms") "text message" else "WhatsApp")+" draft for "+number+". Review it and tap Send in the app.")
    }
    @ReactMethod fun execute(kind:String,value:String,p:Promise) {
        try {
            val result=when(kind) {
                "app" -> {
                    val matches=apps().filter { it.loadLabel(pm).toString().equals(value,true) }
                    when {
                        matches.isEmpty() -> "I couldn’t find an installed app named “$value”. Check Connections for its name."
                        matches.size>1 -> "More than one installed app is named “$value”. Open it from your launcher to choose."
                        else -> {
                            val info=matches.first().activityInfo
                            if(launch(launcher().setClassName(info.packageName,info.name))) "Opened $value." else "Android couldn’t open $value."
                        }
                    }
                }
                "calendar" -> if(launch(category(Intent.CATEGORY_APP_CALENDAR)) || launch(knownApp("com.google.android.calendar"))) "Opened your calendar app."
                    else if(launch(link("https://calendar.google.com/"))) "Opened Google Calendar in your browser." else "Install a calendar app or browser to open your calendar."
                "inbox","mail" -> {
                    val listener=MailAlerts.connected
                    if(kind=="inbox" && listener!=null) {
                        val items=listener.summaries()
                        if(items.isEmpty()) "There are no active email alerts from supported mail apps. Say “Open email” to view your inbox."
                        else "Recent email alerts:\n"+items.joinToString("\n")
                    } else {
                        val opened=launch(category(Intent.CATEGORY_APP_EMAIL)) || mailPackages.any { launch(knownApp(it)) }
                        val where=if(opened) "Opened your mail app." else if(launch(link("https://mail.google.com/"))) "Opened Gmail in your browser." else "No mail app or browser is available."
                        if(kind=="inbox") "$where For recent email alerts here, enable Mail previews in Connections." else where
                    }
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
                    if(!opened) "Android couldn’t open $name. Install its app or a browser." else if(value.isEmpty()) "Opened $name." else "Opened $name search for “$value”."
                }
                else -> throw IllegalArgumentException("Unknown Android action")
            }
            p.resolve(result)
        } catch(e:Exception){p.reject("ACTION","Android could not complete this request.",e)}
    }
}
