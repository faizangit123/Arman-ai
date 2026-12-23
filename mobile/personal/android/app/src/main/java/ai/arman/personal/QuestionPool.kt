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
