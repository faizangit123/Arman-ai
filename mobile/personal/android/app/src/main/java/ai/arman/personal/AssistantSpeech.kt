package ai.arman.personal

import android.content.Context
import android.content.BroadcastReceiver
import android.content.Intent
import android.content.IntentFilter
import android.app.KeyguardManager
import android.os.PowerManager
import androidx.core.content.ContextCompat
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import com.facebook.react.bridge.*
import java.util.Locale

/** Foreground speech only. A turn owns its audio focus, callbacks and synthesis deadline. */
class AssistantSpeech(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx), LifecycleEventListener {
    override fun getName() = "ArmanSpeech"
    private val main = Handler(Looper.getMainLooper())
    private val audio = ctx.getSystemService(Context.AUDIO_SERVICE) as AudioManager
    private val attrs = AudioAttributes.Builder().setUsage(if(Build.VERSION.SDK_INT>=26)AudioAttributes.USAGE_ASSISTANT else AudioAttributes.USAGE_MEDIA)
        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build()
    private var engine: TextToSpeech? = null
    private var ready = false
    private var generation = 0
    private var focusRequest: AudioFocusRequest? = null
    private var focusListener: AudioManager.OnAudioFocusChangeListener? = null
    private data class Turn(val id:String,val text:String,val locale:String,val rate:Float,val answer:Promise,var started:Boolean=false,
        var lastRange:Int=0,var captionEnd:Int=0)
    private var active: Turn? = null
    private val deadline = Runnable {
        if(!ready)releaseEngine()
        finish("timeout",true)
    }
    // The overlay service and React activity share the same main thread.
    // Cancelling a session never starts an activity or a second recognizer.
    private val interruption: (String) -> Unit = { reason ->
        VoiceLifecycle.handoff(false)
        completedPath=null
        finish("stopped", true)
        FloatingControl.caption(null)
        if (ctx.hasActiveReactInstance()) ctx.emitDeviceEvent("ArmanVoiceStopped", reason)
    }
    private val privacy = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            when (intent.action) {
                Intent.ACTION_SCREEN_OFF -> interruption("locked")
                AudioManager.ACTION_AUDIO_BECOMING_NOISY -> if(active!=null)interruption("route")
                AudioManager.ACTION_MICROPHONE_MUTE_CHANGED -> if (audio.isMicrophoneMute) interruption("muted")
            }
        }
    }
    init {
        ctx.addLifecycleEventListener(this)
        VoiceLifecycle.stop = interruption
        ContextCompat.registerReceiver(ctx, privacy, IntentFilter().apply {
            addAction(Intent.ACTION_SCREEN_OFF)
            addAction(AudioManager.ACTION_AUDIO_BECOMING_NOISY)
            addAction(AudioManager.ACTION_MICROPHONE_MUTE_CHANGED)
        }, ContextCompat.RECEIVER_NOT_EXPORTED)
    }

    private val recognition = OfflineRecognition(ctx)
    @ReactMethod fun offlineLanguage(tag: String, download: Boolean, result: Promise) {
        recognition.language(tag, download, result)
    }

    @ReactMethod fun captureStatus(result: Promise) {
        main.post {
            val activity = ctx.currentActivity
            val state = when {
                activity == null || activity.isFinishing || activity.isDestroyed ||
                    ctx.lifecycleState != com.facebook.react.common.LifecycleState.RESUMED -> "background"
                ctx.getSystemService(KeyguardManager::class.java).isDeviceLocked ||
                    !ctx.getSystemService(PowerManager::class.java).isInteractive -> "locked"
                ContextCompat.checkSelfPermission(ctx, android.Manifest.permission.RECORD_AUDIO) !=
                    android.content.pm.PackageManager.PERMISSION_GRANTED -> "denied"
                audio.isMicrophoneMute -> "muted"
                else -> "ready"
            }
            result.resolve(state)
        }
    }

    @ReactMethod fun play(id:String,text:String,language:String,rate:Double,result:Promise) {
        main.post {
            finish("stopped",true)
            completedPath=null
            if(id.startsWith("overlay-")){result.resolve("stopped");return@post}
            if(ctx.getSystemService(KeyguardManager::class.java).isDeviceLocked ||
                !ctx.getSystemService(PowerManager::class.java).isInteractive){result.resolve("background");return@post}
            if((ctx.lifecycleState!=com.facebook.react.common.LifecycleState.RESUMED || ctx.currentActivity==null)){
                result.resolve("background");return@post
            }
            active=Turn(id,text,language,rate.toFloat(),result)
            main.postDelayed(deadline,6500L)
            try{
                if(ready)synthesize() else initializeSpeechEngine()
            }catch(_:RuntimeException){releaseEngine();finish("engineError",false)}
        }
    }
    private var pendingPath:(()->Unit)?=null
    private fun initializeSpeechEngine(){
        if(engine!=null)return
        val current=++generation
        engine=TextToSpeech(ctx.applicationContext){ status -> main.post {
            if(generation!=current)return@post
            if(status!=TextToSpeech.SUCCESS){
                releaseEngine();finish("engineError",false)
            }else{
                ready=true
                engine?.setAudioAttributes(attrs)
                engine?.setOnUtteranceProgressListener(listener)
            }
            pendingPath?.invoke();pendingPath=null
            if(ready)synthesize()
        } }
    }

    // Query the speech stack without recording or producing sound. Multiple
    // routes, missing packs and indeterminate outputs have no portable proof.
    private fun offlineVoice(tts:TextToSpeech,language:Locale)=tts.voices.orEmpty().filter { voice ->
        !voice.isNetworkConnectionRequired && voice.locale.language==language.language &&
            TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED !in voice.features.orEmpty()
    }.maxWithOrNull(compareBy<android.speech.tts.Voice>(
        {it.locale==language},{it.locale.country==language.country},
        {it.quality},{-it.latency},{it.name}))

    private fun path(tag:String,rate:Float,playing:Boolean=false):String? {
        if(Build.VERSION.SDK_INT<33||!ready||audio.isStreamMute(AudioManager.STREAM_MUSIC))return null
        val tts=engine?:return null
        val voice=offlineVoice(tts,Locale.forLanguageTag(tag))?:return null
        if(playing&&tts.voice?.let { it.name==voice.name && it.locale==voice.locale && !it.isNetworkConnectionRequired }!=true)return null
        val route=audio.getAudioDevicesForAttributes(attrs).singleOrNull()?:return null
        val provider=tts.defaultEngine?:return null
        val version=ctx.packageManager.getPackageInfo(provider,0).longVersionCode
        // No Bluetooth names, addresses, microphone samples or transcripts.
        return listOf("Android-on-device",Build.VERSION.INCREMENTAL,provider,version,voice.name,tag,rate,
            route.type,route.id).joinToString("|")
    }
    @ReactMethod fun voicePath(tag:String,rate:Double,result:Promise){
        main.post {
            if(ctx.lifecycleState!=com.facebook.react.common.LifecycleState.RESUMED||pendingPath!=null){
                result.resolve(null);return@post
            }
            val resolve:()->Unit={result.resolve(runCatching{path(tag,rate.toFloat())}.getOrNull())}
            if(ready){resolve();return@post}
            pendingPath=resolve
            main.postDelayed({
                if(pendingPath===resolve){pendingPath=null;result.resolve(null)}
            },2200)
            try{initializeSpeechEngine()}catch(_:RuntimeException){pendingPath=null;result.resolve(null)}
        }
    }
    private var startPath:String?=null
    private var completedPath:Pair<String,String>?=null
    @ReactMethod fun completedVoicePath(id:String,result:Promise){
        main.post {
            val proof=completedPath?.takeIf{it.first==id}
            if(proof!=null)completedPath=null
            result.resolve(proof?.second)
        }
    }
    private fun foreground()=ctx.lifecycleState==com.facebook.react.common.LifecycleState.RESUMED &&
        ctx.currentActivity?.let{!it.isFinishing&&!it.isDestroyed}==true &&
        !ctx.getSystemService(KeyguardManager::class.java).isDeviceLocked &&
        ctx.getSystemService(PowerManager::class.java).isInteractive
    private fun synthesize(){
        val turn=active?:return
        val tts=engine?:return
        // Initialization may settle after lock or a window transition.
        if(!foreground()){finish("background",true);return}
        try{
            val listener=AudioManager.OnAudioFocusChangeListener { change ->
                if(change<0)main.post { if(active===turn)finish("focusLost",true) }
            }
            focusListener=listener
            val granted=if(Build.VERSION.SDK_INT>=26){
                val request=AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
                    .setAudioAttributes(attrs).setOnAudioFocusChangeListener(listener,main).build()
                focusRequest=request;audio.requestAudioFocus(request)
            } else {
                @Suppress("DEPRECATION")
                audio.requestAudioFocus(listener,AudioManager.STREAM_MUSIC,AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
            }
            if(granted!=AudioManager.AUDIOFOCUS_REQUEST_GRANTED){finish("focusDenied",false);return}
            val language=if(turn.locale.isBlank())Locale.getDefault() else Locale.forLanguageTag(turn.locale)
            // Android may choose a network voice even for an installed language.
            // Keep private replies offline and never request a pack while speaking.
            val selected=offlineVoice(tts,language)
            if(selected==null || tts.setVoice(selected)!=TextToSpeech.SUCCESS ||
                tts.voice?.let { it.name==selected.name && !it.isNetworkConnectionRequired }!=true){
                finish("languageUnavailable",false);return
            }
            if(tts.setSpeechRate(turn.rate.coerceIn(.6f,1.6f))!=TextToSpeech.SUCCESS){
                finish("engineError",false);return
            }
            if(!foreground()){finish("background",true);return}
            if(tts.speak(turn.text,TextToSpeech.QUEUE_FLUSH,null,turn.id)!=TextToSpeech.SUCCESS)finish("engineError",false)
        }catch(_:RuntimeException){finish("engineError",true)}
    }
    // TTS offsets are UTF-16 positions. Advance to whole words, never
    // split a Hindi grapheme or roll back when callbacks arrive late.
    private fun showThrough(turn:Turn,offset:Int){
        if(active!==turn || offset<=turn.captionEnd)return
        var end=offset.coerceAtMost(turn.text.length)
        while(end<turn.text.length&&!turn.text[end].isWhitespace())end++
        turn.captionEnd=end
        FloatingControl.caption(turn.text.take(end))
    }
    // Some offline voices omit range events. Estimate captions only.
    // Never turn these ticks into audio pulses or qualification evidence.
    private val captionTick=object:Runnable{
        override fun run(){
            val turn=active?:return
            if(!turn.started||!turn.id.startsWith("overlay-")||turn.lastRange!=0)return
            if(!FloatingControl.visible()){finish("stopped",true);return}
            var next=turn.captionEnd
            while(next<turn.text.length&&turn.text[next].isWhitespace())next++
            if(next>=turn.text.length)return
            showThrough(turn,next+1)
            main.postDelayed(this,(380f/turn.rate.coerceIn(.6f,1.6f)).toLong())
        }
    }
    private val listener=object:UtteranceProgressListener(){
        override fun onStart(id:String){main.post {
            val turn=active?:return@post
            if(turn.id!=id||turn.started)return@post
            if(!foreground()){finish("background",true);return@post}
            if(id.startsWith("overlay-")){
                if(!FloatingControl.visible()){finish("stopped",true);return@post}
                FloatingControl.phase("Speaking")
                showThrough(turn,1)
                main.postDelayed(captionTick,(380f/turn.rate.coerceIn(.6f,1.6f)).toLong())
            }
            startPath=runCatching { path(turn.locale,turn.rate,true) }.getOrNull()
            completedPath=null
            turn.started=true;SpeechPulse.last=android.os.SystemClock.uptimeMillis()
            main.removeCallbacks(deadline)
            main.postDelayed(deadline,(turn.text.length*135L+9000L).coerceAtLeast(15000L))
            if(ctx.hasActiveReactInstance())ctx.emitDeviceEvent("ArmanSpeechStarted",id)
        }}
        override fun onRangeStart(id:String,start:Int,end:Int,frame:Int){
            main.post{
                val turn=active?:return@post
                if(turn.id==id&&turn.started&&start>=0&&end>start&&end<=turn.text.length&&end>turn.lastRange){
                    turn.lastRange=end
                    if(id.startsWith("overlay-")){
                        main.removeCallbacks(captionTick)
                        if(!FloatingControl.visible()){finish("stopped",true);return@post}
                        showThrough(turn,end)
                    }
                    SpeechPulse.last=android.os.SystemClock.uptimeMillis()
                    if(ctx.hasActiveReactInstance()){
                        ctx.emitDeviceEvent("ArmanSpeechBoundary",id)
                        ctx.emitDeviceEvent("ArmanSpeechRange", Arguments.createMap().apply{
                            putString("id",id);putInt("start",start);putInt("end",end)
                        })
                    }
                }
            }
        }
        override fun onDone(id:String){main.post{
            val turn=active?:return@post
            if(turn.id!=id)return@post
            // No matching start means neither a completed transcript
            // nor a time sample for the qualification panel.
            finish(when {
                !turn.started -> "engineError"
                !foreground() -> "background"
                else -> "done"
            },false)
        }}
        @Deprecated("Android callback") override fun onError(id:String){main.post{if(active?.id==id)finish(if(active?.started==true)"interrupted" else "engineError",false)}}
        override fun onStop(id:String,interrupted:Boolean){main.post{if(active?.id==id)finish("stopped",false)}}
    }
    private fun finish(reason:String,stop:Boolean){
        val turn=active?:return
        val before=startPath
        if(turn.started&&reason=="done"&&before!=null&&before==runCatching{path(turn.locale,turn.rate,true)}.getOrNull())
            completedPath=turn.id to before
        startPath=null
        active=null;main.removeCallbacks(deadline);main.removeCallbacks(captionTick)
        if(turn.id.startsWith("overlay-")){
            FloatingControl.phase("Idle")
            FloatingControl.caption(if(reason=="done")turn.text else null)
        }
        if(stop)runCatching{engine?.stop()}
        if(Build.VERSION.SDK_INT>=26)focusRequest?.let{audio.abandonAudioFocusRequest(it)}
        else {
            @Suppress("DEPRECATION")
            focusListener?.let{audio.abandonAudioFocus(it)}
        }
        focusRequest=null;focusListener=null
        turn.answer.resolve(if(reason=="timeout" && turn.started)"interrupted" else reason)
    }
    private fun releaseEngine(){generation++;ready=false;runCatching{engine?.shutdown()};engine=null}
    @ReactMethod fun stop(result:Promise){main.post{completedPath=null;finish("stopped",true);result.resolve(null)}}
    @ReactMethod fun isSpeaking(result:Promise){main.post{result.resolve(active!=null)}}
    override fun onHostResume(){main.post{
        VoiceLifecycle.handoff(false)
        if(active?.id?.startsWith("overlay-")==true)finish("stopped",true)
        FloatingControl.caption(null)
    }}
    override fun onHostPause(){main.post{completedPath=null;finish("background",true)}}
    override fun onHostDestroy(){main.post{finish("stopped",true);releaseEngine()}}
    override fun invalidate(){
        if (VoiceLifecycle.stop === interruption) VoiceLifecycle.stop = null
        recognition.close()
        ctx.unregisterReceiver(privacy)
        ctx.removeLifecycleEventListener(this)
        onHostDestroy()
        super.invalidate()
    }
}

internal object VoiceLifecycle {
    // Only one recently accepted, non-document launch may announce itself.
    // A model answer that happens to start with "Opened" cannot authorize audio.
    private val until = java.util.concurrent.atomic.AtomicLong(0L)
    fun handoff(allowed: Boolean) {
        until.set(if (allowed) android.os.SystemClock.elapsedRealtime() + 5000L else 0L)
    }
    fun consumeHandoff() = until.getAndSet(0L) > android.os.SystemClock.elapsedRealtime()
    @Volatile var stop: ((String) -> Unit)? = null
}

internal object SpeechPulse { @Volatile var last=0L }
