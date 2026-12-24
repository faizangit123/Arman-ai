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
        result?.resolve(state)
    }

    private fun foreground() = context.lifecycleState == LifecycleState.RESUMED &&
        context.currentActivity?.let { !it.isFinishing && !it.isDestroyed } == true &&
        !context.getSystemService(android.app.KeyguardManager::class.java).isDeviceLocked

    fun close() { main.post { finish("unknown") } }

    fun language(tag: String, download: Boolean, result: Promise) {
        main.post {
            if (Build.VERSION.SDK_INT < 33 || !SpeechRecognizer.isOnDeviceRecognitionAvailable(context)) {
                result.resolve("unavailable")
                return@post
            }
            if (request != null) {
                result.resolve("busy")
                return@post
            }
            if (!foreground() ||
                !tag.matches(Regex("[a-z]{2,3}-[A-Z]{2}"))) {
                result.resolve("unknown")
                return@post
            }
            reply = result
            try {
                val service = SpeechRecognizer.createOnDeviceSpeechRecognizer(context)
                request = service
                val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                    .putExtra(RecognizerIntent.EXTRA_LANGUAGE, tag)
                    .putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true)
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
                            if (request === service && foreground() && context.hasActiveReactInstance()) {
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
