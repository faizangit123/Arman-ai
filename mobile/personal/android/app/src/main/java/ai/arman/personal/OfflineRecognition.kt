package ai.arman.personal

import android.content.Intent
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.speech.ModelDownloadListener
import android.speech.RecognitionSupport
import android.speech.RecognitionSupportCallback
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.common.LifecycleState
import java.util.Locale

/** Ask Android about a language without opening an audio stream. Android owns
 * the download. A scheduled transfer must not be reported as installed. */
internal class OfflineRecognition(private val context: ReactApplicationContext) {
    private val main = Handler(Looper.getMainLooper())
    private val session = SpeechSession()
    private var ticket = session.ticket()
    private var request: SpeechRecognizer? = null
    private var reply: Promise? = null
    private val timeout = Runnable { finish("unknown") }

    private fun finish(state: String) {
        main.removeCallbacks(timeout)
        val result = reply
        reply = null
        val old = request
        request = null
        runCatching { old?.destroy() }
        result?.resolve(if (session.current(ticket) && foreground()) state else "unknown")
    }

    private fun foreground() = context.lifecycleState == LifecycleState.RESUMED &&
        context.currentActivity?.let { !it.isFinishing && !it.isDestroyed } == true &&
        context.hasActiveReactInstance() &&
        context.getSystemService(android.os.PowerManager::class.java).isInteractive &&
        !context.getSystemService(android.app.KeyguardManager::class.java).isDeviceLocked

    fun close() {
        session.cancel()
        main.post { if (!session.current(ticket)) finish("unknown") }
    }

    fun language(tag: String, download: Boolean, result: Promise) {
        val queued = session.ticket()
        main.post {
            if (!session.current(queued) || !foreground()) {
                result.resolve("unknown")
                return@post
            }
            if (Build.VERSION.SDK_INT < 33 ||
                !runCatching { SpeechRecognizer.isOnDeviceRecognitionAvailable(context) }.getOrDefault(false)) {
                result.resolve("unavailable")
                return@post
            }
            // close() can be queued behind a new request. Finish only
            // the retired recognizer and ignore its late callbacks.
            if (request != null && !session.current(ticket)) finish("unknown")
            if (request != null) {
                result.resolve("busy")
                return@post
            }
            if (!tag.matches(Regex("[a-z]{2,3}-[A-Z]{2}"))) {
                result.resolve("unknown")
                return@post
            }
            ticket = queued
            reply = result
            try {
                val service = SpeechRecognizer.createOnDeviceSpeechRecognizer(context)
                request = service
                val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                    .putExtra(RecognizerIntent.EXTRA_LANGUAGE, tag)
                    .putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true)
                // The original foreground request owns any transfer,
                // including the API 33 path with no progress callback.
                if (!session.current(queued) || !foreground()) {
                    finish("unknown")
                    return@post
                }
                main.postDelayed(timeout, if (download) 90000L else 8000L)
                if (!download) {
                    service.checkRecognitionSupport(intent, context.mainExecutor, object : RecognitionSupportCallback {
                        override fun onSupportResult(support: RecognitionSupport) {
                            if (request !== service) return
                            if (!foreground()) { finish("unknown");return }
                            fun matches(values: List<String>) = values.any {
                                Locale.forLanguageTag(it.replace('_', '-')).toLanguageTag().equals(tag, true)
                            }
                            finish(when {
                                matches(support.installedOnDeviceLanguages) -> "installed"
                                matches(support.pendingOnDeviceLanguages) -> "scheduled"
                                matches(support.supportedOnDeviceLanguages) -> "available"
                                else -> "unknown"
                            })
                        }
                        override fun onError(error: Int) {
                            if (request === service) finish("unknown")
                        }
                    })
                } else if (Build.VERSION.SDK_INT >= 34) {
                    service.triggerModelDownload(intent, context.mainExecutor, object : ModelDownloadListener {
                        override fun onProgress(progress: Int) {
                            if (request === service && session.current(queued) && foreground() && context.hasActiveReactInstance()) {
                                context.emitDeviceEvent("ArmanModelProgress", progress.coerceIn(0,100))
                            }
                        }
                        override fun onSuccess() { if (request === service) finish("downloaded") }
                        override fun onScheduled() { if (request === service) finish("scheduled") }
                        override fun onError(error: Int) { if (request === service) finish("failed") }
                    })
                } else {
                    service.triggerModelDownload(intent)
                    finish("requested")
                }
            } catch (_: RuntimeException) {
                finish("failed")
            }
        }
    }
}
