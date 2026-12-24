package ai.arman.personal

import java.io.File
import java.security.MessageDigest
import java.util.concurrent.CancellationException

// Isolated JVM file checks. No Android model or application files.
fun main(){
    val file=File.createTempFile("weight-io-", ".part")
    val body=ByteArray(9*1048576+79){ i -> (i*31+i/1024).toByte() }
    val sha=MessageDigest.getInstance("SHA-256").digest(body).joinToString(""){"%02x".format(it)}
    fun stage(bytes:ByteArray,active:()->Unit = {}){
        stageBundled(bytes.inputStream(),file,body.size.toLong(),sha,active)
    }
    try{
        stage(body)
        check(file.readBytes().contentEquals(body))
        check(runCatching { stage(body.copyOf(body.size-1)) }.isFailure)
        check(runCatching { stage(body.copyOf(body.size+1)) }.isFailure)
        check(runCatching { stage(body.clone().apply { this[lastIndex]=0 }) }.isFailure)
        var checks=0
        val interruption=runCatching { stage(body){ if(++checks==3)throw CancellationException() } }
        check(interruption.exceptionOrNull() is CancellationException && file.length()<body.size)
        stage(body)
        check(file.readBytes().contentEquals(body))
        val length=body.size.toLong()
        check(verifiedWeights(file,length,sha){})
        check(!verifiedWeights(file,length-1,sha){})
        check(!verifiedWeights(file,length,"0".repeat(64)){})
        checks=0
        val cancelled=runCatching { verifiedWeights(file,length,sha){ if(++checks==3)throw CancellationException() } }
        check(cancelled.exceptionOrNull() is CancellationException)
        check(verifiedWeights(file,length,sha){})
        checks=0
        check(!verifiedWeights(file,length,sha){
            if(++checks==3)check(file.setLastModified(file.lastModified()+5000))
        })
        check(file.readBytes().contentEquals(body))
        println("Verified staging, integrity, cancellation, metadata change and recovery")
    } finally { check(file.delete()) }
}
