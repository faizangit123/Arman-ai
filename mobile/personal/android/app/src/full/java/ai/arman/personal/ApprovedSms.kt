package ai.arman.personal

import android.app.Activity
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.Handler
import android.os.Looper
import android.telephony.SmsManager
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Promise
import java.util.UUID

internal object ApprovedSms {
    @Suppress("DEPRECATION")
    fun send(context: Context, number: String, body: String, promise: Promise, approve: () -> Boolean, receipt: () -> Any) {
        if (!number.matches(Regex("[+]?[0-9]{6,15}")) || body.isBlank() || body.length > 4000) {
            promise.reject("SMS_INPUT", "Review the number and message before sending.")
            return
        }
        val action = context.packageName + ".SMS_SENT." + UUID.randomUUID()
        val handler = Handler(Looper.getMainLooper())
        val receiver = object : BroadcastReceiver() {
            var registered = false
            val timeout = Runnable {
                close()
                promise.reject("SMS_UNKNOWN", "Android did not confirm sending. Check Messages before trying again.")
            }
            fun close() {
                handler.removeCallbacks(timeout)
                if (registered) {
                    context.unregisterReceiver(this)
                    registered = false
                }
            }
            override fun onReceive(ctx: Context, intent: Intent) {
                if (intent.action != action || !registered) return
                close()
                if (resultCode == Activity.RESULT_OK) promise.resolve(receipt())
                else promise.reject("SMS_FAILED", "Android reported a sending failure (code " + resultCode + "). Check your SIM and signal.")
            }
        }
        handler.post {
            try {
                if(!approve()){
                    promise.reject("REVIEW", "Message approval expired.")
                    return@post
                }
                val sms = SmsManager.getDefault()
                if (sms.divideMessage(body).size != 1) {
                    promise.reject("SMS_LENGTH", "This text needs multiple SMS segments. Shorten it or open a draft in Messages.")
                    return@post
                }
                ContextCompat.registerReceiver(context, receiver, IntentFilter(action), ContextCompat.RECEIVER_NOT_EXPORTED)
                receiver.registered = true
                val callback = PendingIntent.getBroadcast(context, 0, Intent(action).setPackage(context.packageName),
                    PendingIntent.FLAG_ONE_SHOT or PendingIntent.FLAG_IMMUTABLE)
                handler.postDelayed(receiver.timeout, 45000)
                sms.sendTextMessage(number, null, body, callback, null)
            } catch (e: Exception) {
                receiver.close()
                promise.reject("SMS_FAILED", "Android could not submit this SMS. Check messaging permissions and the default SIM.", e)
            }
        }
    }
}
