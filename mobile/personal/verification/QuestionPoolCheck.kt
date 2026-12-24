package ai.arman.personal

import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

fun main(){
    val pool=QuestionPool()
    val running=CountDownLatch(1)
    val drain=CountDownLatch(1)
    try{
        pool.execute { running.countDown(); drain.await(5,TimeUnit.SECONDS) }
        check(running.await(5,TimeUnit.SECONDS))
        val callbacks=mutableListOf<String>()
        val gate=ReadCompletion { callbacks.add("stopped") }
        val blocked=Runnable { gate.settle({true}){callbacks.add("late")} }
        pool.submit(blocked)
        gate.cancel()
        check(pool.remove(blocked))
        gate.cancel()
        blocked.run()
        check(callbacks==listOf("stopped"))
        val other=ReadCompletion { callbacks.add("wrong") }
        val delivered=CountDownLatch(1)
        pool.submit(Runnable { other.settle({true}){callbacks.add("ready");delivered.countDown()} })
        drain.countDown()
        check(delivered.await(5,TimeUnit.SECONDS))
        other.cancel()
        check(callbacks==listOf("stopped","ready"))
        val stale=ReadCompletion { callbacks.add("stale") }
        stale.settle({false}){error("obsolete generation")}
        stale.cancel()
        check(callbacks.last()=="stale"&&callbacks.size==3)
    }finally{drain.countDown();pool.shutdownNow()}
    for(term in listOf("tides", "चंद्र ग्रहण", "yellowstone 2025", "mRNA technology"))
        check(eligibleDiscoveryTerms(term))
    for(term in listOf("person＠test", "token=confidential", "key\u200bword", "tel (१२३) ४५६-७८", "12345678"))
        check(!eligibleDiscoveryTerms(term))
    println("Verified selective cancellation, independent completion, stale callbacks and public term bounds")
    for(limit in listOf(1,2,3)){
        var time=10L
        val pool=QuestionPool{time}
        val entered=CountDownLatch(limit)
        val resume=CountDownLatch(1)
        val done=CountDownLatch(9)
        pool.resize(limit)
        try {
            repeat(9){ n->
                val ref=pool.admit("1")
                pool.execute {
                    try {
                        pool.observed(ref){
                            entered.countDown()
                            check(resume.await(5,TimeUnit.SECONDS))
                            if(n==2)throw java.io.IOException()
                        }
                    } catch(_:java.io.IOException){} finally {done.countDown()}
                }
            }
            check(entered.await(5,TimeUnit.SECONDS))
            time=56L
            resume.countDown()
            check(done.await(5,TimeUnit.SECONDS))
            val sample=checkNotNull(pool.take("1"))
            check(sample.peak==limit&&sample.attempted==9&&sample.active==0&&sample.longestWaitMs==46L)
            check(pool.take("1")==null)
            println("Host pool limit "+limit+" peak "+sample.peak+" attempts "+sample.attempted)
        } finally {resume.countDown();pool.shutdownNow()}
    }
}
