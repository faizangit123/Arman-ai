package ai.arman.personal

import android.graphics.SurfaceTexture
import android.media.MediaPlayer
import android.view.Surface
import android.view.TextureView
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext

class RibbonFilmManager : SimpleViewManager<RibbonFilm>() {
    override fun getName() = "ArmanRibbonFilm"
    override fun createViewInstance(context:ThemedReactContext) = RibbonFilm(context)
    override fun onDropViewInstance(view:RibbonFilm) {
        view.release()
        super.onDropViewInstance(view)
    }
}

// The supplied film is square. Keep its own media clock and release the decoder on skip.
class RibbonFilm(private val react:ThemedReactContext) : TextureView(react), TextureView.SurfaceTextureListener {
    private var player:MediaPlayer?=null
    private var output:Surface?=null
    private var closed=false
    init { surfaceTextureListener=this; isOpaque=false }
    private fun finish(reason:String){
        if(closed)return
        release()
        react.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            .emit("ArmanRibbonEnd",reason)
    }
    fun release(){
        closed=true
        val p=player
        player=null
        p?.release()
        output?.release()
        output=null
    }
    override fun onSurfaceTextureAvailable(texture:SurfaceTexture,w:Int,h:Int) {
        if(closed || player!=null)return
        try {
            val p=MediaPlayer()
            player=p
            output=Surface(texture)
            p.setSurface(output)
            resources.openRawResourceFd(R.raw.arman_opening).use { fd ->
                p.setDataSource(fd.fileDescriptor,fd.startOffset,fd.length)
            }
            p.setVolume(0f,0f)
            p.setOnPreparedListener { if(player===it && !closed)it.start() }
            p.setOnCompletionListener { finish("completed") }
            p.setOnErrorListener { _,_,_ -> finish("unavailable");true }
            p.prepareAsync()
        } catch(_:Exception){ finish("unavailable") }
    }
    override fun onSurfaceTextureSizeChanged(texture:SurfaceTexture,w:Int,h:Int) {}
    override fun onSurfaceTextureUpdated(texture:SurfaceTexture) {}
    override fun onSurfaceTextureDestroyed(texture:SurfaceTexture):Boolean {release();return true}
}
