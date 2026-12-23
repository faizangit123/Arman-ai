package ai.arman.personal

import android.net.Uri
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.util.Xml
import com.facebook.react.bridge.*
import org.xmlpull.v1.XmlPullParser
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.net.URL
import java.text.SimpleDateFormat
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicLong
import javax.net.ssl.HttpsURLConnection

/** RSS topic filtering stays local. PublicWeb receives only public queries and eligible links. */
class NewsModule(ctx:ReactApplicationContext):ReactContextBaseJavaModule(ctx) {
    override fun getName()="ArmanNews"
    private val workers=Executors.newFixedThreadPool(2)
    private val generation=AtomicLong()
    private val active=ConcurrentHashMap.newKeySet<HttpsURLConnection>()
    private data class Item(val title:String,val url:String,val published:String,val timestamp:Long,val summary:String)
    private data class Feed(val source:String,val checked:Long,val status:String,val items:List<Item> = emptyList())

    @ReactMethod fun stopHeadlines(){
        generation.incrementAndGet()
        val connections=active.toList()
        if(connections.isNotEmpty())Thread { connections.forEach { runCatching { it.disconnect() } } }.start()
    }
    // No identity, battery history or network identifiers leave this process.
    @ReactMethod fun readCapacity(p:Promise){
        val capacity=runCatching {
            val context=reactApplicationContext
            val activity=context.getSystemService(android.app.ActivityManager::class.java)
            val memory=android.app.ActivityManager.MemoryInfo()
            activity.getMemoryInfo(memory)
            val power=context.getSystemService(android.os.PowerManager::class.java)
            val battery=context.getSystemService(android.os.BatteryManager::class.java)
            val level=battery.getIntProperty(android.os.BatteryManager.BATTERY_PROPERTY_CAPACITY)
            val connectivity=context.getSystemService(ConnectivityManager::class.java)
            val thermal=android.os.Build.VERSION.SDK_INT>=29&&
                power.currentThermalStatus>=android.os.PowerManager.THERMAL_STATUS_MODERATE
            val constrained=activity.isLowRamDevice||memory.lowMemory||
                memory.availMem<maxOf(memory.threshold*2,512L*1024*1024)||
                power.isPowerSaveMode||thermal||(level in 0..15&&!battery.isCharging)
            val workers=if(constrained)1 else Runtime.getRuntime().availableProcessors().coerceIn(1,3)
            val limit=if(connectivity.isActiveNetworkMetered)1 else workers
            // The inner page fan-out shares the same admission limit as
            // the outer dispatcher, even across independent questions.
            web.capacity(limit)
            Arguments.createMap().apply{
                putInt("local",workers)
                putInt("web",limit)
            }
        }.getOrNull()
        if(capacity==null)web.capacity(1)
        p.resolve(capacity)
    }
    private val web=PublicWeb()
    @ReactMethod fun publicRead(kind:String,query:String,p:Promise){
        if(!online())p.reject("OFFLINE","No network.") else web.request(kind,query,p)
    }
    @ReactMethod fun readQuestion(id:String,kind:String,query:String,p:Promise){
        when {
            !id.matches(Regex("[0-9-]{3,48}")) -> p.reject("INVALID","Missing question ID.")
            !online() -> p.reject("OFFLINE","No network.")
            else -> web.request(kind,query,p,id)
        }
    }
    @ReactMethod fun stopQuestion(id:String){web.stopBranch(id)}
    @ReactMethod fun questionTiming(group:String,p:Promise){
        val summary=web.timing(group)
        if(summary==null){p.resolve(null);return}
        p.resolve(Arguments.createMap().apply{
            putInt("attempted",summary.attempted)
            putInt("peak",summary.peak)
            putInt("active",summary.active)
            putDouble("longestWaitMs",summary.longestWaitMs.toDouble())
        })
    }
    @ReactMethod fun stopPublicRead(){web.stop();generation.incrementAndGet()}
    override fun invalidate(){stopHeadlines();web.close();workers.shutdownNow();super.invalidate()}

    private fun parse(bytes:ByteArray,hosts:Set<String>,request:Long):List<Item>{
        val parser=Xml.newPullParser()
        parser.setFeature(XmlPullParser.FEATURE_PROCESS_DOCDECL,false)
        parser.setInput(ByteArrayInputStream(bytes),null)
        val format=SimpleDateFormat("EEE, dd MMM yyyy HH:mm:ss Z",Locale.US).apply { isLenient=false }
        val results=mutableListOf<Item>()
        var itemDepth=-1
        var title=""
        var url=""
        var date=""
        var summary=""
        while(request==generation.get()&&parser.eventType!=XmlPullParser.END_DOCUMENT&&results.size<24){
            if(parser.eventType==XmlPullParser.START_TAG){
                if(parser.name=="item"){
                    itemDepth=parser.depth
                    title="";url="";date="";summary=""
                }else if(itemDepth>0&&parser.depth==itemDepth+1&&parser.prefix.isNullOrEmpty()){
                    when(parser.name){
                        "title"->title=parser.nextText().trim().take(300)
                        "link"->url=parser.nextText().trim()
                        "pubDate"->date=parser.nextText().trim().take(80)
                        "description"->summary=parser.nextText().take(1200)
                    }
                }
            }else if(parser.eventType==XmlPullParser.END_TAG&&parser.name=="item"){
                val uri=Uri.parse(url)
                val stamp=runCatching { format.parse(date)?.time }.getOrNull()
                if(title.isNotBlank()&&url.length<=2048&&uri.scheme=="https"&&uri.encodedAuthority in hosts&&
                    url.none { it.isWhitespace()||it.isISOControl()||it=='\\' }&&results.none { it.url==url }){
                    results.add(Item(title,url,date,stamp?:0L,summary))
                }
                itemDepth=-1
            }
            parser.next()
        }
        return results
    }

    private fun fetch(source:String,topic:String,request:Long):Feed{
        val bbc=source=="BBC News"
        val endpoint=if(bbc)"https://feeds.bbci.co.uk/news/$topic/rss.xml" else "https://www.theguardian.com/$topic/rss"
        val hosts=if(bbc)setOf("www.bbc.com","www.bbc.co.uk","bbc.com","bbc.co.uk") else setOf("www.theguardian.com","theguardian.com")
        val conn=URL(endpoint).openConnection() as HttpsURLConnection
        active.add(conn)
        try{
            check(request==generation.get())
            conn.useCaches=false
            conn.instanceFollowRedirects=false
            conn.connectTimeout=5000
            conn.readTimeout=6000
            conn.setRequestProperty("User-Agent","ArmanPersonal/1.25.1 (Android RSS reader)")
            conn.setRequestProperty("Cache-Control","no-cache")
            val code=conn.responseCode
            if(code!=200)return Feed(source,System.currentTimeMillis(),"HTTP $code")
            val max=1024*1024
            if(conn.contentLength>max)return Feed(source,System.currentTimeMillis(),"oversized")
            val body=ByteArrayOutputStream()
            val buffer=ByteArray(8192)
            conn.inputStream.buffered().use { input ->
                while(request==generation.get()){
                    val n=input.read(buffer)
                    if(n<0)break
                    if(body.size()+n>max)return Feed(source,System.currentTimeMillis(),"oversized")
                    body.write(buffer,0,n)
                }
            }
            val items=parse(body.toByteArray(),hosts,request)
            return Feed(source,System.currentTimeMillis(),if(items.isEmpty())"no usable entries" else "ok",items)
        }catch(_:java.net.SocketTimeoutException){return Feed(source,System.currentTimeMillis(),"timed out")}
        catch(_:java.net.UnknownHostException){return Feed(source,System.currentTimeMillis(),"network unavailable")}
        catch(_:javax.net.ssl.SSLException){return Feed(source,System.currentTimeMillis(),"secure connection failed")}
        catch(_:Exception){return Feed(source,System.currentTimeMillis(),"unavailable")}
        finally{active.remove(conn);conn.disconnect()}
    }

    private fun online():Boolean {
        val network=reactApplicationContext.getSystemService(ConnectivityManager::class.java)
        return network?.getNetworkCapabilities(network.activeNetwork)?.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)==true
    }

    @ReactMethod fun waitForConnection(p:Promise){
        val ticket=generation.get()
        workers.execute {
            val connected=runCatching {
                for(i in 1..40){
                    if(ticket!=generation.get()||online())break
                    Thread.sleep(500)
                }
                ticket==generation.get()&&online()
            }.getOrDefault(false)
            p.resolve(connected)
        }
    }
    @ReactMethod fun headlines(topic:String,p:Promise)=query(topic,p,false)
    @ReactMethod fun compareHeadlines(topic:String,p:Promise)=query(topic,p,true)
    private fun query(topic:String,p:Promise,both:Boolean){
        if(topic !in setOf("world","technology","business")){p.reject("TOPIC","Choose world, technology or business news.");return}
        stopHeadlines()
        val request=generation.get()
        if(!online()){p.reject("OFFLINE","No active network.");return}
        val feeds=arrayOfNulls<Feed>(2)
        listOf("BBC News","The Guardian").forEachIndexed { index,source ->
            workers.execute {
                val feed=runCatching { fetch(source,topic,request) }.getOrElse { Feed(source,System.currentTimeMillis(),"unavailable") }
                synchronized(feeds){
                    feeds[index]=feed
                    if(feeds.any { it==null })return@synchronized
                    if(generation.get()!=request){p.reject("STOPPED","Headline check stopped.");return@synchronized}
                    val output=Arguments.createArray()
                    for(f in feeds.filterNotNull()){
                        val entries=Arguments.createArray()
                        for(item in f.items.take(if(both)24 else 5)){
                            entries.pushMap(Arguments.createMap().apply {
                                putString("source",f.source);putString("title",item.title);putString("url",item.url)
                                putString("published",item.published);putDouble("timestamp",item.timestamp.toDouble())
                                putString("summary",item.summary)
                            })
                        }
                        if(both)output.pushMap(Arguments.createMap().apply {
                            putString("source",f.source);putDouble("checked",f.checked.toDouble())
                            putString("status",f.status);putArray("items",entries)
                        })else if(f.items.isNotEmpty()){p.resolve(entries);return@synchronized}
                    }
                    if(both)p.resolve(output) else p.reject("NEWS","No usable headlines. Check your connection.")
                }
            }
        }
    }
}
