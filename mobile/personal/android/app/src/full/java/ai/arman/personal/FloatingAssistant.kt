package ai.arman.personal

import android.app.*
import android.content.Context
import android.content.Intent
import android.graphics.PixelFormat

import android.os.Build
import android.os.IBinder
import android.provider.Settings
import android.view.*
import android.graphics.drawable.GradientDrawable
import androidx.core.app.NotificationCompat
import kotlin.math.abs
import kotlin.math.roundToInt

internal object FloatingControl {
    var currentPhase="Idle"
        private set
    private var companion=java.lang.ref.WeakReference<CompanionView>(null)
    fun phase(value:String){
        currentPhase=value
        companion.get()?.let{it.phase=value;it.contentDescription="Open floating Arman · "+value}
    }
    fun attach(view:CompanionView?){companion=java.lang.ref.WeakReference(view);phase(currentPhase)}
    fun allowed(ctx:Context)=Build.VERSION.SDK_INT>=26 && Settings.canDrawOverlays(ctx)
    fun running()=FloatingAssistant.running
    fun start(ctx:Context){
        check(allowed(ctx)){"Allow display over other apps in Android settings first."}
        if(Build.VERSION.SDK_INT>=26)ctx.startForegroundService(Intent(ctx,FloatingAssistant::class.java))
    }
    fun stop(ctx:Context){ctx.stopService(Intent(ctx,FloatingAssistant::class.java))}
}

class FloatingAssistant : Service() {
    companion object { @Volatile var running=false; private set }
    private val windows by lazy { getSystemService(WindowManager::class.java) }
    private val prefs by lazy { getSharedPreferences("floating-assistant", MODE_PRIVATE) }
    private val size by lazy { (56 * resources.displayMetrics.density).roundToInt() }
    private var orb:CompanionView?=null
    override fun onBind(intent:Intent?):IBinder?=null
    override fun onStartCommand(intent:Intent?,flags:Int,startId:Int):Int{
        if(Build.VERSION.SDK_INT<26 || !Settings.canDrawOverlays(this) || intent?.action=="quit"){stopSelf();return START_NOT_STICKY}
        val manager=getSystemService(NotificationManager::class.java)
        manager.createNotificationChannel(NotificationChannel("floating-assistant","Floating assistant",NotificationManager.IMPORTANCE_LOW))
        val hide=intent?.action=="hide"
        val toggle=if(hide)"show" else "hide"
        fun command(name:String)=PendingIntent.getService(this,0,Intent(this,FloatingAssistant::class.java).setAction(name),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val notification=NotificationCompat.Builder(this,"floating-assistant")
            .setSmallIcon(R.drawable.arman_notification).setContentTitle("Arman floating assistant")
            .setContentText(if(hide)"Orb hidden. Tap Show to bring it back." else "Tap the orb to talk or type.")
            .setContentIntent(PendingIntent.getActivity(this,1,Intent(this,MainActivity::class.java)
                .putExtra("floating-panel",true).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP),
                PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
            .setOngoing(true).setOnlyAlertOnce(true).addAction(0,if(hide)"Show" else "Hide",command(toggle))
            .addAction(0,"Quit",command("quit")).build()
        startForeground(749019,notification)
        running=true
        if(hide)removeOrb() else if(orb==null) try { addOrb() } catch (_:RuntimeException){stopSelf()}
        return START_NOT_STICKY
    }
    private fun addOrb(){
        fun maxX()=(resources.displayMetrics.widthPixels-size).coerceAtLeast(0)
        fun maxY()=(resources.displayMetrics.heightPixels-size).coerceAtLeast(0)
        val layout=WindowManager.LayoutParams(size,size,WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,PixelFormat.TRANSLUCENT).apply {
            gravity=Gravity.TOP or Gravity.LEFT
            x=if(prefs.getBoolean("right",true))maxX() else 0
            y=(maxY()*prefs.getFloat("height",.45f)).roundToInt().coerceIn(0,maxY())
        }
        val button=CompanionView(this).apply {
            background=GradientDrawable().apply {
                shape=GradientDrawable.OVAL
                setColor(0xf500171D.toInt())
                setStroke((resources.displayMetrics.density*1.5f).roundToInt(),0xff7EFFFB.toInt())
            }
            outlineProvider=ViewOutlineProvider.BACKGROUND
            contentDescription="Open floating Arman"; isClickable=true; isFocusable=true
            setOnClickListener {
                startActivity(Intent(this@FloatingAssistant,MainActivity::class.java)
                    .putExtra("floating-panel",true).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP))
            }
        }
        // Switch Access and TalkBack users can move the overlay without dragging.
        button.accessibilityDelegate = object : View.AccessibilityDelegate() {
            private val moveSide = android.R.id.button1
            private val moveHeight = android.R.id.button2
            override fun onInitializeAccessibilityNodeInfo(host: View, info: android.view.accessibility.AccessibilityNodeInfo) {
                super.onInitializeAccessibilityNodeInfo(host, info)
                info.className = android.widget.Button::class.java.name
                info.addAction(android.view.accessibility.AccessibilityNodeInfo.AccessibilityAction(moveSide, "Move to opposite edge"))
                info.addAction(android.view.accessibility.AccessibilityNodeInfo.AccessibilityAction(moveHeight, "Change height"))
            }
            override fun performAccessibilityAction(host: View, action: Int, args: android.os.Bundle?): Boolean {
                when(action) {
                    moveSide -> layout.x = if(layout.x > maxX()/2) 0 else maxX()
                    moveHeight -> layout.y = (maxY() * (if(layout.y < maxY()*.4f) .5f else if(layout.y < maxY()*.7f) .8f else .2f)).roundToInt()
                    else -> return super.performAccessibilityAction(host, action, args)
                }
                windows.updateViewLayout(host,layout)
                prefs.edit().putBoolean("right",layout.x>maxX()/2).putFloat("height",layout.y.toFloat()/maxY().coerceAtLeast(1)).apply()
                return true
            }
        }
        var downX=0f;var downY=0f;var startX=0;var startY=0;var moved=false
        val slop=ViewConfiguration.get(this).scaledTouchSlop
        button.setOnTouchListener { v,event ->
            when(event.actionMasked){
                MotionEvent.ACTION_DOWN->{v.isPressed=true;v.invalidate();downX=event.rawX;downY=event.rawY;startX=layout.x;startY=layout.y;moved=false}
                MotionEvent.ACTION_MOVE->{
                    val dx=event.rawX-downX;val dy=event.rawY-downY
                    if(abs(dx)>slop || abs(dy)>slop)moved=true
                    if(moved){layout.x=(startX+dx).roundToInt().coerceIn(0,maxX());layout.y=(startY+dy).roundToInt().coerceIn(0,maxY());windows.updateViewLayout(v,layout)}
                }
                MotionEvent.ACTION_CANCEL->{v.isPressed=false;v.invalidate()}
                MotionEvent.ACTION_UP->{v.isPressed=false;v.invalidate();if(!moved)v.performClick() else {
                    // The final MOVE can lag or be coalesced during a drag. Use the release coordinates.
                    layout.x=(startX+event.rawX-downX).roundToInt().coerceIn(0,maxX())
                    layout.y=(startY+event.rawY-downY).roundToInt().coerceIn(0,maxY())
                    val right=layout.x>maxX()/2;layout.x=if(right)maxX() else 0;windows.updateViewLayout(v,layout)
                    prefs.edit().putBoolean("right",right).putFloat("height",layout.y.toFloat()/maxY().coerceAtLeast(1)).apply()
                }
                }
                else->return@setOnTouchListener false
            };true
        }
        windows.addView(button,layout);orb=button;FloatingControl.attach(button)
    }
    override fun onConfigurationChanged(config:android.content.res.Configuration){
        super.onConfigurationChanged(config)
        if(orb!=null && Settings.canDrawOverlays(this)){removeOrb();try{addOrb()}catch(_:RuntimeException){stopSelf()}}
    }
    private fun removeOrb(){FloatingControl.attach(null);orb?.let { windows.removeView(it) };orb=null}
    override fun onDestroy(){removeOrb();running=false;stopForeground(STOP_FOREGROUND_REMOVE);super.onDestroy()}
}
