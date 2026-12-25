package ai.arman.personal

import android.content.Context
import android.graphics.*
import android.os.SystemClock
import android.widget.ImageView
import kotlin.math.*

/** Original layered model at icon scale. The service never captures outside its own bounds. */
internal class CompanionOrb(ctx:Context): ImageView(ctx){
    private val names=listOf("body_clean","eye_left","eye_right","sphere_terracotta","sphere_coral","sphere_cream_peach","ground_shadow")
    private val layers=runCatching{names.mapIndexed{i,n->
        ctx.assets.open("companion/C02_0"+(i+1)+"_"+n+".png").use{
            requireNotNull(BitmapFactory.decodeStream(it,null,BitmapFactory.Options().apply{inSampleSize=4}))
        }
    }}.getOrNull()
    private var mood="Idle"
    private class Mark(val color:Int,path:String){
        val glyph=if(path.isEmpty())null else androidx.core.graphics.PathParser.createPathFromPathData(path)
    }
    private val marks=mapOf(
        "Ready" to Mark(0xffdfbba3.toInt(),""),
        "Listening" to Mark(0xffbf3d1c.toInt(),"M-62 26v-52M-32 56V-56M0 80V-80M32 45V-45M62 20v-40"),
        "Thinking" to Mark(0xffa86529.toInt(),"M-62 0h2M0 0h2M62 0h2"),
        "Speaking" to Mark(0xffb63d1e.toInt(),"M-75 24h31l31 39V-63l-31 39h-31ZM24-29Q52 0 24 29M55-60Q105 0 55 60"),
        "Searching" to Mark(0xff416389.toInt(),"M16 16l55 55M28-20a48 48 0 1 0 -96 0a48 48 0 1 0 96 0"),
        "Comparing" to Mark(0xff635994.toInt(),"M-75-32H75l-36-36M75 32H-75l36 36"),
        "Writing" to Mark(0xff965e32.toInt(),"M-68 68l12-50L36-74l38 38L-18 56Z"),
        "Saving" to Mark(0xffa74428.toInt(),"M0-75V24l40-40M0 24l-40-40M-65 42V65H65V42"),
        "Saved" to Mark(0xff23705d.toInt(),"M-71 0l46 47 94-102"),
        "Review" to Mark(0xff9a6118.toInt(),"M0-72V11M0 63v2"),
        "Message" to Mark(0xff226958.toInt(),"M-70-51H70V35H-7l-42 32V35H-70Z"),
        "Paused" to Mark(0xff716c66.toInt(),"M-32-50V50M32-50V50"),
        "Offline" to Mark(0xff716c66.toInt(),"M-68-68L68 68M-62-7Q-3-72 67-7M-24 28Q0 5 24 28M0 61v2"),
        "Retry" to Mark(0xffb23d33.toInt(),"M-63 0A63 63 0 1 0 -34-53L-60-25M-65-64V-22H-24"),
        "Locked" to Mark(0xff514c49.toInt(),"M-58-9H58V65H-58ZM-32-10V-39a32 32 0 1 1 64 0V-10"),
        "Done" to Mark(0xff207153.toInt(),"M-71 0l46 47 94-102")
    )
    private val paint=Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
    private val rect=RectF()
    private var tx=0f;private var ty=0f;private var x=0f;private var y=0f
    private var release=0L
    private var last=0L
    private fun motion()=android.os.Build.VERSION.SDK_INT<26 || android.animation.ValueAnimator.areAnimatorsEnabled()
    init{if(layers==null)setImageResource(R.drawable.arman_bubble)}
    fun setMood(value:String){mood=value;invalidate()}
    fun aim(dx:Float,dy:Float){
        if(!motion())return
        tx=dx.coerceIn(-1f,1f);ty=dy.coerceIn(-1f,1f)
        release=SystemClock.uptimeMillis()+350;invalidate()
    }
    override fun onDraw(canvas:Canvas){
        val art=layers ?: return super.onDraw(canvas)
        val now=SystemClock.uptimeMillis()
        val animate=motion()
        if(now>release){tx=0f;ty=0f}
        val damping=1f-exp(-(now-last).coerceIn(1,60)/88f);last=now
        x+=(tx-x)*damping;y+=(ty-y)*damping
        if(!animate){x=0f;y=0f}
        val d=min(width,height).toFloat()
        val t=if(animate)(now%12000)/1000f else 0f
        val busy=mood in listOf("Working","Executing","Writing","Searching","Comparing","Saving","Thinking")
        val speaking=mood=="Speaking"
        val pulse=if(speaking&&animate) (1f-(now-SpeechPulse.last)/270f).coerceIn(0f,1f) else 0f
        val listening=mood=="Listening"
        val active=busy||speaking||listening
        val scale=d/1280f
        canvas.save();canvas.translate(d/2,d/2);canvas.scale(scale,scale)
        paint.style=Paint.Style.FILL
        for(i in intArrayOf(6,4,0,1,2,3,5)){
            val eye=i==1||i==2
            val satellite=i in 3..5
            val dx=if(eye)x*46f else if(satellite && active && animate)sin(t*PI.toFloat()+i)*21 else 0f
            val dy=if(eye)y*28f else if(satellite&&speaking)-32f*pulse else if(satellite&&active&&animate)cos(t*PI.toFloat()+i)*28 else 0f
            rect.set(-765f+dx,-1320f+dy,765f+dx,1400f+dy)
            canvas.drawBitmap(art[i],null,rect,paint)
        }
        canvas.restore()
        val mark=marks.getValue(when(mood){"Complete"->"Done";"Working","Executing"->"Thinking";else->if(mood in marks)mood else "Ready"})
        paint.color=mark.color
        paint.style=Paint.Style.STROKE;paint.strokeWidth=.022f*d
        canvas.drawCircle(d/2,d/2,d*.472f,paint)
        if(busy||speaking||listening){
            paint.strokeWidth=d*.043f;paint.strokeCap=Paint.Cap.ROUND;paint.style=Paint.Style.STROKE
            val m=d*.05f;rect.set(m,m,d-m,d-m)
            canvas.drawArc(rect,if(busy)t*180 else 48f,if(busy)106f else if(speaking)82f+32f*pulse else 82f+sin(t*PI.toFloat()*4)*23,false,paint)
        }
        mark.glyph?.let{
            canvas.save();canvas.translate(d*.776f,d*.736f);canvas.scale(scale,scale)
            paint.style=Paint.Style.FILL;paint.color=Color.WHITE;canvas.drawCircle(0f,0f,169f,paint)
            paint.color=mark.color;canvas.drawCircle(0f,0f,147f,paint)
            paint.style=Paint.Style.STROKE;paint.strokeWidth=29f;paint.color=Color.WHITE
            paint.strokeCap=Paint.Cap.ROUND;paint.strokeJoin=Paint.Join.ROUND
            canvas.drawPath(it,paint);canvas.restore()
        }
        if(animate&&(active||now<release||abs(x)+abs(y)>.01f))postInvalidateDelayed(32)
    }
}
