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

class OnDeviceModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    override fun getName() = "ArmanOnDevice"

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
