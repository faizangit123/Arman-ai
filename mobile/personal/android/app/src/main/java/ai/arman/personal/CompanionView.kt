package ai.arman.personal

import android.animation.ValueAnimator
import android.app.ActivityManager
import android.content.Context
import android.graphics.*
import android.os.SystemClock
import android.view.MotionEvent
import android.view.View
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.annotations.ReactProp
import kotlin.math.*

/** A folded glass ribbon. Geometry, light and touch share the Android frame clock. */
class CompanionView(context: Context) : View(context) {
    init {
        if (android.os.Build.VERSION.SDK_INT < 29) setLayerType(LAYER_TYPE_SOFTWARE, null)
    }
    var phase = "Idle"
        set(value) { field = value; invalidate() }
    var still = false
        set(value) { field = value; invalidate() }
    var touchEnabled = false
    private val leanPhone = (context.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager).isLowRamDevice
    private val segments = if (leanPhone) 56 else 96
    private val lanes = 8
    private val stride = lanes + 1
    private val vertices = FloatArray((segments + 1) * stride * 2)
    private val colors = IntArray(vertices.size / 2)
    private val indices = ShortArray(segments * lanes * 6).apply {
        var n = 0
        for (i in 0 until segments) for (j in 0 until lanes) {
            val a = i * stride + j
            for (v in intArrayOf(a, a + stride, a + 1, a + 1, a + stride, a + stride + 1)) this[n++] = v.toShort()
        }
    }
    private val cosines = DoubleArray(segments + 1) { cos(2 * PI * it / segments) }
    private val sines = DoubleArray(segments + 1) { sin(2 * PI * it / segments) }
    private val shades = doubleArrayOf(.87,.58,.31,.21,.28,.48,.66,.91,1.0)
    private val stops = intArrayOf(0xff81edff.toInt(),0xff645cff.toInt(),0xffa25af6.toInt(),
        0xffff609b.toInt(),0xffffa965.toInt(),0xff8d49f5.toInt(),0xff81edff.toInt())
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.DITHER_FLAG)
    private val face = RectF()
    private val visor = RadialGradient(-.2f,-.29f,.92f,intArrayOf(0xff897bd4.toInt(),0xff373363.toInt(),0xff17152f.toInt(),0xff5c365b.toInt()),null,Shader.TileMode.CLAMP)
    private val metal = LinearGradient(-.6f,-.7f,.6f,.5f,intArrayOf(0xff94ecff.toInt(),0xff9c85ff.toInt(),0xffff8ca6.toInt(),0xffffc78e.toInt()),null,Shader.TileMode.CLAMP)
    private val rim = Path()
    private val rimLight = LinearGradient(-.8f,-.5f,.8f,.45f,
        intArrayOf(0x45a2f7ff,0xcc9ceaff.toInt(),0x44d3a3ff,0xbfffabad.toInt(),0x48ffbd81),null,Shader.TileMode.CLAMP)
    private val glow = RadialGradient(0f,0f,1f,intArrayOf(0x45563ea2,0x382e3cc3,0x002d2491),null,Shader.TileMode.CLAMP)
    private var time = 0.0
    private var last = 0L
    private var aimX = 0f
    private var aimY = 0f
    private var tiltX = 0f
    private var tiltY = 0f
    private var pressedLight = 0f
    private fun lit(a: Int, b: Int, t: Double, shade: Double): Int {
        fun channel(shift: Int): Int {
            val x = (a ushr shift) and 255
            return ((x + (((b ushr shift) and 255) - x)*t)*shade).toInt().coerceIn(0,255)
        }
        return Color.rgb(channel(16),channel(8),channel(0))
    }
    override fun onTouchEvent(e: MotionEvent): Boolean {
        if (!touchEnabled) return false
        when (e.actionMasked) {
            MotionEvent.ACTION_DOWN, MotionEvent.ACTION_MOVE -> {
                aimX = (2*e.x/width.coerceAtLeast(1)-1).coerceIn(-1f,1f)
                aimY = (2*e.y/height.coerceAtLeast(1)-1).coerceIn(-1f,1f)
                pressedLight = 1f
            }
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> { aimX = 0f; aimY = 0f }
            else -> return false
        }
        invalidate()
        return true
    }
    override fun onDraw(canvas: Canvas) {
        val animating = !still && (android.os.Build.VERSION.SDK_INT < 26 || ValueAnimator.areAnimatorsEnabled())
        val now = SystemClock.uptimeMillis()
        val dt = (now-last).coerceIn(0,50)/1000.0
        last = now
        if (animating) time += dt
        val t = if (animating) time else 0.0
        tiltX += (aimX-tiltX)*.20f; tiltY += (aimY-tiltY)*.20f
        pressedLight *= .94f
        val listening = phase == "Listening"
        val talking = phase == "Speaking"
        val working = phase == "Working"
        val welcome = phase == "Welcome"
        val small = min(width,height) / resources.displayMetrics.density < 80
        val r = min(width,height)*.46f
        if (r <= 0f) return
        canvas.save()
        canvas.translate(width*.5f,height*.5f)
        canvas.scale(r,r)
        paint.color = Color.WHITE; paint.shader = glow
        canvas.drawCircle(0f,0f,1f,paint); paint.shader = null
        val wave = sin(t * (if (working) 1.8 else if (talking) 1.1 else .51))
        canvas.rotate((if (welcome) 0 else -34).toFloat() + (wave*4).toFloat() + tiltX*8)
        val sweep = t*(if (working) .28 else if (talking) .14 else .045)
        for (i in 0..segments) {
            val c = cosines[i]; val s = sines[i]
            val theta = PI*2*i/segments
            val twist = sin(theta + .5 + .45*wave + tiltX*.55)
            val width = .13 + .12*(1 + twist)
            val idx = ((i.toDouble()/segments + sweep) % 1.0)*6
            val k = idx.toInt().coerceIn(0,5)
            val ripple = if (listening || talking) .025*sin(theta*3+t*3.8) else 0.0
            val fold = .13*cos(theta*2+.4+wave*.35)
            for (j in 0..lanes) {
                val edge = j.toDouble()/lanes*2-1
                val radius = .73 + edge*width*.77 + ripple
                val v = i*stride+j
                vertices[2*v] = (c * radius + .09*s*s*edge).toFloat()
                vertices[2*v+1] = (s*radius*(if (welcome) .88 else .65) + fold*edge + tiltY*.08*c).toFloat()
                val shine = .13*(1+cos(theta*2-t*.42+edge*1.3)) + pressedLight*.1
                colors[v] = lit(stops[k],stops[k+1],idx-k,shades[j]+shine)
            }
        }
        paint.color=Color.WHITE
        canvas.drawVertices(Canvas.VertexMode.TRIANGLES,vertices.size,vertices,0,null,0,colors,0,indices,0,indices.size,paint)
        paint.style=Paint.Style.STROKE
        paint.shader=rimLight
        paint.strokeWidth=if(small) .028f else .009f
        for(edge in 0..1){
            rim.rewind()
            for(i in 0..segments){
                val index=2*(i*stride+edge*lanes)
                if(i==0)rim.moveTo(vertices[index],vertices[index+1])
                else rim.lineTo(vertices[index],vertices[index+1])
            }
            rim.close()
            canvas.drawPath(rim,paint)
        }
        paint.shader=null
        paint.style=Paint.Style.FILL
        if(welcome){
            paint.shader=visor
            canvas.drawOval(-.51f,-.35f,.51f,.38f,paint)
            paint.shader=metal
            paint.style=Paint.Style.STROKE;paint.strokeWidth=.05f;paint.strokeCap=Paint.Cap.ROUND
            canvas.drawArc(-.8f,-.76f,.8f,.85f,173f,194f,false,paint)
            paint.style=Paint.Style.FILL
            canvas.drawRoundRect(-.87f,-.13f,-.71f,.22f,.08f,.08f,paint)
            canvas.drawRoundRect(.71f,-.13f,.87f,.22f,.08f,.08f,paint)
            paint.shader=null
            paint.style=Paint.Style.STROKE; paint.strokeWidth=.038f; paint.strokeCap=Paint.Cap.ROUND
            paint.color=0xffffcfb0.toInt()
            for(i in 0..1){
                val x=if(i==0)-.17f else .17f
                face.set(x-.067f,-.025f,x+.067f,.09f)
                canvas.drawArc(face,196f,148f,false,paint)
            }
            canvas.drawArc(-.09f,.06f,.09f,.18f,18f,144f,false,paint)
            paint.style=Paint.Style.FILL
        }
        canvas.restore()
        if(animating && isShown && windowVisibility==VISIBLE && (!small || phase!="Idle" || isPressed || touchEnabled)){
            if(leanPhone || small || phase=="Idle")postInvalidateDelayed(if(leanPhone || small) 40L else 32L)
            else postInvalidateOnAnimation()
        }
    }
}

class CompanionManager : SimpleViewManager<CompanionView>() {
    override fun getName() = "ArmanCompanion"
    override fun createViewInstance(context: ThemedReactContext) = CompanionView(context)
    @ReactProp(name="phase") fun phase(view: CompanionView, value: String?) { view.phase=value?:"Idle" }
    @ReactProp(name="still") fun still(view: CompanionView, value: Boolean) { view.still=value }
    @ReactProp(name="touchEnabled") fun interactive(view: CompanionView, value: Boolean) { view.touchEnabled=value }
}
