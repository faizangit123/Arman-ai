package ai.arman.personal

import android.content.Context
import android.graphics.SurfaceTexture
import android.opengl.EGL14.*
import android.opengl.GLES20.*
import android.opengl.GLES30.glGenVertexArrays
import android.opengl.GLES30.glBindVertexArray
import android.view.TextureView
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.annotations.ReactProp
import android.util.Log
import java.io.DataInputStream
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.*

// Only observes pointer events already delivered to our own activity.
internal object TouchGaze {
    @Volatile var x=0f
    @Volatile var y=0f
    @Volatile var until=0L
    fun aim(dx:Float,dy:Float) {
        x=dx.coerceIn(-1f,1f);y=dy.coerceIn(-1f,1f)
        until=android.os.SystemClock.uptimeMillis()+1800L
    }
    fun release(){until=android.os.SystemClock.uptimeMillis()+260L}
}

class ArmanStageManager : SimpleViewManager<ArmanStage>() {
    override fun getName() = "ArmanStage"
    override fun createViewInstance(context:ThemedReactContext) = ArmanStage(context)
    @ReactProp(name="take")
    fun setTake(view:ArmanStage, value:String?) { view.take=value?:"Ready" }
}

class ArmanStage(context:Context):TextureView(context),TextureView.SurfaceTextureListener {
    private var worker:StageThread?=null
    var take="Ready"
        set(value){field=value;worker?.take=value}
    init { isOpaque=false;alpha=1f;surfaceTextureListener=this }
    override fun onSurfaceTextureAvailable(s:SurfaceTexture,w:Int,h:Int) {
        alpha=1f
        val thread=StageThread(context.applicationContext,s){
            post { if(surfaceTexture===s)alpha=0f }
        }
        thread.take=take;thread.w=w;thread.h=h;worker=thread
        thread.start()
    }
    override fun onSurfaceTextureUpdated(s:SurfaceTexture){
        if(worker?.isAlive==true)alpha=1f
    }
    override fun onSurfaceTextureSizeChanged(s:SurfaceTexture,w:Int,h:Int){
        worker?.w=w;worker?.h=h
    }
    override fun onWindowFocusChanged(focus:Boolean){
        super.onWindowFocusChanged(focus)
        worker?.visible=focus&&isShown
    }
    override fun onVisibilityAggregated(visible:Boolean){
        super.onVisibilityAggregated(visible)
        worker?.visible=visible&&hasWindowFocus()
    }
    override fun onSurfaceTextureDestroyed(s:SurfaceTexture):Boolean {
        val thread=worker
        worker=null
        if(thread==null)return true
        thread.detach()
        return false
    }
}

private class StageThread(val context:Context,val surface:SurfaceTexture,val failed:()->Unit):Thread("Arman V6") {
    @Volatile var w=1
    @Volatile var h=1
    @Volatile var stopped=false
    @Volatile var visible=true
    @Volatile var take="Ready"
    private var ended=false
    @Synchronized fun detach(){stopped=true;if(ended)surface.release()}
    @Synchronized fun finishSurface(){ended=true;if(stopped)surface.release()}
    private fun source(file:String)=context.assets.open("arman6/"+file).bufferedReader().use{it.readText()}
    private fun program(v:String,f:String):Int{
        val ok=IntArray(1)
        fun shader(type:Int,code:String):Int{
            val id=glCreateShader(type)
            glShaderSource(id,code); glCompileShader(id)
            glGetShaderiv(id,GL_COMPILE_STATUS,ok,0)
            check(ok[0]==1){glGetShaderInfoLog(id)}
            return id
        }
        val p=glCreateProgram()
        for(s in intArrayOf(shader(GL_VERTEX_SHADER,v),shader(GL_FRAGMENT_SHADER,f))){
            glAttachShader(p,s);glDeleteShader(s)
        }

        glLinkProgram(p);glGetProgramiv(p,GL_LINK_STATUS,ok,0)
        check(ok[0]==1){glGetProgramInfoLog(p)}
        return p
    }
    override fun run(){
        try{
            for(attempt in 0..1){
                if(stopped)return
                try{render();return}catch(e:Exception){
                    if(!stopped)Log.w("ArmanStage","Renderer reset",e)
                    if(attempt==1&&!stopped)failed()
                }
            }
        }finally{finishSurface()}
    }
    private fun render(){
        val display=eglGetDisplay(EGL_DEFAULT_DISPLAY)
        check(eglInitialize(display,null,0,null,0))
        var ctx=EGL_NO_CONTEXT
        var win=EGL_NO_SURFACE
        try{
            val config=arrayOfNulls<android.opengl.EGLConfig>(1)
            check(eglChooseConfig(display,intArrayOf(EGL_SURFACE_TYPE,EGL_WINDOW_BIT,EGL_RENDERABLE_TYPE,0x40,EGL_DEPTH_SIZE,16,
                EGL_RED_SIZE,8,EGL_GREEN_SIZE,8,EGL_BLUE_SIZE,8,EGL_ALPHA_SIZE,8,EGL_NONE),0,config,0,1,IntArray(1),0))
            ctx=eglCreateContext(display,config[0],EGL_NO_CONTEXT,intArrayOf(EGL_CONTEXT_CLIENT_VERSION,3,EGL_NONE),0)
            check(ctx!=EGL_NO_CONTEXT)
            win=eglCreateWindowSurface(display,config[0],surface,intArrayOf(EGL_NONE),0)
            check(eglMakeCurrent(display,win,win,ctx))
            drawLoop{check(eglSwapBuffers(display,win))}
        }finally{
            eglMakeCurrent(display,EGL_NO_SURFACE,EGL_NO_SURFACE,EGL_NO_CONTEXT)
            if(win!=EGL_NO_SURFACE)eglDestroySurface(display,win)
            if(ctx!=EGL_NO_CONTEXT)eglDestroyContext(display,ctx)
            eglReleaseThread()
            eglTerminate(display)
        }
    }

    private class Geometry(val vao:Int,val count:Int,val center:FloatArray)
    private fun readGeometry(input:DataInputStream):Geometry{
        val center=FloatArray(3){input.readFloat()}
        val id=IntArray(1)
        glGenVertexArrays(1,id,0)
        val vao=id[0]
        glBindVertexArray(vao)
        val count=input.readInt()
        require(count in 1..100000)
        val vertices=ByteBuffer.allocateDirect(count*4).order(ByteOrder.nativeOrder()).asFloatBuffer()
        repeat(count){vertices.put(input.readFloat())}
        vertices.position(0)
        glGenBuffers(1,id,0);glBindBuffer(GL_ARRAY_BUFFER,id[0])
        glBufferData(GL_ARRAY_BUFFER,count*4,vertices,GL_STATIC_DRAW)
        for(i in 0..1){
            glEnableVertexAttribArray(i);glVertexAttribPointer(i,3,GL_FLOAT,false,24,i*12)
        }
        val size=input.readInt()
        require(size in 3..100000)
        val indices=ByteBuffer.allocateDirect(size*2).order(ByteOrder.nativeOrder()).asShortBuffer()
        repeat(size){indices.put(input.readShort())}
        indices.position(0)
        glGenBuffers(1,id,0);glBindBuffer(GL_ELEMENT_ARRAY_BUFFER,id[0])
        glBufferData(GL_ELEMENT_ARRAY_BUFFER,size*2,indices,GL_STATIC_DRAW)
        return Geometry(vao,size,center)
    }
    private fun now()=System.nanoTime()/1e6
    private fun drawLoop(swap:()->Unit){
        val p=program(source("studio.vert"),source("studio.frag"))
        val (motion,objects)=DataInputStream(context.assets.open("arman6/stage.bin").buffered()).use{ input ->
            val actor=ArmanMotion(input,now())
            require(input.readInt()==7)
            actor to Array(7){readGeometry(input)}
        }
        glUseProgram(p)
        val track=glGetUniformLocation(p,"a[0]")
        val basis=glGetUniformLocation(p,"basis")
        val gaze=glGetUniformLocation(p,"gaze")
        var lookX=0f;var lookY=0f;var lastFrame=now()
        val part=glGetUniformLocation(p,"part")
        val center=glGetUniformLocation(p,"center")
        glEnable(GL_DEPTH_TEST);glEnable(GL_CULL_FACE)
        val a=FloatArray(23)
        val rot=FloatArray(9)
        val rad=(Math.PI/180).toFloat()
        while(!stopped){
            if(!visible){Thread.sleep(60);continue}
            val t=now()
            motion.select(take,t);motion.value(t,a)
            val uptime=android.os.SystemClock.uptimeMillis()
            // Accent the authored C02 movement only on a live speech beat.
            // Keep the eye/head transform together and release on interruption.
            if(take=="Speaking"){
                val elapsed=uptime-SpeechPulse.last
                if(elapsed in 0L..270L){
                    val beat=sin(PI*elapsed/270.0).toFloat()
                    a[0]+=1.6f*beat
                    a[4]+=.009f*beat
                    a[15]+=.017f*beat
                    a[18]+=.011f*beat
                    a[21]+=.014f*beat
                }
            }
            val follows=uptime<TouchGaze.until
            val blend=1f-exp(-((t-lastFrame).coerceIn(0.0,70.0)/(if(follows)85.0 else 215.0)).toFloat())
            lastFrame=t
            lookX+=((if(follows)TouchGaze.x else 0f)-lookX)*blend
            lookY+=((if(follows)TouchGaze.y else 0f)-lookY)*blend
            glUniform2f(gaze,.017f*lookX,-.011f*lookY)
            val x=(a[0]+lookY*4f)*rad;val y=(a[1]+lookX*6f)*rad;val z=a[2]*rad
            val ca=cos(x);val sa=sin(x);val cb=cos(y);val sb=sin(y);val cc=cos(z);val sc=sin(z)
            rot[0]=cb*cc;rot[1]=cb*sc;rot[2]=-sb
            rot[3]=sa*sb*cc-ca*sc;rot[4]=sa*sb*sc+ca*cc;rot[5]=sa*cb
            rot[6]=ca*sb*cc+sa*sc;rot[7]=ca*sb*sc-sa*cc;rot[8]=ca*cb
            glViewport(0,0,w,h)
            glClear(GL_COLOR_BUFFER_BIT or GL_DEPTH_BUFFER_BIT)
            glUniform1fv(track,23,a,0)
            glUniformMatrix3fv(basis,1,false,rot,0)
            objects.forEachIndexed{index,obj->
                glBindVertexArray(obj.vao)
                glUniform1i(part,index-1)
                glUniform3fv(center,1,obj.center,0)
                glDrawElements(GL_TRIANGLES,obj.count,GL_UNSIGNED_SHORT,0)
            }
            check(glGetError()==GL_NO_ERROR)
            swap()
            val slack=(1000.0/60-(now()-t)).toLong()
            if(slack>0)Thread.sleep(slack)
        }
    }
}
