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
    private val generationCalls=java.util.concurrent.ConcurrentHashMap<String,HttpsURLConnection>()
    private val managed = ManagedAccess(context, generationCalls, preparations)
    @ReactMethod fun managedOrigin(promise:Promise) = promise.resolve(BuildConfig.MANAGED_ORIGIN)
    @ReactMethod fun managedRequest(id:String, action:String, token:String, body:String, promise:Promise) {
        managed.request(id, action, token, body, promise)
    }
    private fun retireGeneration(){
        preparations.incrementAndGet()
        generationCalls.keys.toList().forEach { cancelGeneration(it) }
    }
    override fun onHostPause() = retireGeneration()
    override fun onHostDestroy() = retireGeneration()
    override fun onHostResume() = Unit
    override fun invalidate() {
        context.removeLifecycleEventListener(this)
        retireGeneration()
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

    @ReactMethod
    fun generationAvailable(promise:Promise){
        promise.resolve(runCatching {
            val manager=context.getSystemService(android.net.ConnectivityManager::class.java)
            val caps=manager.getNetworkCapabilities(manager.activeNetwork)
            caps!=null && caps.hasCapability(android.net.NetworkCapabilities.NET_CAPABILITY_VALIDATED) &&
                caps.hasCapability(android.net.NetworkCapabilities.NET_CAPABILITY_INTERNET)
        }.getOrDefault(false))
    }

    @ReactMethod
    fun cancelGeneration(id:String){
        val conn=generationCalls.remove(id) ?: return
        Thread { runCatching { conn.disconnect() } }.start()
    }

    // Only account eligibility is read, on the approved origin. Never
    // forward the response, key metadata or balance to JS or logging.
    private val gemma="@cf/google/gemma-4-26b-a4b-it"
    private val workerModels=setOf(gemma,"@cf/meta/llama-3.3-70b-instruct-fp8-fast")
    private fun destination(service:String,account:String,key:String):String {
        if(service=="openrouter"){
            require(account.isEmpty() && key.matches(Regex("sk-or-[A-Za-z0-9_-]{24,240}")))
            return "https://openrouter.ai/api/v1"
        }
        require(service=="workers" && account.matches(Regex("[a-f0-9]{32}")) &&
            !key.startsWith("sk-") && key.matches(Regex("(?:cfat_|cfut_)?[A-Za-z0-9_-]{32,180}")))
        return "https://api.cloudflare.com/client/v4/accounts/$account"
    }
    private fun retrySeconds(conn:HttpsURLConnection):Int {
        val seconds=conn.getHeaderField("Retry-After")?.trim()?.toLongOrNull()
        val date=conn.getHeaderFieldDate("Retry-After",0L)
        val delay=seconds?:if(date>0L)(date-System.currentTimeMillis()+999)/1000 else 60L
        return delay.coerceIn(1L,Int.MAX_VALUE.toLong()).toInt()
    }
    private fun metadata(id:String,key:String,ticket:Long,request:HttpsURLConnection,
                         endpoint:String,throttle:(Int)->Unit,invalid:Int=402,accept:(JSONObject)->Boolean):Int {
        val check=URL(endpoint).openConnection() as HttpsURLConnection
        if(!generationCalls.replace(id,request,check))return 0
        try {
            check.instanceFollowRedirects=false
            check.useCaches=false
            check.connectTimeout=2000
            check.readTimeout=2500
            check.setRequestProperty("Authorization","Bearer $key")
            if(!preparing(ticket)||generationCalls[id]!==check)return 0
            val code=check.responseCode
            if(code==429||code==503)throttle(retrySeconds(check))
            if(code!=200)return code
            val text=StringBuilder()
            check.inputStream.bufferedReader(Charsets.UTF_8).use { reader->
                val buf=CharArray(1024)
                while(true){
                    val size=reader.read(buf)
                    if(size<0)break
                    require(text.length+size<=131072)
                    text.append(buf,0,size)
                }
            }
            return try {
                if(accept(JSONObject(text.toString())))200 else invalid
            } catch(_:org.json.JSONException){invalid}
        }catch(_:java.net.SocketTimeoutException){
            return 408
        }finally{
            generationCalls.replace(id,check,request)
            check.disconnect()
        }
    }

    private fun eligibility(id:String,key:String,ticket:Long,request:HttpsURLConnection,
                            service:String,base:String,modelId:String,throttle:(Int)->Unit):Int {
        if(service=="openrouter"){
            // Some /key responses omit counters. Never synthesize a quota
            // from a tier or expose account data to the JS event stream.
            var exhausted=false
            val status=metadata(id,key,ticket,request,"$base/key",throttle){
                val data=it.getJSONObject("data")
                val quota=data.optJSONObject("free_model_daily_requests")
                val remaining=quota?.opt("remaining")
                exhausted=remaining is Number && remaining.toDouble()==0.0
                data.opt("is_free_tier")==true &&
                    (data.isNull("free_model_daily_requests") ||
                    remaining is Number && remaining.toDouble().isFinite() && remaining.toDouble()>=0)
            }
            return if(status==200 && exhausted)429 else status
        }
        if(modelId !in workerModels)return 424
        // No gateway or BYOK. Accept only a complete subscription
        // inventory with no paid, trial or unidentifiable products.
        val status=metadata(id,key,ticket,request,"$base/subscriptions",throttle){ envelope->
            val rows=envelope.getJSONArray("result")
            val info=envelope.getJSONObject("result_info")
            envelope.opt("success")==true && envelope.getJSONArray("errors").length()==0 &&
                info.getInt("page")==1 && info.getInt("count")==rows.length() &&
                info.getInt("total_count")==rows.length() && (0 until rows.length()).all{index->
                    val row=rows.getJSONObject(index)
                    val plan=row.getJSONObject("rate_plan")
                    plan.getString("id")=="free" && row.getDouble("price")==0.0 &&
                        !plan.optBoolean("is_contract",true) && !plan.optBoolean("externally_managed",true)
                }
        }
        if(status!=200)return status
        return metadata(id,key,ticket,request,"$base/ai/models/$modelId",throttle,424){envelope->
            val model=envelope.getJSONObject("result")
            envelope.opt("success")==true && envelope.getJSONArray("errors").length()==0 &&
                model.getString("model_id")==modelId && model.getString("modality")=="text-generation" &&
                model.getInt("context_length")>=4096 && model.opt("catalog_only")==false && model.opt("zdr")==true
        }
    }

    @ReactMethod
    fun generationEligibility(id:String,service:String,account:String,key:String,promise:Promise){
        probeEligibility(id,service,account,key,gemma,promise)
    }

    @ReactMethod
    fun workersModelEligibility(id:String,account:String,key:String,modelId:String,promise:Promise){
        if(modelId !in workerModels){promise.resolve(424);return}
        probeEligibility(id,"workers",account,key,modelId,promise)
    }

    private fun probeEligibility(id:String,service:String,account:String,key:String,modelId:String,promise:Promise){
        val ticket=preparations.get()
        val base=runCatching{destination(service,account,key)}.getOrNull()
        if(base==null||!preparing(ticket)){promise.resolve(401);return}
        val placeholder=URL(base).openConnection() as HttpsURLConnection
        if(generationCalls.putIfAbsent(id,placeholder)!=null){promise.resolve(503);return}
        Thread {
            try {
                var retry=0
                val code=eligibility(id,key,ticket,placeholder,service,base,modelId){retry=it}
                if(generationCalls[id]!==placeholder||!preparing(ticket))promise.resolve(0)
                else if(retry==0)promise.resolve(code)
                else promise.resolve(com.facebook.react.bridge.Arguments.createMap().apply{
                    putInt("code",code)
                    putInt("retrySeconds",retry)
                })
            }catch(_:Exception){promise.resolve(503)}
            finally{generationCalls.remove(id,placeholder);placeholder.disconnect()}
        }.start()
    }

    @ReactMethod
    fun workersGeneration(id:String,account:String,key:String,body:String,promise:Promise){
        dispatchGeneration(id,"workers",account,key,body,promise)
    }

    // A dedicated, fixed-origin, foreground transport. Never reuse a
    // private service address, credentials or a desktop certificate.
    @ReactMethod
    fun freeGeneration(id:String,key:String,body:String,promise:Promise){
        dispatchGeneration(id,"openrouter","",key,body,promise)
    }

    private fun dispatchGeneration(id:String,service:String,account:String,key:String,body:String,promise:Promise){
        val ticket=preparations.get()
        val base=runCatching{destination(service,account,key)}.getOrNull()
        if(base==null){promise.reject("UNAVAILABLE","Invalid provider");return}
        val workers=service=="workers"
        val requestedModel:String
        val conn=try {
            require(preparing(ticket) && body.length<=8192)
            val data=JSONObject(body)
            requestedModel=data.getString("model")
            val common=setOf("model","messages","stream","stream_options","max_tokens")
            require(data.getInt("max_tokens") in 1..384 && data.getBoolean("stream") &&
                data.getJSONObject("stream_options").getBoolean("include_usage"))
            if(workers){
                require(requestedModel in workerModels && data.keys().asSequence().all{it in common})
            }else{
                val provider=data.getJSONObject("provider")
                val cap=provider.getJSONObject("max_price")
                require(data.getString("model")=="openrouter/free" &&
                    data.keys().asSequence().all{it in common || it=="provider" || it=="response_format"} &&
                    data.getJSONObject("response_format").getString("type")=="json_schema" &&
                    provider.getBoolean("require_parameters") && provider.getBoolean("zdr") && provider.getString("data_collection")=="deny" &&
                    !provider.getBoolean("allow_fallbacks") &&
                    listOf("prompt","completion","request").all{cap.getDouble(it)==0.0})
            }
            val messages=data.getJSONArray("messages")
            require(messages.length()==2 && (0..1).all{index->
                val message=messages.getJSONObject(index)
                message.length()==2 && message.opt("content") is String
            } && messages.getJSONObject(0).getString("role")=="system" &&
                messages.getJSONObject(1).getString("role")=="user" &&
                messages.getJSONObject(1).getString("content").length in 1..1400)
            val connection=URL(if(workers)"$base/ai/v1/chat/completions" else "$base/chat/completions").openConnection() as HttpsURLConnection
            require(generationCalls.putIfAbsent(id,connection)==null)
            connection
        } catch(_:Exception){promise.reject("UNAVAILABLE","Online model unavailable");return}
        Thread {
            fun live()=generationCalls[id]===conn && preparing(ticket)
            try {
                var retry=0
                val eligibility=eligibility(id,key,ticket,conn,service,base,requestedModel){retry=it}
                check(live())
                if(eligibility!=200){
                    promise.resolve(com.facebook.react.bridge.Arguments.createMap().apply{
                        putInt("code",eligibility)
                        if(retry>0)putInt("retrySeconds",retry)
                    })
                    return@Thread
                }
                conn.instanceFollowRedirects=false
                conn.useCaches=false
                conn.connectTimeout=2500
                conn.readTimeout=6500
                conn.requestMethod="POST"
                conn.setRequestProperty("Content-Type","application/json")
                conn.setRequestProperty("Authorization","Bearer $key")
                conn.setRequestProperty("Cache-Control","no-store")
                conn.setRequestProperty("Accept","text/event-stream")
                conn.doOutput=true
                val bytes=body.toByteArray(Charsets.UTF_8)
                conn.setFixedLengthStreamingMode(bytes.size)
                check(live())
                conn.outputStream.use { check(live());it.write(bytes) }
                val status=conn.responseCode
                val response=com.facebook.react.bridge.Arguments.createMap()
                response.putInt("code",status)
                if(status==429||status==503){
                    response.putInt("retrySeconds",retrySeconds(conn))
                }
                if(status==200){
                    if(!conn.contentType?.substringBefore(';')?.trim().equals("text/event-stream",true)){
                        // Do not copy a JSON or HTML error page into a speech event.
                        response.putInt("code",415)
                        promise.resolve(response)
                        return@Thread
                    }
                    var received=0
                    var chunks=0
                    conn.inputStream.bufferedReader(Charsets.UTF_8).use { reader->
                        val buffer=CharArray(2048)
                        var pending=""
                        while(true){
                            check(live())
                            val n=reader.read(buffer)
                            if(n<0)break
                            received+=n
                            require(received<=65536)
                            // Do not tear a UTF-16 pair across the bridge.
                            val block=pending+String(buffer,0,n)
                            pending=if(block.last().isHighSurrogate())block.takeLast(1) else ""
                            check(live())
                            context.emitDeviceEvent("ArmanGenerationChunk",com.facebook.react.bridge.Arguments.createMap().apply {
                                putString("id",id)
                                putInt("index",chunks++)
                                putString("data",block.dropLast(pending.length))
                            })
                        }
                        require(pending.isEmpty())
                    }
                    response.putInt("chunks",chunks)
                }
                check(live())
                promise.resolve(response)
            }catch(_:java.net.SocketTimeoutException){
                promise.resolve(com.facebook.react.bridge.Arguments.createMap().apply{putInt("code",408)})
            }catch(_:Exception){
                promise.reject("UNAVAILABLE","Online model unavailable")
            }finally{
                generationCalls.remove(id,conn)
                runCatching { conn.disconnect() }
            }
        }.start()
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
