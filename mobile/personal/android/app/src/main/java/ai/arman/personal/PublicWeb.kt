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
import java.io.IOException
import java.net.Proxy
import java.net.UnknownHostException
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicLong

/** Independent, anonymous client. Only public HTTPS addresses are eligible.
 * The DNS check uses the actual addresses returned to the socket client. */
internal class PublicWeb {
    private val io=QuestionPool()
    fun capacity(workers:Int){io.resize(workers)}
    fun timing(group:String)=io.take(group)
    private val generation=AtomicLong()
    // Opaque per-question IDs are never sent to providers. Each request
    // registers before entering the pool, including queued page reads.
    private inner class Ticket(val branch:String?,promise:Promise) {
        val clock=io.admit(branch?.substringBefore('-'))
        val version=generation.get()
        val completion=ReadCompletion { promise.reject("STOPPED","Stopped") }
        @Volatile var call:Call?=null
        lateinit var work:Runnable
        fun active()=completion.active() && version==generation.get()
        fun finish(deliver:()->Unit)=completion.settle({version==generation.get()},deliver)
        fun cancel(){
            completion.cancel()
            call?.cancel()
            if(io.remove(work))tickets.remove(this)
        }
    }
    private val tickets=ConcurrentHashMap.newKeySet<Ticket>()
    private var lastSearch=0L
    @Synchronized private fun pace(ticket:Ticket){
        val gap=1050L-(android.os.SystemClock.elapsedRealtime()-lastSearch)
        if(gap>0)Thread.sleep(gap)
        check(ticket.active())
        lastSearch=android.os.SystemClock.elapsedRealtime()
    }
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
    private fun merchantRestricted(host:String)=Regex("""(?:^|\.)(?:amazon\.[a-z.]+|flipkart\.com|amzn\.to)$""").containsMatchIn(host)

    // A missing robots file (404) is distinct from an inaccessible policy.
    // For product discovery, decline unsupported patterns rather than guessing.
    private fun permittedOffer(url:HttpUrl,ticket:Ticket):Boolean{
        val rules=try{
            read(url.newBuilder().encodedPath("/robots.txt").query(null).build(),false,ticket,policy=true)
        }catch(e:HttpFailure){if(e.code==404)return true else throw e}
        var active=false
        var hasRule=false
        val path=url.encodedPath
        for(line in rules.lineSequence()){
            val part=line.substringBefore('#').trim()
            val name=part.substringBefore(':').trim().lowercase()
            val value=part.substringAfter(':',"").trim()
            if(name=="user-agent"){
                if(hasRule){active=false;hasRule=false}
                active=active||value=="*"||value.equals("ArmanPersonal",true)
            }else if(name=="allow"||name=="disallow"||name=="crawl-delay"){
                hasRule=true
                if(!active||value.isEmpty())continue
                if(name=="crawl-delay")return false
                if(name!="disallow")continue
                val prefix=value.substringBefore('*').removeSuffix("$")
                if(path.startsWith(prefix))return false
            }
        }
        return true
    }

    private fun read(url:HttpUrl,json:Boolean,ticket:Ticket,offer:Boolean=false,policy:Boolean=false):String{
        require(!merchantRestricted(url.host))
        if(offer){
            require(url.query==null && Regex("""/(?:products?|p|item|shop|buy|store)/""",RegexOption.IGNORE_CASE).containsMatchIn(url.encodedPath))
        }
        if(offer&&!permittedOffer(url,ticket))throw HttpFailure(403)
        val request=Request.Builder().url(url)
            .header("User-Agent","ArmanPersonal/1.25.1 (Android public research reader)")
            .header("Accept",if(policy)"text/plain" else if(json)"application/json" else "text/html,application/xhtml+xml")
            .header("Cache-Control","no-cache").build()
        val call=client.newCall(request)
        ticket.call=call
        try{
            check(ticket.active())
            return io.observed(ticket.clock) {
                check(ticket.active())
                call.execute().use { r->
                    if(r.code!=200)throw HttpFailure(r.code)
                    val body=requireNotNull(r.body)
                    val mime=body.contentType()
                    if(policy)require(mime?.type=="text"&&mime.subtype=="plain")
                    else if(json)require(mime?.subtype=="json"||url.host=="wiby.me")
                    else require(mime?.subtype=="html"||mime?.subtype=="xhtml+xml")
                    val limit=if(policy)256000L else if(json)512000L else if(offer)3500001L else 1600000L
                    val source=body.source()
                    source.request(limit)
                    val size=minOf(limit,source.buffer.size)
                    if(json||offer||policy)require(size<limit)
                    source.readString(size,mime?.charset()?:Charsets.UTF_8)
                }
            }
        }finally{ticket.call=null}
    }
    private class HttpFailure(val code:Int):Exception()
    private val hidden=Regex("""(?is)<(script|style|nav|footer|form|aside|noscript|svg)\b[^>]*>.*?</\1\s*>""")
    private val shortHours=Regex("""(?i)\b(?:mon|tue|wed|thu|fri|sat|sun)(?:day|sday|nesday|rsday|urday)?\b""")
    private val sectionBreak=Regex("""(?i)</?(?:section|article|header|main|h[1-6]|p|dt|dd|li|tr|dl)\b""")
    private val paragraphs=Regex("""(?is)<(p|li|dt|dd|h[1-6]|title|tr)\b[^>]*>(.{0,5000}?)</\1\s*>""")
    private val date=Regex("""(?i)["']?datePublished["']?\s*:\s*["']([0-9T:+.Z-]{10,35})""")
    private val tag=Regex("""<[^>]{0,500}>""")
    private fun plain(html:String)=Html.fromHtml(tag.replace(html," "),Html.FROM_HTML_MODE_COMPACT)
        .toString().replace(Regex("""\s+""")," ").trim()
    fun request(kind:String,query:String,p:Promise,branch:String?=null){
        val ticket=Ticket(branch,p)
        ticket.work=Runnable {
            try{
                check(ticket.active())
                val offer=kind=="offer"
                val page=kind=="page"||offer
                require(page||query.length in 2..150)
                if(kind=="mwmbl"||kind=="wiby")require(eligibleDiscoveryTerms(query))
                val url=when(kind){
                    "mwmbl"->target("https://api.mwmbl.org/api/v2/search/").newBuilder().addQueryParameter("q",query).build()
                    "wiby"->target("https://wiby.me/json/").newBuilder().addQueryParameter("q",query).build()
                    "geocode"->{
                        require(Regex("""[\p{L}\p{M} .'-]{2,54}""").matches(query))
                        val language=if(query.any { it.code in 0x900..0x97f })"hi" else "en"
                        target("https://geocoding-api.open-meteo.com/v1/search").newBuilder()
                            .addQueryParameter("name",query).addQueryParameter("count","5")
                            .addQueryParameter("language",language).build()
                    }
                    "forecast"->{
                        val point=query.split(',')
                        require(point.size==2 && point.all { Regex("""-?\d{1,3}\.\d{3}""").matches(it) })
                        require(point[0].toDouble() in -90.0..90.0 && point[1].toDouble() in -180.0..180.0)
                        target("https://api.open-meteo.com/v1/forecast").newBuilder()
                            .addQueryParameter("latitude",point[0]).addQueryParameter("longitude",point[1])
                            .addQueryParameter("daily","rain_sum,showers_sum").addQueryParameter("timezone","auto")
                            .addQueryParameter("forecast_days","3").build()
                    }
                    "page","offer"->target(query)
                    else->throw IllegalArgumentException()
                }
                if(kind=="mwmbl")pace(ticket)
                val body=read(url,!page,ticket,offer)
                val result=Arguments.createMap()
                result.putDouble("checked",System.currentTimeMillis().toDouble())
                if(offer){
                    // Only pass bounded metadata to JS. Never forward page scripts,
                    // cookies or a partial set of potentially conflicting products.
                    val metadata=StringBuilder()
                    val scripts=Regex("""<script\b[^>]{0,1024}\btype\s*=\s*["']application/ld\+json["'][^>]{0,1024}>([\s\S]*?)</script\s*>""",RegexOption.IGNORE_CASE)
                    for(script in scripts.findAll(body)){
                        check(ticket.active())
                        val block=script.groupValues[1]
                        require(metadata.length+block.length<200000)
                        metadata.append("<script type=\"application/ld+json\">").append(block).append("</script>")
                    }
                    // A malformed/truncated block could conceal a second price.
                    val markers=Regex("""application/ld\+json""",RegexOption.IGNORE_CASE)
                    require(markers.findAll(body).count()==markers.findAll(metadata).count())
                    result.putString("html",metadata.toString())
                }
                else if(!page)result.putString("json",body)
                else{
                    val clean=hidden.replace(body," ")
                    val lines=Arguments.createArray()
                    val headings=Arguments.createArray()
                    val glosses=Arguments.createArray()
                    var term=false
                    var heading=""
                    var boundary=0
                    var title=""
                    var n=0
                    for(m in paragraphs.findAll(clean)){
                        check(ticket.active())
                        // Only the adjacent paragraph can inherit an explicit
                        // heading. Never import the page title or a former section.
                        val gap=clean.substring(boundary,m.range.first)
                        boundary=m.range.last+1
                        if(gap.length>512||sectionBreak.containsMatchIn(gap)||plain(gap).isNotBlank())heading=""
                        val text=plain(m.groupValues[2])
                        val kind=m.groupValues[1].lowercase()
                        if(kind=="title"||kind=="dt"||kind.startsWith("h")){
                            term=kind=="dt"
                            if((kind=="title"||kind=="h1")&&title.isEmpty())title=text.take(160)
                            heading=if(kind!="title"&&text.length in 2..140)text else ""
                            continue
                        }
                        val glossary=term&&kind=="dd"&&heading.isNotEmpty()
                        val subject=if(glossary||!term&&(kind=="p"||kind=="dd"))heading else ""
                        term=false
                        heading=""
                        if(text.length>=30||subject.isNotEmpty()&&text.length>=16||text.length>=8&&shortHours.containsMatchIn(text)){
                            val clipped=if(text.length<=1000)text else text.take(1000).let {
                                val end=it.lastIndexOfAny(charArrayOf('.','!','?','।'))
                                if(end<30)"" else it.take(end+1)
                            }
                            if(clipped.isEmpty())continue
                            glosses.pushBoolean(glossary)
                            headings.pushString(subject)
                            lines.pushString(clipped)
                            if(++n>=55)break
                        }
                    }
                    result.putString("title",title)
                    result.putString("published",date.find(body)?.groupValues?.get(1))
                    result.putArray("lines",lines)
                    result.putArray("headings",headings)
                    result.putArray("glosses",glosses)
                }
                ticket.finish { p.resolve(result) }
            }catch(e:Exception){
                val reason=when(e){
                    is HttpFailure->"HTTP_"+e.code
                    is java.io.InterruptedIOException->"TIMEOUT"
                    is UnknownHostException->"NETWORK"
                    is IOException->"NETWORK"
                    else->"UNAVAILABLE"
                }
                ticket.finish { p.reject(reason,"No verified public content") }
            }finally{ tickets.remove(ticket) }
        }
        tickets.add(ticket)
        try {
            if(ticket.active())io.submit(ticket.work)
            // A stop may race admission before the work entered the queue.
            if(!ticket.active()){
                ticket.cancel()
                tickets.remove(ticket)
            }
        }catch(e:java.util.concurrent.RejectedExecutionException){
            tickets.remove(ticket)
            ticket.cancel()
        }
    }
    fun stopBranch(id:String){
        tickets.forEach { if(it.branch==id)it.cancel() }
    }
    fun stop(){
        val current=generation.incrementAndGet()
        tickets.forEach { if(it.version<current)it.cancel() }
    }
    fun close(){stop();io.shutdownNow();client.connectionPool.evictAll()}
}
