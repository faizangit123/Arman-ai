package ai.arman.personal

import android.net.Uri
import android.os.Process
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.label.ImageLabeling
import com.google.mlkit.vision.label.defaults.ImageLabelerOptions
import java.io.File
import android.app.ActivityManager
import android.content.Context
import android.util.Base64
import java.net.URL
import java.security.KeyStore
import java.security.cert.CertificateFactory
import javax.net.ssl.HttpsURLConnection
import javax.net.ssl.SSLContext
import javax.net.ssl.TrustManagerFactory
import org.json.JSONObject

class OnDeviceModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context),
    com.facebook.react.bridge.LifecycleEventListener {
    // A pause followed by a fast resume must not make an earlier file
    // preparation eligible to return a path to the new foreground turn.
    private val preparations = java.util.concurrent.atomic.AtomicLong()
    private val statusWorker = java.util.concurrent.Executors.newSingleThreadExecutor()
    init { context.addLifecycleEventListener(this) }
    override fun onHostPause() { preparations.incrementAndGet() }
    override fun onHostDestroy() { preparations.incrementAndGet() }
    override fun onHostResume() = Unit
    override fun invalidate() {
        context.removeLifecycleEventListener(this)
        preparations.incrementAndGet()
        statusWorker.shutdown()
        super.invalidate()
    }
    private fun preparing(ticket:Long) = ticket==preparations.get() &&
        context.lifecycleState==com.facebook.react.common.LifecycleState.RESUMED &&
        context.hasActiveReactInstance() &&
        context.getSystemService(android.os.PowerManager::class.java).isInteractive &&
        !context.getSystemService(android.app.KeyguardManager::class.java).isDeviceLocked

    override fun getName() = "ArmanOnDevice"

    override fun getConstants(): Map<String, Any> {
        val info = ActivityManager.MemoryInfo()
        (context.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager).getMemoryInfo(info)
        return mapOf("lowMemory" to (info.lowMemory || info.totalMem < 4L * 1024 * 1024 * 1024),
            "threads" to Runtime.getRuntime().availableProcessors().coerceIn(1, 4))
    }

    @ReactMethod
    fun secureRequest(url: String, pin: String, token: String, body: String, promise: Promise) {
        request(url, pin, token, body, false, promise)
    }

    @ReactMethod
    fun chatRequest(url: String, pin: String, token: String, body: String, promise: Promise) {
        request(url, pin, token, body, true, promise)
    }

    private fun request(url: String, pin: String, token: String, body: String, chat: Boolean, promise: Promise) {
        Thread {
            var connection: HttpsURLConnection? = null
            try {
                val endpoint = URL(url)
                require(endpoint.protocol == "https" && endpoint.userInfo == null)
                val conn = endpoint.openConnection() as HttpsURLConnection
                connection = conn
                if (pin.isNotEmpty()) {
                    require(endpoint.host == "127.0.0.1" && endpoint.port == 8766)
                    val certificate = CertificateFactory.getInstance("X.509")
                        .generateCertificate(Base64.decode(pin, Base64.DEFAULT).inputStream())
                    val store = KeyStore.getInstance(KeyStore.getDefaultType())
                    store.load(null)
                    store.setCertificateEntry("paired", certificate)
                    val trust = TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm())
                    trust.init(store)
                    val tls = SSLContext.getInstance("TLS")
                    tls.init(null, trust.trustManagers, null)
                    conn.sslSocketFactory = tls.socketFactory
                }
                conn.instanceFollowRedirects = false
                conn.connectTimeout = if (chat) 2500 else 7000
                conn.readTimeout = if (chat) 6000 else 150000
                conn.requestMethod = "POST"
                conn.setRequestProperty("Content-Type", "application/json")
                conn.setRequestProperty("Authorization", "Bearer " + token)
                conn.doOutput = true
                conn.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
                if (conn.responseCode !in 200..299) {
                    promise.reject("HTTP", "Desktop or service returned " + conn.responseCode + ". Check the connection and authorization.")
                } else {
                    val reply = conn.inputStream.bufferedReader().use { reader ->
                        val out = StringBuilder()
                        val buffer = CharArray(2048)
                        while (true) {
                            val size = reader.read(buffer)
                            if (size < 0) break
                            out.append(buffer, 0, size)
                            require(out.length <= 65536)
                        }
                        out.toString()
                    }
                    JSONObject(reply)
                    promise.resolve(reply)
                }
            } catch (error: Exception) {
                promise.reject("CONNECTION", "Secure connection failed. Check the service and pairing.")
            } finally {
                connection?.disconnect()
            }
        }.start()
    }

    private val phoneModels by lazy { PhoneModels(context) }

    @ReactMethod
    fun modelPath(promise: Promise) {
        if (!Process.is64Bit()) {
            promise.reject("ARCH", "On-device chat needs a 64-bit phone. Calendar, notes and reminders are available here.")
            return
        }
        val ticket=preparations.get()
        Thread {
            try {
                val path=phoneModels.baseline { preparing(ticket) }
                if (!preparing(ticket)) throw java.util.concurrent.CancellationException()
                promise.resolve(path)
            } catch (paused: java.util.concurrent.CancellationException) {
                promise.reject("PAUSED", "Local model preparation interrupted.", paused)
            }
            catch (error: Exception) {
                promise.reject("MODEL", "Could not prepare the bundled model. Check that at least 300 MB is free.", error)
            }
        }.start()
    }

    @ReactMethod
    fun samplePhone(promise: Promise) {
        // Only sampled during a user-started local evaluation. No identifiers or logs.
        Thread {
            try {
                val battery = context.getSystemService(Context.BATTERY_SERVICE) as android.os.BatteryManager
                val power = context.getSystemService(Context.POWER_SERVICE) as android.os.PowerManager
                val charge = battery.getIntProperty(android.os.BatteryManager.BATTERY_PROPERTY_CHARGE_COUNTER)
                val heat = if (android.os.Build.VERSION.SDK_INT >= 29) power.currentThermalStatus else -1
                promise.resolve(com.facebook.react.bridge.Arguments.createMap().apply {
                    putDouble("pssMiB", android.os.Debug.getPss() / 1024.0)
                    putInt("heat", heat)
                    if (charge > 0 && !battery.isCharging) putInt("charge", charge)
                })
            } catch (e: Exception) { promise.reject("SAMPLE", "Device counters unavailable.", e) }
        }.start()
    }

    @ReactMethod
    fun modelStatus(promise: Promise) {
        // SharedPreferences cold reads, storage statistics and binder
        // calls must not occupy the native queue used by speech controls.
        try {
            statusWorker.execute {
                try { promise.resolve(phoneModels.status()) }
                catch (e: Exception) { promise.reject("MODEL", "Could not check storage or connectivity.", e) }
            }
        } catch (e: java.util.concurrent.RejectedExecutionException) {
            promise.reject("PAUSED","Model status interrupted.",e)
        }
    }

    @ReactMethod
    fun optionalModelPath(id:String,promise: Promise) {
        // Acquiring the crash marker is a synchronous disk commit. Keep
        // it off the React Native module queue used by foreground controls.
        val ticket=preparations.get()
        Thread {
            try { promise.resolve(phoneModels.prepare(id) { preparing(ticket) }) }
            catch (e: java.util.concurrent.CancellationException) {
                promise.reject("PAUSED", "Optional model preparation interrupted.", e)
            }
            catch (e: Exception) { promise.reject("MODEL", "Optional model unavailable.", e) }
        }.start()
    }

    @ReactMethod
    fun manageModel(id:String, op:String, promise:Promise) {
        Thread {
            try { phoneModels.manage(id,op);promise.resolve(true) }
            catch (e: Exception) { promise.reject("MODEL","Finish the active download or check storage.",e) }
        }.start()
    }

    @ReactMethod
    fun downloadModel(id:String,metered: Boolean, promise: Promise) = phoneModels.download(id,metered,promise)

    @ReactMethod
    fun pauseModelDownload() = phoneModels.pause()

    @ReactMethod
    fun describePhoto(uri: String, promise: Promise) {
        try {
            val image = InputImage.fromFilePath(context, Uri.parse(uri))
            val labeler = ImageLabeling.getClient(ImageLabelerOptions.DEFAULT_OPTIONS)
            labeler.process(image).addOnSuccessListener { labels ->
                promise.resolve(labels.take(5).joinToString(", ") { it.text.lowercase() })
            }.addOnFailureListener { promise.reject("PHOTO", "Could not inspect this photo.", it) }
                .addOnCompleteListener { labeler.close() }
        } catch (error: Exception) {
            promise.reject("PHOTO", "Could not open this photo.", error)
        }
    }
}
