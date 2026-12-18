package ai.arman.personal

import android.net.Uri
import android.util.Xml
import com.facebook.react.bridge.*
import org.xmlpull.v1.XmlPullParser
import java.net.URL
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicLong
import javax.net.ssl.HttpsURLConnection

class NewsModule(ctx:ReactApplicationContext):ReactContextBaseJavaModule(ctx) {
    override fun getName()="ArmanNews"
    private val io=Executors.newSingleThreadExecutor()
    private val generation=AtomicLong()
    @Volatile private var connection:HttpsURLConnection?=null
    @ReactMethod fun stopHeadlines(){
        generation.incrementAndGet()
        val active=connection?:return
        Thread { runCatching { active.disconnect() } }.start()
    }
    override fun invalidate(){stopHeadlines();io.shutdownNow();super.invalidate()}
    @ReactMethod fun headlines(topic:String,p:Promise){
        if(topic !in setOf("world","technology","business")){p.reject("TOPIC","Choose world, technology or business news.");return}
        val request=generation.incrementAndGet()
        io.execute {
            for(source in listOf("BBC News","The Guardian")) {
                if(generation.get()!=request)break
                try {
                    val feed=if(source=="BBC News") "https://feeds.bbci.co.uk/news/$topic/rss.xml" else "https://www.theguardian.com/$topic/rss"
                    val hosts=if(source=="BBC News") setOf("www.bbc.com","www.bbc.co.uk","bbc.com","bbc.co.uk") else setOf("www.theguardian.com","theguardian.com")
                    val conn=URL(feed).openConnection() as HttpsURLConnection
                    val stories=Arguments.createArray()
                    var count=0 // Reading a writable bridge array snapshots its contents.
                    try {
                        connection=conn
                        if(generation.get()!=request)break
                        conn.connectTimeout=7000;conn.readTimeout=9000;conn.instanceFollowRedirects=false
                        conn.setRequestProperty("User-Agent","ArmanPersonal/1.8")
                        check(conn.responseCode==200){"BBC News is unavailable."}
                        conn.inputStream.buffered().use { input ->
                            val xml=Xml.newPullParser()
                            xml.setFeature(XmlPullParser.FEATURE_PROCESS_DOCDECL,false)
                            xml.setInput(input,null)
                            var item=false;var title="";var url="";var date=""
                            while(generation.get()==request && xml.eventType!=XmlPullParser.END_DOCUMENT && count<5){
                                if(xml.eventType==XmlPullParser.START_TAG){
                                    when(xml.name){
                                        "item"->{item=true;title="";url="";date=""}
                                        "title"->if(item)title=xml.nextText().trim().take(300)
                                        "link"->if(item)url=xml.nextText().trim()
                                        "pubDate"->if(item)date=xml.nextText().trim().take(80)
                                    }
                                }else if(xml.eventType==XmlPullParser.END_TAG && xml.name=="item"){
                                    val uri=Uri.parse(url)
                                    if(title.isNotBlank() && uri.scheme=="https" && uri.host in hosts){
                                        stories.pushMap(Arguments.createMap().apply { putString("title",title);putString("url",url);putString("published",date); putString("source",source) })
                                        count++
                                    }
                                    item=false
                                }
                                xml.next()
                            }
                        }
                    }finally{connection=null;conn.disconnect()}
                    if(generation.get()!=request)break
                    check(count>0){"The feed contained no usable headlines."}
                    p.resolve(stories)
                    return@execute
                }catch(e:Exception){continue}
            }
            if(generation.get()!=request)p.reject("CANCELLED","Headline check stopped.")
            else p.reject("NEWS","Could not verify headlines from BBC News or The Guardian. Check your connection and try again.")
        }
    }
}
