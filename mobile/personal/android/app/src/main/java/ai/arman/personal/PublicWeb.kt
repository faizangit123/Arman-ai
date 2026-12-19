package ai.arman.personal

import android.text.Html
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import okhttp3.Call
import okhttp3.Dns
import okhttp3.HttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.OkHttpClient
import okhttp3.Request
import java.net.InetAddress
import java.net.Proxy
import java.net.UnknownHostException
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicLong

/** Independent, anonymous client. Only public HTTPS addresses are eligible.
 * The DNS check uses the actual addresses returned to the socket client. */
internal class PublicWeb {
    private val io=Executors.newFixedThreadPool(4)
    private val generation=AtomicLong()
    private val active=ConcurrentHashMap.newKeySet<Call>()
    private val client=OkHttpClient.Builder()
        .proxy(Proxy.NO_PROXY).followRedirects(false).followSslRedirects(false)
        .retryOnConnectionFailure(false)
        .dns(object:Dns{
            override fun lookup(hostname:String):List<InetAddress>{
                val addresses=Dns.SYSTEM.lookup(hostname)
                if(addresses.isEmpty()||addresses.any { !publicAddress(it) })throw UnknownHostException("Not a public host")
                return addresses
            }
        }).connectTimeout(5,TimeUnit.SECONDS).readTimeout(6,TimeUnit.SECONDS).callTimeout(9,TimeUnit.SECONDS).build()

    private fun publicAddress(ip:InetAddress):Boolean{
        if(ip.isAnyLocalAddress||ip.isLoopbackAddress||ip.isLinkLocalAddress||ip.isSiteLocalAddress||ip.isMulticastAddress)return false
        val b=ip.address.map { it.toInt() and 255 }
        if(b.size==16)return b[0] in 32..63&&!(b[0]==32&&b[1]==2)&&
            !(b[0]==32&&b[1]==1&&((b[2]==0&&b[3]<=31)||(b[2]==13&&b[3]==184)))
        return b.size==4&&b[0] in 1..223&&!(b[0]==100&&b[1] in 64..127)&&
            !(b[0]==192&&b[1]==0)&&!(b[0]==198&&b[1] in 18..19)&&
            !(b[0]==198&&b[1]==51&&b[2]==100)&&!(b[0]==203&&b[1]==0&&b[2]==113)
    }
    private fun target(raw:String):HttpUrl{
        val url=requireNotNull(raw.toHttpUrlOrNull())
        require(raw.length<=1800&&raw.startsWith("https://")&&url.isHttps&&url.port==443&&
            url.username.isEmpty()&&url.password.isEmpty()&&url.fragment==null&&
            Regex("""^[a-z0-9.-]+\.[a-z]{2,63}$""").matches(url.host)&&
            listOf(".local",".localhost",".internal",".lan",".home",".arpa").none { url.host.endsWith(it) }&&
            raw.none { it.isISOControl()||it.isWhitespace()||it=='\\' })
        return url
    }
    private fun read(url:HttpUrl,json:Boolean,ticket:Long):String{
        val request=Request.Builder().url(url)
            .header("User-Agent","ArmanPersonal/1.25.1 (Android public research reader)")
            .header("Accept",if(json)"application/json" else "text/html,application/xhtml+xml")
            .header("Cache-Control","no-cache").build()
        val call=client.newCall(request)
        active.add(call)
        try{
            check(ticket==generation.get())
            return call.execute().use { r->
                if(r.code!=200)throw HttpFailure(r.code)
                val body=requireNotNull(r.body)
                val mime=body.contentType()
                if(json)require(mime?.subtype=="json"||url.host=="wiby.me")
                else require(mime?.subtype=="html"||mime?.subtype=="xhtml+xml")
                val limit=if(json)512000L else 1600000L
                val source=body.source()
                source.request(limit)
                val size=minOf(limit,source.buffer.size)
                if(json)require(size<limit)
                source.readString(size,mime?.charset()?:Charsets.UTF_8)
            }
        }finally{active.remove(call)}
    }
    private class HttpFailure(val code:Int):Exception()
    private val hidden=Regex("""(?is)<(script|style|nav|footer|form|aside|noscript|svg)\b[^>]*>.*?</\1\s*>""")
    private val paragraphs=Regex("""(?is)<(p|li|dd|h1|title|tr)\b[^>]*>(.{1,5000}?)</\1\s*>""")
    private val date=Regex("""(?i)["']?datePublished["']?\s*:\s*["']([0-9T:+.Z-]{10,35})""")
    private val tag=Regex("""<[^>]{0,500}>""")
    private fun plain(html:String)=Html.fromHtml(tag.replace(html," "),Html.FROM_HTML_MODE_COMPACT)
        .toString().replace(Regex("""\s+""")," ").trim()
    fun request(kind:String,query:String,p:Promise){
        val ticket=generation.get()
        io.execute {
            try{
                val page=kind=="page"
                require(page||query.length in 2..150)
                val url=when(kind){
                    "mwmbl"->target("https://api.mwmbl.org/api/v2/search/").newBuilder().addQueryParameter("q",query).build()
                    "wiby"->target("https://wiby.me/json/").newBuilder().addQueryParameter("q",query).build()
                    "page"->target(query)
                    else->throw IllegalArgumentException()
                }
                val body=read(url,!page,ticket)
                val result=Arguments.createMap()
                result.putDouble("checked",System.currentTimeMillis().toDouble())
                if(!page)result.putString("json",body)
                else{
                    val clean=hidden.replace(body," ")
                    val lines=Arguments.createArray()
                    var title=""
                    var n=0
                    for(m in paragraphs.findAll(clean)){
                        check(ticket==generation.get())
                        val text=plain(m.groupValues[2])
                        if(m.groupValues[1].lowercase() in setOf("title","h1")){
                            if(title.isEmpty())title=text.take(160)
                        }else if(text.length>=35){
                            lines.pushString(text.take(1000))
                            if(++n>=55)break
                        }
                    }
                    result.putString("title",title)
                    result.putString("published",date.find(body)?.groupValues?.get(1))
                    result.putArray("lines",lines)
                }
                if(ticket==generation.get())p.resolve(result) else p.reject("STOPPED","Stopped")
            }catch(e:Exception){
                val reason=when(e){
                    is HttpFailure->"HTTP_"+e.code
                    is java.io.InterruptedIOException->"TIMEOUT"
                    is UnknownHostException->"NETWORK"
                    else->"UNAVAILABLE"
                }
                p.reject(reason,"No verified public content")
            }
        }
    }
    fun stop(){
        generation.incrementAndGet()
        active.forEach { it.cancel() }
    }
    fun close(){stop();io.shutdownNow();client.connectionPool.evictAll()}
}
