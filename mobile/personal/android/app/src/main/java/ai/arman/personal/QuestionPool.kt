package ai.arman.personal

import java.util.concurrent.ArrayBlockingQueue
import java.util.concurrent.ThreadPoolExecutor
import java.util.concurrent.TimeUnit

/** A question may fan out to multiple providers and pages. Limit actual
 * blocking workers as well as JS jobs. Metrics count attempted HTTP calls,
 * including failures. They are never evidence that a page was received. */
internal class QuestionPool(private val now:()->Long={System.nanoTime()/1_000_000}){
    private val io=ThreadPoolExecutor(1,1,30L,TimeUnit.SECONDS,ArrayBlockingQueue(32))
    private val recent=linkedMapOf<String,Summary>()
    data class Summary(var attempted:Int=0,var peak:Int=0,var active:Int=0,var longestWaitMs:Long=0)
    class Entry(val queued:Long,val group:Summary)
    fun execute(work:()->Unit){io.execute(work)}
    fun submit(work:Runnable){io.execute(work)}
    fun remove(work:Runnable)=io.remove(work)
    fun shutdownNow(){io.shutdownNow()}
    @Synchronized fun resize(limit:Int){
        val bounded=limit.coerceIn(1,3)
        if(io.maximumPoolSize<bounded)io.maximumPoolSize=bounded
        io.corePoolSize=bounded
        io.maximumPoolSize=bounded
    }
    @Synchronized fun admit(group:String?):Entry?{
        if(group==null)return null
        val stats=recent.getOrPut(group){Summary()}
        if(recent.size>8)recent.remove(recent.keys.first())
        return Entry(now(),stats)
    }
    @Synchronized fun take(id:String)=recent.remove(id)?.copy()
    fun <T> observed(entry:Entry?,read:()->T):T{
        if(entry==null)return read()
        val stats=entry.group
        synchronized(this){
            stats.attempted++
            stats.active++
            stats.peak=maxOf(stats.peak,stats.active)
            stats.longestWaitMs=maxOf(stats.longestWaitMs,now()-entry.queued)
        }
        return try{read()}finally{synchronized(this){stats.active--}}
    }
}

/** One terminal callback for a queued or running read. No prior result,
 * provider body or user terms are kept in this gate. */
internal class ReadCompletion(private val stopped:()->Unit) {
    private val closed=java.util.concurrent.atomic.AtomicBoolean()
    fun active()=!closed.get()
    fun settle(valid:()->Boolean, deliver:()->Unit){
        if(closed.compareAndSet(false,true)){
            if(valid())deliver() else stopped()
        }
    }
    fun cancel(){if(closed.compareAndSet(false,true))stopped()}
}

/** A second check at the provider boundary catches identifiers that
 * survive normalization, including Unicode digits and invisible breaks. */
internal fun eligibleDiscoveryTerms(raw:String):Boolean{
    if(raw.length !in 2..150)return false
    val terms=java.text.Normalizer.normalize(raw,java.text.Normalizer.Form.NFKC)
    if(terms.length !in 2..150 || terms!=terms.trim())return false
    if(Regex("""[\p{C}@\\/:=_#&%<>]|\p{Zl}|\p{Zp}|(?:\p{Nd}[\p{Zs}.,()+-]*){7,}|[a-zA-Z0-9]{28,}""").containsMatchIn(terms))return false
    return terms.any { it.isLetter() }
}
