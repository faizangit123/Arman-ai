package ai.arman.personal

import android.content.Context
import android.graphics.SurfaceTexture
import android.opengl.EGL14.*
import android.opengl.GLES20.*
import android.os.*
import android.util.Log
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.*

/** The window owns the surface until onSurfaceTextureDestroyed transfers it here.
 * All GL objects belong to one EGL context, including in the context-loss retry. */
internal class OpticsRenderer(private val context:Context,private val surface:SurfaceTexture,
    private val lean:Boolean, private val failed:()->Unit):Thread("Arman optics"){
    @Volatile var visible=true
    @Volatile var stopped=false
    @Volatile var scene=0
    @Volatile var still=false
    @Volatile var audio=0f
    @Volatile var fraction=0f
    @Volatile var x=0f
    @Volatile var y=0f
    @Volatile var w=1
    @Volatile var h=1
    @Volatile var dirty=true
    private val power=context.getSystemService(PowerManager::class.java)
    private val cube by lazy{buffer(OpticsData.cube)}
    private val tile by lazy{buffer(OpticsData.tile)}
    private val rect=buffer(floatArrayOf(-1f,-1f,1f,-1f,-1f,1f,1f,1f))
    private fun buffer(data:FloatArray)=ByteBuffer.allocateDirect(data.size*4).order(ByteOrder.nativeOrder()).asFloatBuffer().apply{put(data);position(0)}
    private fun source(name:String)=context.assets.open("optics/"+name).bufferedReader().use{it.readText()}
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
        glBindAttribLocation(p,0,"point");glBindAttribLocation(p,1,"normal");glBindAttribLocation(p,2,"tex")
        glLinkProgram(p);glGetProgramiv(p,GL_LINK_STATUS,ok,0)
        check(ok[0]==1){glGetProgramInfoLog(p)}
        return p
    }
    override fun run(){
        try{
            for(attempt in 0..1){
                if(stopped)return
                try{render();return}catch(e:Exception){
                    if(!stopped)Log.w("ArmanOptics","Renderer reset",e)
                    if(attempt==1&&!stopped)failed()
                }
            }
        }finally{surface.release()}
    }
    private fun render(){
        val display=eglGetDisplay(EGL_DEFAULT_DISPLAY)
        check(eglInitialize(display,null,0,null,0))
        var ctx=EGL_NO_CONTEXT
        var win=EGL_NO_SURFACE
        try{
            val config=arrayOfNulls<android.opengl.EGLConfig>(1)
            check(eglChooseConfig(display,intArrayOf(EGL_SURFACE_TYPE,EGL_WINDOW_BIT,EGL_RENDERABLE_TYPE,EGL_OPENGL_ES2_BIT,
                EGL_RED_SIZE,8,EGL_GREEN_SIZE,8,EGL_BLUE_SIZE,8,EGL_ALPHA_SIZE,8,EGL_NONE),0,config,0,1,IntArray(1),0))
            ctx=eglCreateContext(display,config[0],EGL_NO_CONTEXT,intArrayOf(EGL_CONTEXT_CLIENT_VERSION,3,EGL_NONE),0)
            if(ctx==EGL_NO_CONTEXT)ctx=eglCreateContext(display,config[0],EGL_NO_CONTEXT,intArrayOf(EGL_CONTEXT_CLIENT_VERSION,2,EGL_NONE),0)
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
    private fun drawLoop(swap:()->Unit){
        val field=program("attribute vec2 point; varying vec2 uv; void main(){uv=point;gl_Position=vec4(point,0.,1.);}",source("field.frag"))
        val mesh=program(source("mesh.vert"),source("mesh.frag"))
        fun u(name:String)=glGetUniformLocation(field,name)
        fun m(name:String)=glGetUniformLocation(mesh,name)
        val sceneId=u("scene");val aspect=u("aspect");val time=u("t");val gaze=u("gaze")
        val mic=u("audio");val progress=u("fraction");val reveal=u("reveal");val motion=u("motion")
        val pixel=u("px");val intro=u("intro")
        val move=m("offset");val turn=m("turn");val scale=m("aspect");val light=m("light");val intensity=m("intensity")
        glEnable(GL_BLEND);glBlendFunc(GL_ONE,GL_ONE_MINUS_SRC_ALPHA)
        glEnableVertexAttribArray(0)
        val track=OpticsData.track
        val frame=FloatArray(7)
        var previous=-1;var age=0f;var last=0L;var level=0f;var tx=0f;var ty=0f
        var clock=0f;var slow=lean;var count=0;var start=0L;var warm=false
        while(!stopped){
            if(!visible||(!dirty&&still)){SystemClock.sleep(50L);last=0L;count=0;continue}
            dirty=false
            val now=SystemClock.uptimeMillis()
            val dt=if(last==0L)0f else min(.09f,(now-last)*.001f)
            last=now
            val id=scene
            if(id!=previous){age=0f;previous=id;count=0}
            val fixed=still
            if(fixed){age=2f;clock=0f}else{age+=dt;clock+=dt}
            val tick=min(79.99f,age*60)
            val k=tick.toInt()*7
            for(i in frame.indices)frame[i]=track[k+i]+(track[k+i+7]-track[k+i])*(tick-tick.toInt())
            val width=w;val height=h
            val unit=min(width,height).coerceAtLeast(1)/2.22f
            val ax=width/(unit*2);val ay=height/(unit*2)
            glViewport(0,0,width,height);glClearColor(0f,0f,0f,0f);glClear(GL_COLOR_BUFFER_BIT)
            val energy=if(id==4)max(0f,1f-(now-SpeechPulse.last)/270f) else audio
            level+=(energy-level)*min(1f,dt*14)
            tx+=(x-tx)*min(1f,dt*9);ty+=(y-ty)*min(1f,dt*9)
            val fade=min(1f,age*7+.24f)
            if(id==1||id==5){
                glUseProgram(mesh)
                glUniform2f(scale,ax,ay)
                glUniform1f(intensity,if(id==1)frame[1] else fade)
                val vertices=if(id==1)tile else cube
                glEnableVertexAttribArray(1);glEnableVertexAttribArray(2)
                for(i in 0..2){
                    vertices.position(i*3)
                    glVertexAttribPointer(i,if(i==2)2 else 3,GL_FLOAT,false,32,vertices)
                }
                if(id==1){
                    glEnable(GL_CULL_FACE)
                    for(r in -5..5)for(c in -3..3){
                        val cx=(c+(r and 1)*.5f)*.396f
                        val cy=r*.343f
                        val dist=abs(cy+.3f*cx-frame[2])
                        val hit=1f/(1f+dist*dist*21)
                        glUniform4f(move,cx,cy,.18f*hit-.41f*(1-frame[0])*(c*c+r*r)*.24f,.224f*frame[0])
                        glUniform3f(turn,.11f*cx,.14f*hit,-1f)
                        glUniform1f(light,.135f+.76f*hit)
                        glDrawArrays(GL_TRIANGLES,0,tile.capacity()/8)
                    }
                    glDisable(GL_CULL_FACE)
                }else{
                    val angle=.68f+clock*.39f+tx*.23f
                    val pitch=.51f+.08f*sin(clock)+ty*.12f
                    for(i in 0..8){
                        val distance=.254f+.265f*frame[5]+.054f*sin(clock*2.1f)
                        val a=if(i==0)0f else if(i and 1==0)distance else -distance
                        val b=if(i==0)0f else if(i and 2==0)distance else -distance
                        val c=if(i==0)0f else if(i and 4==0)distance else -distance
                        val z=sin(angle)*a+cos(angle)*c
                        glUniform4f(move,cos(angle)*a-sin(angle)*c,cos(pitch)*b-sin(pitch)*z,
                            sin(pitch)*b+cos(pitch)*z,if(i==0).174f else .204f)
                        glUniform3f(turn,angle,pitch,if(i==0)1f else 0f)
                        glDrawArrays(GL_TRIANGLES,0,cube.capacity()/8)
                    }
                }
                glDisableVertexAttribArray(1);glDisableVertexAttribArray(2)
            }
            glUseProgram(field)
            glUniform1i(sceneId,id);glUniform2f(aspect,ax,ay)
            glUniform2f(gaze,tx,ty);glUniform1f(time,clock);glUniform1f(intro,fade)
            glUniform1f(pixel,1f/unit);glUniform1f(mic,level);glUniform1f(progress,fraction)
            glUniform4fv(reveal,1,frame,0);glUniform3fv(motion,1,frame,4)
            glVertexAttribPointer(0,2,GL_FLOAT,false,0,rect)
            glDrawArrays(GL_TRIANGLE_STRIP,0,4)
            swap()
            if(count++==0){
                start=now
                warm=power.isPowerSaveMode||(Build.VERSION.SDK_INT>=29&&power.currentThermalStatus>=PowerManager.THERMAL_STATUS_MODERATE)
            }
            val end=SystemClock.uptimeMillis()
            if(end-start>=4000L){
                val fps=count*1000f/(end-start)
                Log.d("ArmanOptics","scene=$id rendered=$count elapsedMs=${end-start} buffer=${width}x$height")
                slow=lean||fps<28||(slow&&fps<30);count=0
            }
            val interval=if(warm)50 else if(slow)33 else 16
            SystemClock.sleep(max(0L,now+interval-end))
        }
    }
}
