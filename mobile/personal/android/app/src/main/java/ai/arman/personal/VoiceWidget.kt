package ai.arman.personal

import android.app.*
import android.appwidget.*
import android.content.*
import android.graphics.*
import android.os.*
import android.widget.RemoteViews

class VoiceWidget:AppWidgetProvider(){
    override fun onUpdate(ctx:Context,manager:AppWidgetManager,ids:IntArray){
        val action=PendingIntent.getActivity(ctx,12,Intent(ctx,VoiceEntry::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val icon=Bitmap.createBitmap(160,160,Bitmap.Config.ARGB_8888)
        PocketLight().draw(Canvas(icon),160,160,"Idle",0f)
        val card=RemoteViews(ctx.packageName,R.layout.quick_voice)
        card.setImageViewBitmap(R.id.pocket,icon)
        card.setOnClickPendingIntent(R.id.talk,action)
        manager.updateAppWidget(ids,card)
    }
}

// Only our immutable widget intent can reach this private entry. An external
// app cannot request a microphone by passing an extra to the launcher.
class VoiceEntry:Activity(){
    companion object{
        private val tapped=java.util.concurrent.atomic.AtomicLong(-1L)
        fun consume():Boolean{
            val stamp=tapped.getAndSet(-1L)
            return stamp>=0L&&SystemClock.elapsedRealtime()-stamp in 0L..12500L
        }
    }
    override fun onCreate(state:Bundle?){
        super.onCreate(state)
        if(state==null){
            tapped.set(SystemClock.elapsedRealtime())
            startActivity(Intent(this,MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP))
        }
        finish()
    }
}
