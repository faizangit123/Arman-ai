package ai.arman.personal

import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

fun main(){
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
