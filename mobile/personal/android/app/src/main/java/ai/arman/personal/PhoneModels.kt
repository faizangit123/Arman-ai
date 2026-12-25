package ai.arman.personal

import android.app.ActivityManager
import android.content.Context
import android.net.ConnectivityManager
import android.os.Process
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.WritableMap
import okhttp3.Call
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.File
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean

/** Private GGUF store. A partial file can never become an inference path. */
internal class PhoneModels(private val context: Context) {
    private val root = context.noBackupFilesDir
    private val prefs = context.getSharedPreferences("local-models", Context.MODE_PRIVATE)
    private data class Asset(val name:String,val url:String,val size:Long,val digest:String)
    private val catalogue = mapOf(
        "small" to Asset("qwen2.5-0.5b-instruct-q4_k_m.gguf",
            "https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/9217f5db79a29953eb74d5343926648285ec7e67/qwen2.5-0.5b-instruct-q4_k_m.gguf",
            491400032L, "74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db"),
        "alt" to Asset("SmolLM2-1.7B-Instruct-Q4_K_M.gguf",
            "https://huggingface.co/bartowski/SmolLM2-1.7B-Instruct-GGUF/resolve/1f03464768bfcc0319fc50da8ff5fb20b6417ba2/SmolLM2-1.7B-Instruct-Q4_K_M.gguf",
            1055609824L, "77665ea4815999596525c636fbeb56ba8b080b46ae85efef4f0d986a139834d7"),
        "mid" to Asset("Qwen3-1.7B-Q8_0.gguf",
            "https://huggingface.co/Qwen/Qwen3-1.7B-GGUF/resolve/90862c4b9d2787eaed51d12237eafdfe7c5f6077/Qwen3-1.7B-Q8_0.gguf",
            1834426016L, "061b54daade076b5d3362dac252678d17da8c68f07560be70818cace6590cb1a"),
        "four" to Asset("Qwen3-4B-Q4_K_M.gguf",
            "https://huggingface.co/Qwen/Qwen3-4B-GGUF/resolve/bc640142c66e1fdd12af0bd68f40445458f3869b/Qwen3-4B-Q4_K_M.gguf",
            2497280256L, "7485fe6f11af29433bc51cab58009521f205840f5b4ae3a32fa7f92e8534fdf5"),
        "eight" to Asset("Qwen3-8B-Q4_K_M.gguf",
            "https://huggingface.co/Qwen/Qwen3-8B-GGUF/resolve/7c41481f57cb95916b40956ab2f0b139b296d974/Qwen3-8B-Q4_K_M.gguf",
            5027783488L, "d98cdcbd03e17ce47681435b5150e34c1417f50b5c0019dd560e4882c5745785")
    )
    private fun asset(id:String)=requireNotNull(catalogue[id])
    private fun weight(id:String)=File(root,asset(id).name)
    private fun partial(id:String)=File(root,asset(id).name+".part")
    private val downloading = AtomicBoolean()
    @Volatile private var paused = false
    @Volatile private var transfer: Call? = null

    private fun metered() = (context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager).isActiveNetworkMetered
    private fun available(id:String):Boolean {
        val file=weight(id)
        val prior=if(id=="small")prefs.getLong("verified",-1) else -1L
        return file.length()==asset(id).size && prefs.getLong(asset(id).digest,prior)==file.lastModified()
    }
    // A previous process may have left the legacy single marker. Retain
    // it for that model until explicit recovery, independent of other files.
    private fun loading(id:String)=prefs.getBoolean("loading-$id",false)||prefs.getString("loading","")==id
    private fun blocked(id:String)=prefs.getBoolean("failed-$id",false)||loading(id)
    fun status(): WritableMap = Arguments.createMap().apply {
        val info=ActivityManager.MemoryInfo()
        (context.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager).getMemoryInfo(info)
        val power=context.getSystemService(Context.POWER_SERVICE) as android.os.PowerManager
        val battery=context.getSystemService(Context.BATTERY_SERVICE) as android.os.BatteryManager
        val sdk=android.os.Build.VERSION.SDK_INT
        putString("abi",android.os.Build.SUPPORTED_ABIS.firstOrNull()?:"unknown")
        putString("classKey","$sdk-${info.totalMem/268435456L}-${android.os.Build.DEVICE}")
        putInt("sdk",sdk)
        putDouble("available",info.availMem/1048576.0)
        putDouble("threshold",info.threshold/1048576.0)
        putDouble("total",info.totalMem/1048576.0)
        putBoolean("low",info.lowMemory || !Process.is64Bit())
        putBoolean("saver",power.isPowerSaveMode)
        putInt("heat",if(sdk>=29)power.currentThermalStatus else -1)
        putInt("cores",Runtime.getRuntime().availableProcessors())
        putInt("battery",battery.getIntProperty(android.os.BatteryManager.BATTERY_PROPERTY_CAPACITY))
        putBoolean("charging",battery.isCharging)
        putBoolean("selected",prefs.getBoolean("selected",false))
        val installed=Arguments.createArray()
        val blocked=Arguments.createArray()
        for(id in catalogue.keys){
            if(available(id))installed.pushString(id)
            if(this@PhoneModels.blocked(id))blocked.pushString(id)
        }
        putArray("installed",installed)
        putArray("blocked",blocked)
        val staged=catalogue.keys.firstOrNull{partial(it).exists()}
        putString("partial",staged?:"")
        putBoolean("busy", downloading.get())
        putBoolean("metered", metered())
        putDouble("bytes", if(staged==null)0.0 else partial(staged).length().toDouble())
        putDouble("free",root.usableSpace.toDouble())
    }

    @Synchronized fun baseline(foreground: () -> Boolean): String {
        val activity=context.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
        val power=context.getSystemService(Context.POWER_SERVICE) as android.os.PowerManager
        val memory=ActivityManager.MemoryInfo()
        fun checkResources(){
            if(!foreground() || Thread.currentThread().isInterrupted)
                throw java.util.concurrent.CancellationException()
            activity.getMemoryInfo(memory)
            if(memory.lowMemory || memory.availMem<=memory.threshold+160L*1048576 ||
                (android.os.Build.VERSION.SDK_INT>=29 && power.currentThermalStatus>=4))
                throw java.util.concurrent.CancellationException()
        }
        checkResources()
        check(Process.is64Bit())
        val name = "SmolLM2-360M-Instruct-Q4_K_M.gguf"
        val file = File(root, name)
        val hash = "2fa3f013dcdd7b99f9b237717fa0b12d75bbb89984cc1274be1471a465bac9c2"
        if (file.length() != 270590880L || prefs.getLong(hash, -1) != file.lastModified()) {
            if (!verifiedWeights(file, 270590880L, hash, ::checkResources)) {
                val tmp = File.createTempFile("arman-model-", ".tmp", root)
                try {
                    context.assets.open(name).use { source ->
                        // Read back completed chunks while extracting the next
                        // one. Keep the pinned digest over the actual file.
                        stageBundled(source,tmp,270590880L,hash,::checkResources)
                    }
                    checkResources()
                    check(tmp.renameTo(file))
                } finally { tmp.delete() }
            }
            prefs.edit().putLong(hash, file.lastModified()).apply()
        }
        return file.absolutePath
    }

    @Synchronized fun prepare(id:String,foreground:()->Boolean):String {
        // A multi-gigabyte model must not start mapping after the owner
        // has left, even if Android resumes before the disk commit ends.
        fun live():Boolean {
            if(!foreground() || Thread.currentThread().isInterrupted)return false
            val memory=ActivityManager.MemoryInfo()
            (context.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager).getMemoryInfo(memory)
            val power=context.getSystemService(Context.POWER_SERVICE) as android.os.PowerManager
            if(id=="eight" && (android.os.Build.VERSION.SDK_INT<29 ||
                android.os.Build.SUPPORTED_ABIS.firstOrNull()!="arm64-v8a" ||
                memory.availMem-memory.threshold < (6400L+384L)*1048576 ||
                power.isPowerSaveMode || power.currentThermalStatus>=2))return false
            return Process.is64Bit() && !memory.lowMemory && memory.availMem>memory.threshold+160L*1048576 &&
                (android.os.Build.VERSION.SDK_INT<29 || power.currentThermalStatus<4)
        }
        check(available(id)&&!blocked(id))
        if(!live())throw java.util.concurrent.CancellationException()
        check(prefs.edit().putBoolean("loading-$id",true).commit())
        if(!runCatching { live() }.getOrDefault(false)){
            // This synchronized call owns the newly committed marker.
            // Never clear an older crash marker or mark a probe successful.
            manage(id,"interrupted")
            throw java.util.concurrent.CancellationException()
        }
        return weight(id).absolutePath
    }
    @Synchronized fun manage(id:String,op:String){
        asset(id)
        val edit=prefs.edit()
        val ownsLoad = loading(id)
        if(op=="passed" || op=="failed" || op=="interrupted")check(ownsLoad)
        if(ownsLoad)edit.remove("loading-$id")
        if(prefs.getString("loading","")==id)edit.remove("loading")
        when(op){
            // Explicit cancellation only clears this active loading marker.
            // A crash still leaves the marker, and failed files stay blocked.
            "interrupted" -> Unit
            "passed","retry" -> edit.remove("failed-$id")
            "failed" -> edit.putBoolean("failed-$id",true)
            "remove" -> {
                check(!downloading.get())
                for(file in listOf(weight(id),partial(id)))if(file.exists())check(file.delete())
                edit.remove(asset(id).digest).remove("failed-$id")
                if(id=="small")edit.remove("verified").remove("selected")
            }
            else -> error("Unsupported model operation")
        }
        check(edit.commit())
    }

    @Synchronized fun pause() { paused = true; transfer?.cancel() }

    // A transfer never owns a decoder loading marker. Publishing bytes
    // must not clear quarantine or claim successful inference.
    @Synchronized private fun publish(id:String, staged:File?) {
        check(!paused)
        val file=weight(id)
        if(staged!=null)check(staged.renameTo(file))
        check(file.length()==asset(id).size)
        check(prefs.edit().putLong(asset(id).digest,file.lastModified()).commit())
    }

    @Synchronized fun download(id:String, allowMetered: Boolean, promise: Promise) {
        if (!downloading.compareAndSet(false, true)) {
            promise.reject("BUSY", "A model transfer is already running.")
            return
        }
        paused = false
        Thread {
            var problem: String? = null
            try {
                val (name,url,size,digest)=asset(id)
                val partial=partial(id)
                val weight=weight(id)
                if (!available(id)) {
                    fun active() { check(!paused && !Thread.currentThread().isInterrupted) }
                    // A process can die after atomic rename but before the
                    // preference commit. Recheck pinned bytes before fetching.
                    if(verifiedWeights(weight,size,digest,::active)) {
                        publish(id,null)
                    } else {
                        check(catalogue.keys.none{it!=id&&partial(it).exists()})
                        check(root.usableSpace > size - partial.length() + 350000000L) { "Free up storage for both models." }
                        if (partial.length() < size) fetch(allowMetered,partial,url,size)
                        active()
                        if (!verifiedWeights(partial,size,digest,::active)) {
                            active()
                            // Only the invalid download is disposable. A
                            // cancellation leaves resumable bytes untouched.
                            check(partial.delete())
                            error("Integrity check failed. Download again.")
                        }
                        publish(id,partial)
                    }
                }
            } catch (e: Exception) {
                problem = when {
                    paused -> "Paused. Resume from this phone when ready."
                    e is IllegalStateException && e.message in listOf("Free up phone memory and try again.",
                        "Free up storage for both models.", "Integrity check failed. Download again.",
                        "Paused before using metered data.") -> e.message
                    else -> "Download interrupted. Check connectivity and storage, then resume."
                }
            } finally {
                transfer = null
                downloading.set(false)
            }
            if (problem == null) promise.resolve(true) else promise.reject("MODEL", problem)
        }.start()
    }

    private fun fetch(allowMetered:Boolean,partial:File,url:String,size:Long) {
        val client = OkHttpClient.Builder().followRedirects(false).followSslRedirects(false)
            .connectTimeout(10, TimeUnit.SECONDS).readTimeout(30, TimeUnit.SECONDS).build()
        var target = url.toHttpUrl()
        val offset = partial.length()
        repeat(6) {
            check(!paused)
            check(allowMetered || !metered()) { "Paused before using metered data." }
            check(target.isHttps && target.port == 443 && target.username.isEmpty() && target.password.isEmpty() &&
                (target.host == "huggingface.co" || target.host.endsWith(".huggingface.co") || target.host.endsWith(".hf.co")))
            val builder = Request.Builder().url(target).header("Accept-Encoding", "identity")
            if (offset > 0) builder.header("Range", "bytes=$offset-")
            val call = client.newCall(builder.build())
            transfer = call
            check(!paused)
            call.execute().use { response ->
                if (response.isRedirect) {
                    target = requireNotNull(target.resolve(requireNotNull(response.header("Location"))))
                    return@repeat
                }
                val append = response.code == 206
                if (append) check(response.header("Content-Range") == "bytes $offset-${size - 1}/$size")
                else check(response.code == 200)
                val body = requireNotNull(response.body)
                var remaining = if (append) size - offset else size
                check(body.contentLength() in listOf(-1L, remaining))
                java.io.FileOutputStream(partial, append).use { out ->
                    val input = body.byteStream()
                    val buf = ByteArray(131072)
                    var chunks = 0
                    while (remaining > 0) {
                        check(!paused)
                        if (++chunks % 16 == 0) check(allowMetered || !metered()) { "Paused before using metered data." }
                        val count = input.read(buf)
                        check(count > 0 && count <= remaining)
                        out.write(buf, 0, count)
                        remaining -= count
                    }
                    out.fd.sync()
                }
                return
            }
        }
        error("Too many redirects")
    }
}
