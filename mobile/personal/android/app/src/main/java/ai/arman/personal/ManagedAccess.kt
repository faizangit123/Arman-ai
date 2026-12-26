package ai.arman.personal

import android.content.Context
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.google.android.play.core.integrity.IntegrityManagerFactory
import com.google.android.play.core.integrity.IntegrityTokenRequest
import com.google.android.gms.tasks.Tasks
import java.net.URL
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicLong
import javax.net.ssl.HttpsURLConnection
import org.json.JSONObject

/** Only the owner build origin is reachable. The Play verdict never
 * enters the React tree or normal dialogue. Cancellation and pause share
 * the same connection registry as direct generation. */
internal class ManagedAccess(
    private val context: Context,
    private val calls: ConcurrentHashMap<String,HttpsURLConnection>,
    private val epoch: AtomicLong
) {
    private val executor = java.util.concurrent.Executors.newSingleThreadExecutor()
    private val capability = Regex("[A-Za-z0-9_-]{43}")
    fun request(id:String, action:String, token:String, body:String, promise:Promise) {
        val origin = BuildConfig.MANAGED_ORIGIN
        val ticket = epoch.get()
        val enrolling = action == "enroll"
        if (origin.isEmpty() || action !in setOf("challenge","enroll","renew","answer","revoke") ||
            body.length > 5000 || id.length !in 1..100 ||
            (if (action=="challenge") token.isNotEmpty() else !capability.matches(token))) {
            promise.resolve(null);return
        }
        val conn = URL("$origin/managed/v1/$action").openConnection() as HttpsURLConnection
        if (calls.putIfAbsent(id,conn)!=null) { conn.disconnect();promise.resolve(null);return }
        executor.execute {
            fun live() = ticket == epoch.get() && calls[id] === conn
            try {
                check(live())
                val json = when(action) {
                    "enroll" -> {
                        val request = IntegrityTokenRequest.builder().setNonce(token).build()
                        val result = Tasks.await(IntegrityManagerFactory.create(context)
                            .requestIntegrityToken(request), 12, TimeUnit.SECONDS)
                        JSONObject().put("attestation",result.token()).toString()
                    }
                    "answer" -> body
                    else -> "{}"
                }
                check(live())
                conn.instanceFollowRedirects=false
                conn.useCaches=false
                conn.connectTimeout=2500
                conn.readTimeout=if (enrolling) 8000 else 6500
                conn.requestMethod="POST"
                conn.setRequestProperty("Content-Type","application/json")
                if(token.isNotEmpty())conn.setRequestProperty("Authorization","Bearer $token")
                conn.doOutput=true
                val data=json.toByteArray(Charsets.UTF_8)
                conn.setFixedLengthStreamingMode(data.size)
                conn.outputStream.use { check(live());it.write(data) }
                val status=conn.responseCode
                val reply=if(status==200)conn.inputStream.bufferedReader(Charsets.UTF_8).use { source ->
                    val out=StringBuilder()
                    val block=CharArray(2048)
                    while(true){
                        check(live())
                        val count=source.read(block)
                        if(count<0)break
                        check(out.length+count<=32768)
                        out.append(block,0,count)
                    }
                    out.toString()
                } else ""
                check(live())
                promise.resolve(Arguments.createMap().apply {putInt("code",status);putString("body",reply)})
            } catch (_:Exception) {
                promise.resolve(null)
            } finally {
                calls.remove(id,conn)
                conn.disconnect()
            }
        }
    }
}
