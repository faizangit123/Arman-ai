package ai.arman.personal

import android.app.Notification
import android.service.notification.NotificationListenerService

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

internal object MailPreview {
    const val supported = true
    val enabled get() = MailAlerts.connected != null
    fun summaries() = MailAlerts.connected?.summaries()
}
