package ai.arman.personal

import android.content.Context
import com.facebook.react.bridge.Promise

internal object ApprovedSms {
    fun send(context: Context, number: String, body: String, promise: Promise, approve: () -> Boolean, receipt: () -> Any) {
        promise.reject("SMS_UNAVAILABLE", "Review and send this draft in Messages.")
    }
}
