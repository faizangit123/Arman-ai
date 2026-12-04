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

class OnDeviceModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    override fun getName() = "ArmanOnDevice"

    override fun getConstants(): Map<String, Any> {
        val info = ActivityManager.MemoryInfo()
        (context.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager).getMemoryInfo(info)
        return mapOf("lowMemory" to (info.lowMemory || info.totalMem < 4L * 1024 * 1024 * 1024),
            "threads" to Runtime.getRuntime().availableProcessors().coerceIn(1, 4))
    }

    @ReactMethod
    fun secureRequest(url: String, pin: String, token: String, body: String, promise: Promise) {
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
                conn.connectTimeout = 7000
                conn.readTimeout = 150000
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

    @ReactMethod
    fun modelPath(promise: Promise) {
        if (!Process.is64Bit()) {
            promise.reject("ARCH", "On-device chat needs a 64-bit phone. Calendar, notes and reminders are available here.")
            return
        }
        try {
            val name = "SmolLM2-360M-Instruct-Q4_K_M.gguf"
            val target = File(context.noBackupFilesDir, name)
            if (target.length() != 270590880L) {
                val partial = File.createTempFile("arman-model-", ".tmp", context.noBackupFilesDir)
                try {
                    context.assets.open(name).use { source -> partial.outputStream().use { source.copyTo(it) } }
                    check(partial.length() == 270590880L && partial.renameTo(target))
                } finally { partial.delete() }
            }
            promise.resolve(target.absolutePath)
        } catch (error: Exception) {
            promise.reject("MODEL", "Could not prepare the on-device model. Check that at least 300 MB of phone storage is free.", error)
        }
    }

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
