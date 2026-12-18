package ai.arman.personal
import android.content.Context

internal object FloatingControl {
    fun visible()=false
    fun caption(words:String?)=Unit
    fun phase(value:String)=Unit
    fun allowed(ctx:Context)=false
    fun running()=false
    fun start(ctx:Context){error("The floating assistant requires the full edition.")}
    fun stop(ctx:Context)=Unit
}
