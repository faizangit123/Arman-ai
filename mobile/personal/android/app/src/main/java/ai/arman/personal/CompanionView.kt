package ai.arman.personal

import android.animation.ValueAnimator
import android.app.ActivityManager
import android.content.Context
import android.graphics.*
import android.os.SystemClock
import android.view.*
import android.widget.FrameLayout
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.annotations.ReactProp
import kotlin.math.*

class CompanionView(context:Context):FrameLayout(context),TextureView.SurfaceTextureListener{
    private val lean=context.getSystemService(ActivityManager::class.java).isLowRamDevice
    private var engine:OpticsRenderer?=null
    private var texture:TextureView?=null
    private var presented=false
    private var fallback=false
    private var constrained=false
    private val memory=object:android.content.ComponentCallbacks2{
        override fun onConfigurationChanged(config:android.content.res.Configuration){}
        override fun onLowMemory(){trim()}
        override fun onTrimMemory(level:Int){
            if(level==android.content.ComponentCallbacks2.TRIM_MEMORY_RUNNING_LOW||
               level==android.content.ComponentCallbacks2.TRIM_MEMORY_RUNNING_CRITICAL)trim()
        }
        private fun trim(){post{
            if(!constrained&&isAttachedToWindow){
                constrained=true
                texture?.surfaceTexture?.let{onSurfaceTextureSizeChanged(it,width,height)}
            }
        }}
    }
    override fun onAttachedToWindow(){
        super.onAttachedToWindow()
        context.applicationContext.registerComponentCallbacks(memory)
    }
    override fun onDetachedFromWindow(){
        context.applicationContext.unregisterComponentCallbacks(memory)
        super.onDetachedFromWindow()
    }
    override fun onWindowFocusChanged(focused:Boolean){
        super.onWindowFocusChanged(focused)
        engine?.apply{visible=focused&&isShown&&windowVisibility==VISIBLE;dirty=true}
    }
    private val orb=PocketLight()
    var phase="Idle"
        set(value){field=value;sync()}
    var still=false
        set(value){field=value;sync()}
    var touchEnabled=false
    var level=0f
        set(value){field=value;engine?.audio=value}
    var progress=0f
        set(value){field=value;engine?.apply{fraction=value;dirty=true}}
    init { setWillNotDraw(false) }
    private fun sync(){
        engine?.apply{
            scene=when(phase){
                "Opening"->1;"Welcome"->2;"Listening"->3;"Speaking"->4
                "Working"->5;"Executing"->6;"Complete"->7;"Paused"->8;else->0
            }
            still=this@CompanionView.still||(android.os.Build.VERSION.SDK_INT>=26&&!ValueAnimator.areAnimatorsEnabled())
            fraction=progress;audio=level
            visible=isShown&&windowVisibility==VISIBLE
            dirty=true
        }
        invalidate()
    }
    override fun onSizeChanged(w:Int,h:Int,oldw:Int,oldh:Int){
        super.onSizeChanged(w,h,oldw,oldh)
        if(w<=0||h<=0)return
        val useGL=min(w,h)>80*resources.displayMetrics.density&&!fallback&&isHardwareAccelerated
        if(useGL&&texture==null){
            val child=TextureView(context)
            child.isOpaque=false;child.surfaceTextureListener=this
            presented=false;texture=child;addView(child,LayoutParams(-1,-1))
        }else if(!useGL&&texture!=null){removeView(texture);texture=null}
    }
    override fun onLayout(changed:Boolean,l:Int,t:Int,r:Int,b:Int){
        super.onLayout(changed,l,t,r,b)
        texture?.layout(0,0,r-l,b-t)
    }
    override fun onSurfaceTextureAvailable(s:SurfaceTexture,w:Int,h:Int){
        val renderer=OpticsRenderer(context.applicationContext,s,lean){
            post{if(texture?.surfaceTexture===s){fallback=true;removeView(texture);texture=null;invalidate()}}
        }
        engine=renderer;onSurfaceTextureSizeChanged(s,w,h);sync();renderer.start()
    }
    override fun onSurfaceTextureSizeChanged(s:SurfaceTexture,w:Int,h:Int){
        val cap=if(lean||constrained)416 else 800
        val ratio=min(1f,cap.toFloat()/max(w,h).coerceAtLeast(1))
        val a=max(1,(w*ratio).roundToInt());val b=max(1,(h*ratio).roundToInt())
        s.setDefaultBufferSize(a,b)
        engine?.apply{this.w=a;this.h=b;dirty=true}
    }
    override fun onSurfaceTextureUpdated(s:SurfaceTexture){
        if(!presented){presented=true;invalidate()}
    }
    override fun onSurfaceTextureDestroyed(s:SurfaceTexture):Boolean{
        val old=engine?:return true
        old.stopped=true;engine=null;presented=false;return false
    }
    override fun onVisibilityAggregated(visible:Boolean){
        super.onVisibilityAggregated(visible)
        engine?.apply{this.visible=visible;dirty=true}
        if(visible)invalidate()
    }
    override fun onTouchEvent(e:MotionEvent):Boolean{
        if(!touchEnabled)return super.onTouchEvent(e)
        val reset=e.actionMasked==MotionEvent.ACTION_UP||e.actionMasked==MotionEvent.ACTION_CANCEL
        engine?.apply{
            x=if(reset)0f else 2*e.x/width-1
            y=if(reset)0f else 1-2*e.y/height
        }
        return true
    }
    override fun onDraw(c:Canvas){
        if(texture!=null&&presented)return
        val animate=!still&&(android.os.Build.VERSION.SDK_INT<26||ValueAnimator.areAnimatorsEnabled())&&isShown&&windowVisibility==VISIBLE
        if(texture!=null){
            val side=min(width,height)*.36f;c.translate((width-side)/2,(height-side)/2)
            orb.draw(c,side.toInt(),side.toInt(),phase,0f);return
        }
        orb.draw(c,width,height,phase,if(animate)SystemClock.uptimeMillis()%60000*.001f else 0f)
        if(animate)postInvalidateDelayed(if(phase=="Idle")66L else 40L)
    }
}

// Small surfaces and GL recovery use a bounded hardware Canvas pass instead of
// holding a second EGL context in the overlay service.
internal class PocketLight{
    private val brush=Paint(Paint.ANTI_ALIAS_FLAG)
    private val oval=RectF()
    private val path=Path()
    private val halo=RadialGradient(0f,0f,1f,intArrayOf(0xff001217.toInt(),0xff003744.toInt(),0x0000d4ff),floatArrayOf(0f,.7f,1f),Shader.TileMode.CLAMP)
    private val glow=SweepGradient(0f,0f,intArrayOf(0xffc7ff33.toInt(),0x2280ffff,0xff11dbff.toInt(),0x3300eaff,Color.WHITE,0xffc7ff33.toInt()),null)
    fun draw(c:Canvas,w:Int,h:Int,phase:String,t:Float){
        c.save();c.translate(w*.5f,h*.5f)
        val r=min(w,h)*.5f;c.scale(r,r)
        brush.style=Paint.Style.FILL;brush.shader=halo;c.drawCircle(0f,0f,1f,brush)
        brush.style=Paint.Style.STROKE;brush.shader=glow
        val speed=when(phase){"Working"->72f;"Listening"->37f;"Executing"->114f;"Paused"->0f;else->12f}
        for(i in 0..3){
            c.save();c.rotate(45*i+t*speed)
            val y=.55f+.13f*sin(t*1.8f+i)
            oval.set(-.94f,-y,.94f,y)
            brush.strokeWidth=.071f;brush.alpha=55;c.drawOval(oval,brush)
            brush.strokeWidth=.021f;brush.alpha=244;c.drawOval(oval,brush);c.restore()
        }
        brush.shader=null;brush.strokeWidth=.062f;brush.color=0xff88fcff.toInt()
        when(phase){
            "Paused"->for(i in listOf(-.1f,.1f))c.drawLine(i,-.22f,i,.22f,brush)
            "Complete"->{brush.color=0xffc7ff33.toInt();c.drawLine(-.37f,0f,-.1f,.24f,brush);c.drawLine(-.12f,.24f,.36f,-.3f,brush)}
            "Speaking"->for(i in -5..5){val amp=.04f+.29f*abs(cos(t*8+i))*(1-abs(i)*.15f);c.drawLine(i*.088f,-amp,i*.088f,amp,brush)}
            else->{
                brush.style=Paint.Style.FILL
                path.rewind();path.moveTo(.06f,.066f);path.lineTo(.49f,-.115f)
                path.quadTo(.37f,.126f,.06f,.066f);path.close()
                c.drawPath(path,brush);c.scale(-1f,1f);c.drawPath(path,brush)
            }
        }
        c.restore()
    }
}

class CompanionManager : SimpleViewManager<CompanionView>() {
    override fun getName() = "ArmanCompanion"
    override fun createViewInstance(context: ThemedReactContext) = CompanionView(context)
    @ReactProp(name="phase") fun phase(view: CompanionView, value: String?) { view.phase=value?:"Idle" }
    @ReactProp(name="still") fun still(view: CompanionView, value: Boolean) { view.still=value }
    @ReactProp(name="level") fun level(view: CompanionView, value: Float) { view.level=value.coerceIn(0f,1f) }
    @ReactProp(name="progress") fun progress(view: CompanionView, value: Float) { view.progress=value.coerceIn(0f,1f) }
    @ReactProp(name="touchEnabled") fun interactive(view: CompanionView, value: Boolean) { view.touchEnabled=value }
}
