package ai.arman.personal

import android.net.Uri
import android.util.Xml
import com.facebook.react.bridge.*
import org.xmlpull.v1.XmlPullParser
import java.net.URL
import java.util.concurrent.Executors
import javax.net.ssl.HttpsURLConnection

class NewsModule(ctx:ReactApplicationContext):ReactContextBaseJavaModule(ctx) {
    override fun getName()="ArmanNews"
    private val io=Executors.newSingleThreadExecutor()
    override fun invalidate(){io.shutdownNow();super.invalidate()}
    @ReactMethod fun headlines(topic:String,p:Promise){
        if(topic !in setOf("world","technology","business")){p.reject("TOPIC","Choose world, technology or business news.");return}
        io.execute {
            try {
                val conn=URL("https://feeds.bbci.co.uk/news/$topic/rss.xml").openConnection() as HttpsURLConnection
                val stories=Arguments.createArray()
                try {
                    conn.connectTimeout=7000;conn.readTimeout=9000;conn.instanceFollowRedirects=false
                    conn.setRequestProperty("User-Agent","ArmanPersonal/1.8")
                    check(conn.responseCode==200){"BBC News is unavailable."}
                    conn.inputStream.buffered().use { input ->
                        val xml=Xml.newPullParser()
                        xml.setFeature(XmlPullParser.FEATURE_PROCESS_DOCDECL,false)
                        xml.setInput(input,null)
                        var item=false;var title="";var url="";var date=""
                        while(xml.eventType!=XmlPullParser.END_DOCUMENT && stories.size()<5){
                            if(xml.eventType==XmlPullParser.START_TAG){
                                when(xml.name){
                                    "item"->{item=true;title="";url="";date=""}
                                    "title"->if(item)title=xml.nextText().trim().take(300)
                                    "link"->if(item)url=xml.nextText().trim()
                                    "pubDate"->if(item)date=xml.nextText().trim().take(80)
                                }
                            }else if(xml.eventType==XmlPullParser.END_TAG && xml.name=="item"){
                                val uri=Uri.parse(url)
                                if(title.isNotBlank() && uri.scheme=="https" && uri.host in setOf("www.bbc.com","www.bbc.co.uk","bbc.com","bbc.co.uk")){
                                    stories.pushMap(Arguments.createMap().apply { putString("title",title);putString("url",url);putString("published",date) })
                                }
                                item=false
                            }
                            xml.next()
                        }
                    }
                }finally{conn.disconnect()}
                check(stories.size()>0){"The feed contained no usable headlines."}
                p.resolve(stories)
            }catch(e:Exception){p.reject("NEWS","I couldn’t retrieve the BBC headlines. Check the connection and try again.",e)}
        }
    }
}
