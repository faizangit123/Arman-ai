package ai.arman.personal

import java.io.File
import java.io.InputStream
import java.util.concurrent.Executors
import java.util.concurrent.Future
import java.security.MessageDigest

/** Private temporary file only. At most one readback is in flight.
 * Failure, cancellation or a short stream must leave publication to nobody.
 */
internal fun stageBundled(source:InputStream, file:File, expected:Long, sha:String, active:()->Unit){
    val hash=MessageDigest.getInstance("SHA-256")
    val buffer=ByteArray(131072)
    val scratch=ByteArray(buffer.size)
    val reader=Executors.newSingleThreadExecutor()
    try {
        file.outputStream().use { out ->
            file.inputStream().use { disk ->
                var pending:Future<*>?=null
                var written=0L
                var submitted=0L
                try {
                    active()
                    while(true){
                        val n=source.read(buffer)
                        if(n<0)break
                        check(n>0 && written+n<=expected)
                        out.write(buffer,0,n)
                        written+=n
                        if(written-submitted>=4L*1048576 || written==expected){
                            pending?.get()
                            active()
                            val length=written-submitted
                            pending=reader.submit {
                                var left=length
                                while(left>0){
                                    val read=disk.read(scratch,0,minOf(left,scratch.size.toLong()).toInt())
                                    check(read>0)
                                    hash.update(scratch,0,read)
                                    left-=read
                                }
                            }
                            submitted=written
                        }
                    }
                    check(written==expected)
                    out.fd.sync()
                } finally {
                    pending?.get()
                }
                active()
                check(file.length()==expected && hash.digest().joinToString("") { "%02x".format(it) }==sha)
            }
        }
    } finally {
        reader.shutdownNow()
    }
}

/** Verify the file that will be mapped. No verification token is issued
 * on interruption or when the file changes during the read. */
internal fun verifiedWeights(file:File, length:Long, sha:String, active:()->Unit):Boolean {
    active()
    if(!file.isFile || file.length()!=length)return false
    val stamp=file.lastModified()
    val hash=MessageDigest.getInstance("SHA-256")
    val buffer=ByteArray(131072)
    var remaining=length
    file.inputStream().use { input ->
        var blocks=0
        while(remaining>0){
            if(blocks++ % 64==0)active()
            val count=input.read(buffer)
            if(count<=0 || count>remaining)return false
            hash.update(buffer,0,count)
            remaining-=count
        }
        if(input.read()!=-1)return false
    }
    active()
    return file.length()==length && file.lastModified()==stamp &&
        hash.digest().joinToString("") { "%02x".format(it) }==sha
}
