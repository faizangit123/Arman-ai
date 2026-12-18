package ai.arman.personal

import android.app.Activity
import android.content.Intent
import com.facebook.react.bridge.*
import java.io.ByteArrayOutputStream
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

class NotesFile(private val ctx:ReactApplicationContext):ReactContextBaseJavaModule(ctx){
    override fun getName()="ArmanNotesFile"
    private val io=Executors.newSingleThreadExecutor()
    private val busy=AtomicBoolean()
    private val create=8685
    private val open=8686
    private data class Request(val result:Promise,val export:ByteArray?,val password:String?)
    @Volatile private var pending:Request?=null
    private fun fail(p:Promise){
        busy.set(false)
        p.reject("NOTES_FILE","Could not process this file. Check the file, passphrase and storage access.")
    }
    private val listener=object:BaseActivityEventListener(){
        override fun onActivityResult(activity:Activity,requestCode:Int,resultCode:Int,data:Intent?){
            val request=pending?:return
            if(requestCode!=(if(request.export!=null)create else open))return
            pending=null
            val uri=data?.data
            if(resultCode==Activity.RESULT_CANCELED){
                busy.set(false)
                request.result.resolve(null)
                return
            }
            if(resultCode!=Activity.RESULT_OK||uri==null||uri.scheme!="content"){
                fail(request.result)
                return
            }
            io.execute {
                try {
                    val bytes=request.export
                    if(bytes!=null){
                        requireNotNull(ctx.contentResolver.openOutputStream(uri,"wt")).use{it.write(bytes)}
                        request.result.resolve(true)
                    }else{
                        val buffer=ByteArrayOutputStream()
                        requireNotNull(ctx.contentResolver.openInputStream(uri)).use { stream ->
                            val chunk=ByteArray(8192)
                            while(true){
                                val n=stream.read(chunk)
                                if(n<0)break
                                check(n>0 && buffer.size()+n<=NotesEnvelope.LIMIT)
                                buffer.write(chunk,0,n)
                            }
                        }
                        request.result.resolve(NotesEnvelope.open(requireNotNull(request.password),buffer.toByteArray()))
                    }
                    busy.set(false)
                }catch(_:Exception){fail(request.result)}
            }
        }
    }
    init {ctx.addActivityEventListener(listener)}
    private fun pick(request:Request){
        UiThreadUtil.runOnUiThread {
            try {
                val activity=requireNotNull(ctx.currentActivity)
                val writing=request.export!=null
                val intent=Intent(if(writing)Intent.ACTION_CREATE_DOCUMENT else Intent.ACTION_OPEN_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE)
                    .putExtra(Intent.EXTRA_LOCAL_ONLY,true)
                    .setType(if(writing)"application/octet-stream" else "*/*")
                if(writing)intent.putExtra(Intent.EXTRA_TITLE,"Arman-notes.arman")
                pending=request
                activity.startActivityForResult(intent,if(writing)create else open)
            }catch(_:Exception){pending=null;fail(request.result)}
        }
    }
    @ReactMethod fun write(text:String,password:String,p:Promise){
        if(!busy.compareAndSet(false,true)){p.reject("BUSY","Finish the open file first.");return}
        io.execute {
            try {pick(Request(p,NotesEnvelope.seal(password,text),null))}
            catch(_:Exception){fail(p)}
        }
    }
    @ReactMethod fun read(password:String,p:Promise){
        if(!busy.compareAndSet(false,true)){p.reject("BUSY","Finish the open file first.");return}
        pick(Request(p,null,password))
    }
    override fun invalidate(){
        ctx.removeActivityEventListener(listener)
        pending?.let {fail(it.result)}
        pending=null
        io.shutdown()
        super.invalidate()
    }
}
