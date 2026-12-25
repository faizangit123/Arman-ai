package ai.arman.personal

import android.app.*
import android.content.Context
import android.content.BroadcastReceiver
import android.content.IntentFilter
import androidx.core.content.ContextCompat
import android.content.Intent
import android.graphics.PixelFormat
import android.widget.ImageView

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
    private var companion=java.lang.ref.WeakReference<ImageView>(null)
    fun phase(value:String){
        currentPhase=value
        companion.get()?.let{
            val outline=it.background as? GradientDrawable
            val active=value in listOf("Listening","Speaking","Working","Executing")
            outline?.setStroke((it.resources.displayMetrics.density*if(active) 3f else 1f).roundToInt(),
                if(active) 0xffb9401e.toInt() else 0xffddcebd.toInt())
            it.contentDescription="Open floating Arman · "+value
            (it as? CompanionOrb)?.setMood(value)
        }
    }
    private var label:android.widget.TextView?=null
    private val hideLabel=Runnable{caption(null)}
    private var labelExpires=0L
    // Relayout the already visible, approved prefix. Never queue or
    // revive speech, read the transcript or renew its display window.
    fun reflow(view:View){
        if(companion.get()!==view)return
        val bubble=label?:return
        val remaining=labelExpires-android.os.SystemClock.uptimeMillis()
        if(remaining<=0L){caption(null);return}
        renderCaption(bubble.text.toString(),labelExpires)
    }
    fun visible():Boolean {
        val v=companion.get()?:return false
        return running()&&v.isAttachedToWindow&&v.isShown&&v.windowVisibility==View.VISIBLE&&allowed(v.context)&&
            !v.context.getSystemService(KeyguardManager::class.java).isDeviceLocked
    }
    fun caption(words:String?):Unit=renderCaption(words,android.os.SystemClock.uptimeMillis()+2650L)
    private fun renderCaption(words:String?,until:Long){
        val old=label
        if(words==null||!visible()){
            old?.removeCallbacks(hideLabel)
            if(old!=null)runCatching{old.context.getSystemService(WindowManager::class.java).removeView(old)}
            labelExpires=0L
            label=null
            return
        }
        val view=companion.get()?:return
        val ctx=view.context
        val dm=ctx.resources.displayMetrics
        fun dp(v:Int)=(dm.density*v).roundToInt()
        val rect=IntArray(2);view.getLocationOnScreen(rect)
        val right=rect[0]+view.width/2>dm.widthPixels/2
        val wm=ctx.getSystemService(WindowManager::class.java)
        val visibleBounds=android.graphics.Rect()
        view.getWindowVisibleDisplayFrame(visibleBounds)
        val top=visibleBounds.top.coerceAtLeast(0)
        val visibleHeight=visibleBounds.height().takeIf{it>0}?:dm.heightPixels
        val keyboard=if(Build.VERSION.SDK_INT>=30)
            view.rootWindowInsets?.getInsets(WindowInsets.Type.ime())?.bottom?:0 else 0
        val usableHeight=minOf(visibleHeight,(dm.heightPixels-keyboard).coerceAtLeast(1))
        rect[1]-=top
        // On a narrow window keep text above or below the orb. The
        // secure caption window never covers its touch target.
        val edge=if(right)dm.widthPixels-rect[0] else rect[0]+view.width
        val available=dm.widthPixels-edge-dp(16)
        val stacked=available<dp(126)
        val maxWidth=if(stacked)dm.widthPixels-dp(16) else available
        val above=(rect[1]-dp(6)).coerceIn(0,usableHeight)
        val below=(usableHeight-rect[1]-view.height-dp(6)).coerceAtLeast(0)
        val height=if(stacked)maxOf(above,below) else usableHeight
        val params=WindowManager.LayoutParams(
            minOf(maxWidth.coerceAtLeast(1),dp(246)),
            WindowManager.LayoutParams.WRAP_CONTENT,WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or
                WindowManager.LayoutParams.FLAG_SECURE,PixelFormat.TRANSLUCENT
        ).apply{
            gravity=Gravity.TOP or (if(right)Gravity.RIGHT else Gravity.LEFT)
            x=if(stacked)dp(8) else (edge+dp(6)).coerceAtLeast(0)
        }
        val bubble=old?:android.widget.TextView(ctx).apply{
            textSize=15f;setTextColor(0xff24211f.toInt());setPadding(dp(14),dp(10),dp(14),dp(10))
            background=GradientDrawable().apply{cornerRadius=dp(22).toFloat();setColor(0xfffffcf7.toInt());setStroke(dp(1),0xffe4d8c8.toInt())}
        }
        // Keep the newest spoken words visible on narrow displays and at
        // large font scales. Measure before positioning at the bottom edge.
        if(height<bubble.lineHeight+dp(20)||maxWidth<dp(48)){
            caption(null)
            return
        }
        bubble.maxLines=((height-dp(24))/bubble.lineHeight.coerceAtLeast(1)).coerceIn(1,4)
        bubble.ellipsize=android.text.TextUtils.TruncateAt.START
        var start=0
        val width=(params.width-bubble.paddingLeft-bubble.paddingRight).coerceAtLeast(1)
        @Suppress("DEPRECATION")
        val lines=android.text.StaticLayout(words,bubble.paint,width,android.text.Layout.Alignment.ALIGN_NORMAL,1f,0f,false)
        if(lines.lineCount>bubble.maxLines)start=lines.getLineStart(lines.lineCount-bubble.maxLines)
        bubble.text=words.substring(start)
        bubble.measure(View.MeasureSpec.makeMeasureSpec(params.width,View.MeasureSpec.EXACTLY),
            View.MeasureSpec.makeMeasureSpec(height,View.MeasureSpec.AT_MOST))
        params.y=when{
            stacked&&above>=below->above-bubble.measuredHeight
            stacked->usableHeight-below
            else->rect[1]+(view.height-bubble.measuredHeight)/2
        }.coerceIn(0,(usableHeight-bubble.measuredHeight).coerceAtLeast(0))
        runCatching{
            if(old==null)wm.addView(bubble,params) else wm.updateViewLayout(bubble,params)
            label=bubble
            bubble.removeCallbacks(hideLabel)
            labelExpires=until
            bubble.postDelayed(hideLabel,(until-android.os.SystemClock.uptimeMillis()).coerceAtLeast(0L))
        }.onFailure{caption(null)}
    }

    fun attach(view:ImageView?){if(view==null)caption(null);companion=java.lang.ref.WeakReference(view);phase(currentPhase)}
    fun allowed(ctx:Context)=Build.VERSION.SDK_INT>=26 && Settings.canDrawOverlays(ctx)
    fun running()=FloatingAssistant.running
    fun start(ctx:Context){
        check(allowed(ctx)){"Allow display over other apps in Android settings first."}
        if(Build.VERSION.SDK_INT>=26)ctx.startForegroundService(Intent(ctx,FloatingAssistant::class.java).setAction("show"))
    }
    fun stop(ctx:Context){ctx.getSharedPreferences("floating-assistant",Context.MODE_PRIVATE).edit().putBoolean("follow",false).apply();ctx.stopService(Intent(ctx,FloatingAssistant::class.java))}
}

class FloatingAssistant : Service() {
    companion object { @Volatile var running=false; private set }
    private val windows by lazy { getSystemService(WindowManager::class.java) }
    private val prefs by lazy { getSharedPreferences("floating-assistant", MODE_PRIVATE) }
    private val size get() = (56 * resources.displayMetrics.density).roundToInt()
    private val screen = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            if (intent.action == Intent.ACTION_SCREEN_OFF) {
                removeOrb()
                FloatingControl.phase("Idle")
            } else if (running && prefs.getBoolean("follow",true)) {
                restoreOrb()
            }
        }
    }
    private val overlayAccess = AppOpsManager.OnOpChangedListener { op, pkg ->
        if (op == AppOpsManager.OPSTR_SYSTEM_ALERT_WINDOW && pkg == packageName) {
            mainHandler.post {
                if (running && !FloatingControl.allowed(this)) dismiss("revoked")
            }
        }
    }
    private val mainHandler = android.os.Handler(android.os.Looper.getMainLooper())
    override fun onCreate() {
        super.onCreate()
        ContextCompat.registerReceiver(this, screen, IntentFilter().apply {
            addAction(Intent.ACTION_SCREEN_OFF)
            addAction(Intent.ACTION_USER_PRESENT)
            addAction(Intent.ACTION_SCREEN_ON)
        }, ContextCompat.RECEIVER_NOT_EXPORTED)
        getSystemService(AppOpsManager::class.java).startWatchingMode(
            AppOpsManager.OPSTR_SYSTEM_ALERT_WINDOW, packageName, overlayAccess)
    }
    private fun dismiss(reason: String) {
        prefs.edit().putBoolean("follow",false).apply()
        VoiceLifecycle.stop?.invoke(reason)
        removeOrb()
        FloatingControl.phase("Idle")
        if (reason != "hide") {
            running = false
            stopSelf()
        }
    }
    private fun restoreOrb() {
        if (orb != null || getSystemService(KeyguardManager::class.java).isDeviceLocked ||
            !getSystemService(android.os.PowerManager::class.java).isInteractive) return
        if (!FloatingControl.allowed(this)) { dismiss("revoked"); return }
        try { addOrb() } catch (_: RuntimeException) { dismiss("unavailable") }
    }
    private var orb:ImageView?=null
    override fun onBind(intent:Intent?):IBinder?=null
    override fun onStartCommand(intent:Intent?,flags:Int,startId:Int):Int{
        if (intent?.action=="quit" || !FloatingControl.allowed(this)) {
            dismiss(if (intent?.action=="quit") "quit" else "revoked")
            return START_NOT_STICKY
        }
        if (intent?.action=="show") prefs.edit().putBoolean("follow",true).apply()
        val manager=getSystemService(NotificationManager::class.java)
        manager.createNotificationChannel(NotificationChannel("floating-assistant","Floating assistant",NotificationManager.IMPORTANCE_LOW))
        val hide=intent?.action=="hide" || !prefs.getBoolean("follow",true)
        val toggle=if(hide)"show" else "hide"
        fun command(name:String)=PendingIntent.getService(this,0,Intent(this,FloatingAssistant::class.java).setAction(name),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val notification=NotificationCompat.Builder(this,"floating-assistant")
            .setColor(getColor(R.color.arman_coral))
            .setSmallIcon(R.drawable.arman_notification).setContentTitle("Arman floating assistant")
            .setContentText(if(hide)"Orb hidden. Tap Show to bring it back." else "Tap the orb to talk or type.")
            .setContentIntent(PendingIntent.getActivity(this,1,Intent(this,MainActivity::class.java)
                .putExtra("floating-panel",!hide).putExtra("resume-conversation",hide)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP),
                PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE).setOngoing(true).setOnlyAlertOnce(true).addAction(0,if(hide)"Show" else "Hide",command(toggle))
            .addAction(0,"Quit",command("quit")).build()
        startForeground(749019,notification)
        running=true
        if(hide) dismiss("hide") else restoreOrb()
        return START_NOT_STICKY
    }
    private fun addOrb(){
        fun maxX()=(resources.displayMetrics.widthPixels-size).coerceAtLeast(0)
        fun fullY()=(resources.displayMetrics.heightPixels-size).coerceAtLeast(0)
        var keyboard=0
        fun maxY()=(fullY()-keyboard).coerceAtLeast(0)
        fun preferredY()=(fullY()*prefs.getFloat("height",.45f)).roundToInt().coerceIn(0,maxY())
        val layout=WindowManager.LayoutParams(size,size,WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,PixelFormat.TRANSLUCENT).apply {
            gravity=Gravity.TOP or Gravity.LEFT
            softInputMode=WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE
            x=if(prefs.getBoolean("right",true))maxX() else 0
            y=preferredY()
        }
        val button=CompanionOrb(this).apply {
            background=GradientDrawable().apply {
                shape=GradientDrawable.OVAL
                setColor(0xfffffcf7.toInt())
                setStroke((resources.displayMetrics.density*1.5f).roundToInt(),0xffddcebd.toInt())
            }
            setMood(FloatingControl.currentPhase)
            scaleType=ImageView.ScaleType.FIT_CENTER
            outlineProvider=ViewOutlineProvider.BACKGROUND
            clipToOutline=true
            contentDescription="Open floating Arman"; isClickable=true; isFocusable=true
            setOnClickListener {
                if(!FloatingControl.visible())return@setOnClickListener
                startActivity(Intent(this@FloatingAssistant,MainActivity::class.java)
                    .putExtra("floating-panel",true).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP))
            }
        }
        fun applyPosition(view:View){
            if(!view.isAttachedToWindow||view!==orb)return
            layout.x=layout.x.coerceIn(0,maxX())
            layout.y=layout.y.coerceIn(0,maxY())
            try {
                windows.updateViewLayout(view,layout)
                if(!view.isPressed)view.postOnAnimation{FloatingControl.reflow(view)}
            }
            catch(_:RuntimeException){dismiss("unavailable")}
        }
        fun savePosition(){
            val edit=prefs.edit()
            // A transient collapsed display has no meaningful edge.
            if(maxX()>0)edit.putBoolean("right",layout.x>maxX()/2)
            // A short keyboard window must never overwrite the user's
            // preferred vertical position on the unobscured display.
            if(keyboard==0&&fullY()>0)edit.putFloat("height",layout.y.toFloat()/fullY())
            edit.apply()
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
                applyPosition(host)
                savePosition()
                return true
            }
        }
        var downX=0f;var downY=0f;var startX=0;var startY=0;var moved=false
        var insetsDuringDrag=false
        fun restoreAfterTouch(view:View) {
            if(!insetsDuringDrag)return
            insetsDuringDrag=false
            layout.y=preferredY()
            applyPosition(view)
        }
        val slop=ViewConfiguration.get(this).scaledTouchSlop.toFloat()
        // Keep the preferred edge/height intact when an IME temporarily covers it.
        if (Build.VERSION.SDK_INT >= 30) {
            button.setOnApplyWindowInsetsListener { view, insets ->
                val inset=insets.getInsets(WindowInsets.Type.ime()).bottom
                val changed=keyboard!=inset
                keyboard=inset
                if(view.isPressed&&changed)insetsDuringDrag=true
                if(changed&&!view.isPressed)view.postOnAnimation{FloatingControl.reflow(view)}
                if(!view.isPressed){
                    val target=if(changed)preferredY() else layout.y.coerceIn(0,maxY())
                    if(layout.y!=target || layout.x>maxX()){
                        layout.y=target
                        applyPosition(view)
                    }
                }
                insets
            }
        }
        button.setOnTouchListener { v,event ->
            when(event.actionMasked){
                MotionEvent.ACTION_DOWN->{button.aim(event.x/size*2-1,event.y/size*2-1);v.isPressed=true;v.invalidate();downX=event.rawX;downY=event.rawY;startX=layout.x;startY=layout.y;moved=false}
                MotionEvent.ACTION_MOVE->{
                    val dx=event.rawX-downX;val dy=event.rawY-downY
                    button.aim(dx/size,dy/size)
                    if(abs(dx)>slop || abs(dy)>slop)moved=true
                    if(moved){layout.x=(startX+dx).roundToInt().coerceIn(0,maxX());layout.y=(startY+dy).roundToInt().coerceIn(0,maxY());applyPosition(v)}
                }
                MotionEvent.ACTION_CANCEL->{
                    v.isPressed=false
                    layout.x=startX;layout.y=startY
                    if(insetsDuringDrag)restoreAfterTouch(v) else applyPosition(v)
                    v.invalidate()
                }
                MotionEvent.ACTION_UP->{
                    v.isPressed=false;v.invalidate()
                    if (abs(event.rawX-downX)>slop || abs(event.rawY-downY)>slop) moved=true
                    if(!moved){
                        restoreAfterTouch(v)
                        v.performClick()
                    } else {
                    // The final MOVE can lag or be coalesced during a drag. Use the release coordinates.
                    layout.x=(startX+event.rawX-downX).roundToInt().coerceIn(0,maxX())
                    layout.y=(startY+event.rawY-downY).roundToInt().coerceIn(0,maxY())
                    val right=layout.x>maxX()/2;layout.x=if(right)maxX() else 0;applyPosition(v)
                    // Preserve vertical preference if the keyboard changed
                    // the available height halfway through this gesture.
                    if(insetsDuringDrag)restoreAfterTouch(v)
                    savePosition()
                }
                }
                else->return@setOnTouchListener false
            };true
        }
        button.setOnHoverListener { _,e->button.aim(e.x/size*2-1,e.y/size*2-1);false }
        windows.addView(button,layout);orb=button;FloatingControl.attach(button)
    }
    override fun onConfigurationChanged(config:android.content.res.Configuration){
        super.onConfigurationChanged(config)
        if(orb!=null){removeOrb();restoreOrb()}
    }
    private fun removeOrb(){
        FloatingControl.attach(null)
        orb?.let { if (it.isAttachedToWindow) windows.removeView(it) }
        orb=null
    }
    override fun onDestroy(){
        if (running) VoiceLifecycle.stop?.invoke("quit")
        running=false
        getSystemService(AppOpsManager::class.java).stopWatchingMode(overlayAccess)
        unregisterReceiver(screen)
        mainHandler.removeCallbacksAndMessages(null)
        removeOrb()
        FloatingControl.phase("Idle")
        stopForeground(STOP_FOREGROUND_REMOVE)
        super.onDestroy()
    }
}
