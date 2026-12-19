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
    private data class Turn(val id:String,val text:String,val locale:String,val rate:Float,val answer:Promise,var started:Boolean=false)
    private var active: Turn? = null
    private val deadline = Runnable {
        if(!ready)releaseEngine()
        finish("timeout",true)
    }
    // The overlay service and React activity share the same main thread.
    // Cancelling a session never starts an activity or a second recognizer.
    private val interruption: (String) -> Unit = { reason ->
        VoiceLifecycle.handoff(false)
        finish("stopped", true)
        FloatingControl.caption(null)
        if (ctx.hasActiveReactInstance()) ctx.emitDeviceEvent("ArmanVoiceStopped", reason)
    }
    private val privacy = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            when (intent.action) {
                Intent.ACTION_SCREEN_OFF -> interruption("locked")
                AudioManager.ACTION_MICROPHONE_MUTE_CHANGED -> if (audio.isMicrophoneMute) interruption("muted")
            }
        }
    }
    init {
        ctx.addLifecycleEventListener(this)
        VoiceLifecycle.stop = interruption
        ContextCompat.registerReceiver(ctx, privacy, IntentFilter().apply {
            addAction(Intent.ACTION_SCREEN_OFF)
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
            val handoff=id.startsWith("overlay-") && FloatingControl.visible() &&
                VoiceLifecycle.consumeHandoff() &&
                text in setOf("I opened it. Tap me to continue.","Khol diya. Main yahin hoon.")
            if(id.startsWith("overlay-") && !handoff){result.resolve("stopped");return@post}
            if(ctx.getSystemService(KeyguardManager::class.java).isDeviceLocked ||
                !ctx.getSystemService(PowerManager::class.java).isInteractive){result.resolve("background");return@post}
            if(!handoff && (ctx.lifecycleState!=com.facebook.react.common.LifecycleState.RESUMED || ctx.currentActivity==null)){
                result.resolve("background");return@post
            }
            active=Turn(id,text,language,rate.toFloat(),result)
            main.postDelayed(deadline,6500L)
            try {
                if(engine==null) {
                    val current=++generation
                    engine=TextToSpeech(ctx.applicationContext){ status -> main.post {
                        if(generation!=current)return@post
                        if(status!=TextToSpeech.SUCCESS){releaseEngine();finish("engineError",false);return@post}
                        ready=true
                        engine?.setAudioAttributes(attrs)
                        engine?.setOnUtteranceProgressListener(listener)
                        synthesize()
                    } }
                } else if(ready)synthesize()
            }catch(_:RuntimeException){releaseEngine();finish("engineError",false)}
        }
    }
    private fun synthesize(){
        val turn=active?:return
        val tts=engine?:return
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
            if(tts.setLanguage(language)<TextToSpeech.LANG_AVAILABLE){finish("languageUnavailable",false);return}
            tts.setSpeechRate(turn.rate.coerceIn(.6f,1.6f))
            if(tts.speak(turn.text,TextToSpeech.QUEUE_FLUSH,null,turn.id)!=TextToSpeech.SUCCESS)finish("engineError",false)
        }catch(_:RuntimeException){finish("engineError",true)}
    }
    private val listener=object:UtteranceProgressListener(){
        override fun onStart(id:String){main.post {
            val turn=active?:return@post
            if(turn.id!=id)return@post
            if(id.startsWith("overlay-")){
                if(!FloatingControl.visible()){finish("stopped",true);return@post}
                FloatingControl.phase("Speaking")
                FloatingControl.caption(turn.text.substringBefore(" "))
            }
            turn.started=true;SpeechPulse.last=android.os.SystemClock.uptimeMillis()
            main.removeCallbacks(deadline)
            main.postDelayed(deadline,(turn.text.length*135L+9000L).coerceAtLeast(15000L))
            if(ctx.hasActiveReactInstance())ctx.emitDeviceEvent("ArmanSpeechStarted",id)
        }}
        override fun onRangeStart(id:String,start:Int,end:Int,frame:Int){
            main.post{
                if(active?.id==id){
                    if(id.startsWith("overlay-"))FloatingControl.caption(active?.text?.take(end.coerceAtLeast(0)))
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
        override fun onDone(id:String){main.post{if(active?.id==id)finish("done",false)}}
        @Deprecated("Android callback") override fun onError(id:String){main.post{if(active?.id==id)finish(if(active?.started==true)"interrupted" else "engineError",false)}}
        override fun onStop(id:String,interrupted:Boolean){main.post{if(active?.id==id)finish("stopped",false)}}
    }
    private fun finish(reason:String,stop:Boolean){
        val turn=active?:return
        active=null;main.removeCallbacks(deadline)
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
    @ReactMethod fun stop(result:Promise){main.post{finish("stopped",true);result.resolve(null)}}
    @ReactMethod fun isSpeaking(result:Promise){main.post{result.resolve(active!=null)}}
    override fun onHostResume(){main.post{
        VoiceLifecycle.handoff(false)
        if(active?.id?.startsWith("overlay-")==true)finish("stopped",true)
        FloatingControl.caption(null)
    }}
    override fun onHostPause(){main.post{finish("background",true)}}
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
