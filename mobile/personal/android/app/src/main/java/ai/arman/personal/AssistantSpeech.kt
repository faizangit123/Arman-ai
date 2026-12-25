package ai.arman.personal

import android.content.Context
import android.content.BroadcastReceiver
import android.content.Intent
import android.content.IntentFilter
import android.app.KeyguardManager
import android.os.PowerManager
import androidx.core.content.ContextCompat
import android.media.AudioAttributes
import android.media.AudioDeviceCallback
import android.media.AudioDeviceInfo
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
    private val session = SpeechSession()
    private data class Turn(val ticket:Long,val id:String,val text:String,val locale:String,val rate:Float,val answer:Promise,var started:Boolean=false,
        var lastRange:Int=0) {
        // JS counters restart when the activity is restored. Never let
        // a queued callback from a stopped utterance match a reused key.
        val nativeId = java.util.UUID.randomUUID().toString()
        var lastFrame:Int=0
        var output:Pair<Int,Int>?=null
        var attached:Set<Pair<Int,Int>>?=null
        var voiceName:String?=null
        var voiceLocale:Locale?=null
    }
    private var active: Turn? = null
    private val deadline = Runnable {
        if(!ready)releaseEngine()
        finish("timeout",true)
    }
    // The overlay service and React activity share the same main thread.
    // Cancelling a session never starts an activity or a second recognizer.
    private fun retireProbe(){
        if(session.retire() && !ready && active==null)releaseEngine()
    }
    private val recognition = OfflineRecognition(ctx)
    private val interruption: (String) -> Unit = { reason ->
        session.cancel()
        retireProbe()
        VoiceLifecycle.handoff(false)
        recognition.close()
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
    // A Bluetooth or USB switch can bypass ACTION_AUDIO_BECOMING_NOISY.
    // Never carry a private utterance or an unconsumed trial receipt to
    // a different sink. Only compare local type and id, never addresses.
    private fun outputKey():Pair<Int,Int>? {
        if(Build.VERSION.SDK_INT<33)return null
        return runCatching {
            audio.getAudioDevicesForAttributes(attrs).singleOrNull()?.let { it.type to it.id }
        }.getOrNull()
    }
    private fun attachedOutputs()=runCatching {
        audio.getDevices(AudioManager.GET_DEVICES_OUTPUTS).map { it.type to it.id }.toSet()
    }.getOrNull()
    private fun routeLost(turn:Turn, current:Pair<Int,Int>?, removed:Set<Pair<Int,Int>> = emptySet()) =
        turn.output?.let { session.outputLost(it,current,removed) }
            ?: session.uncertainRouteChanged(turn.attached,attachedOutputs(),removed)
    private fun recheckOutput(removed:Array<out AudioDeviceInfo>){
        if(active==null&&completedPath==null)return
        val current=outputKey()
        val sinks=removed.filter{it.isSink}.map{it.type to it.id}.toSet()
        fun lost(prior:Pair<Int,Int>)=session.outputLost(prior,current,sinks)
        if(completedPath?.let{lost(it.output)}==true)completedPath=null
        if(active?.let{routeLost(it,current,sinks)}==true)interruption("route")
    }
    private val outputs=object:AudioDeviceCallback(){
        override fun onAudioDevicesRemoved(devices:Array<out AudioDeviceInfo>){recheckOutput(devices)}
        override fun onAudioDevicesAdded(devices:Array<out AudioDeviceInfo>){
            if(devices.any{it.isSink})recheckOutput(emptyArray())
        }
    }
    private val observingOutputs=runCatching{
        audio.registerAudioDeviceCallback(outputs,main)
    }.isSuccess
    init {
        ctx.addLifecycleEventListener(this)
        VoiceLifecycle.stop = interruption
        ContextCompat.registerReceiver(ctx, privacy, IntentFilter().apply {
            addAction(Intent.ACTION_SCREEN_OFF)
            addAction(AudioManager.ACTION_AUDIO_BECOMING_NOISY)
            addAction(AudioManager.ACTION_MICROPHONE_MUTE_CHANGED)
        }, ContextCompat.RECEIVER_NOT_EXPORTED)
    }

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
        val ticket=session.ticket()
        main.post {
            if(!session.current(ticket)){result.resolve("stopped");return@post}
            // Compact speech uses the foreground activity's normal keys.
            // A retired service request must not stop that activity's turn.
            if(id.startsWith("overlay-") || id.isBlank() || text.isBlank() || !rate.isFinite()){
                result.resolve("stopped");return@post
            }
            finish("stopped",true)
            completedPath=null
            if(ctx.getSystemService(KeyguardManager::class.java).isDeviceLocked ||
                !ctx.getSystemService(PowerManager::class.java).isInteractive){result.resolve("background");return@post}
            if((ctx.lifecycleState!=com.facebook.react.common.LifecycleState.RESUMED || ctx.currentActivity==null)){
                result.resolve("background");return@post
            }
            // Bind before starting the service. A cold TTS connection
            // may outlast the headset the user had on when they asked.
            active=Turn(ticket,id,text,language,rate.toFloat(),result).also {
                it.output=outputKey()
                if(it.output==null)it.attached=attachedOutputs()
            }
            main.postDelayed(deadline,6500L)
            try{
                if(ready)synthesize() else initializeSpeechEngine()
            }catch(_:RuntimeException){releaseEngine();finish("engineError",false)}
        }
    }
    private fun initializeSpeechEngine(){
        if(engine!=null)return
        val current=++generation
        engine=TextToSpeech(ctx.applicationContext){ status -> main.post {
            if(generation!=current)return@post
            if(status!=TextToSpeech.SUCCESS){
                releaseEngine();finish("engineError",false)
            }else{
                val configured=runCatching {
                    val service=engine?:return@runCatching false
                    service.setAudioAttributes(attrs)==TextToSpeech.SUCCESS &&
                        service.setOnUtteranceProgressListener(listener)==TextToSpeech.SUCCESS
                }.getOrDefault(false)
                if(configured)ready=true
                else {releaseEngine();finish("engineError",false)}
            }
            session.settle(ready)
            if(ready)synthesize()
        } }
    }

    // Query the speech stack without recording or producing sound. Multiple
    // routes, missing packs and indeterminate outputs have no portable proof.
    private fun offlineVoice(tts:TextToSpeech,language:Locale,
        catalogue:Collection<android.speech.tts.Voice> = tts.voices.orEmpty())=catalogue.filter { voice ->
        !voice.isNetworkConnectionRequired && voice.locale.language==language.language &&
            TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED !in voice.features.orEmpty()
    }.maxWithOrNull(compareBy<android.speech.tts.Voice>(
        {it.locale==language},{it.locale.country==language.country},
        {it.quality},{-it.latency},{it.name}))

    private fun path(tag:String,rate:Float,playing:Boolean=false,sink:Pair<Int,Int>?=outputKey()):String? {
        if(Build.VERSION.SDK_INT<33||!ready||audio.isStreamMute(AudioManager.STREAM_MUSIC))return null
        val tts=engine?:return null
        val language=Locale.forLanguageTag(tag)
        // Synthesis already enumerated the best offline voice. During
        // playback verify the active voice directly instead of rescanning
        // the entire catalogue on each start, completion and proof read.
        // The preflight and actual path must still match exactly.
        val voice=if(playing) {
            val actual=tts.voice?:return null
            if(actual.isNetworkConnectionRequired || actual.locale.language!=language.language ||
                TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED in actual.features.orEmpty())return null
            actual
        } else offlineVoice(tts,language)?:return null
        if(!observingOutputs)return null
        val route=sink?:return null
        val provider=tts.defaultEngine?:return null
        val version=ctx.packageManager.getPackageInfo(provider,0).longVersionCode
        // No Bluetooth names, addresses, microphone samples or transcripts.
        return listOf("Android-on-device",Build.VERSION.INCREMENTAL,provider,version,voice.name,voice.locale.toLanguageTag(),tag,rate,
            route.first,route.second).joinToString("|")
    }
    // Share the bounded initialization path. An inventory check cannot
    // select a voice, acquire focus, start synthesis or create a receipt.
    private fun inspectEngine(result:Promise,inventory:Boolean,refresh:Boolean=false,read:()->String?){
        val ticket=session.ticket()
        main.post {
            retireProbe()
            if(!session.current(ticket)||!foreground()){
                result.resolve(null);return@post
            }
            if(session.probing()||inventory&&active!=null){
                result.resolve(if(inventory)"busy" else null);return@post
            }
            // Android settings can change the default engine as well
            // as its packs. Rebind only after an explicit settings trip,
            // while idle. Never cancel active playback or a pending check.
            if(inventory&&refresh){
                completedPath=null
                releaseEngine()
            }
            val resolve:()->Unit={
                result.resolve(if(session.current(ticket)&&foreground()&&(!inventory||active==null))
                    runCatching{read()}.getOrNull() else null)
            }
            if(ready){resolve();return@post}
            val probe=SpeechSession.Probe(ticket){ available ->
                if(available)resolve() else result.resolve(null)
            }
            if(!session.begin(probe)){result.resolve(null);return@post}
            main.postDelayed({
                if(session.settle(false,probe)){
                    if(!ready&&active==null)releaseEngine()
                }
            },2200)
            try{initializeSpeechEngine()}catch(_:RuntimeException){session.settle(false,probe)}
        }
    }
    @ReactMethod fun voicePath(tag:String,rate:Double,result:Promise){
        if(!rate.isFinite()||rate !in 0.6..1.6){result.resolve(null);return}
        inspectEngine(result,false){path(tag,rate.toFloat())}
    }
    @ReactMethod fun offlineVoiceStatus(tag:String,refresh:Boolean,result:Promise){
        if(!tag.matches(Regex("[a-z]{2,3}-[A-Z]{2}"))){result.resolve(null);return}
        val locale=Locale.forLanguageTag(tag)
        inspectEngine(result,true,refresh){
            val tts=engine?:return@inspectEngine null
            val voices=tts.voices?:return@inspectEngine null
            if(voices.isEmpty())return@inspectEngine null
            val selected=offlineVoice(tts,locale,voices)
            when {
                selected==null -> "missing"
                selected.locale.country.equals(locale.country,true) -> "installed"
                else -> "regional"
            }
        }
    }
    private var startPath:String?=null
    private data class Completed(val ticket:Long,val id:String,val path:String,val tag:String,val rate:Float,val output:Pair<Int,Int>)
    private var completedPath:Completed?=null
    @ReactMethod fun completedVoicePath(id:String,result:Promise){
        main.post {
            val proof=completedPath?.takeIf{it.id==id}
            if(proof!=null)completedPath=null
            val current=proof?.takeIf{session.current(it.ticket)&&foreground()&&
                runCatching{path(it.tag,it.rate,true)}.getOrNull()==it.path}
            result.resolve(current?.path)
        }
    }
    private fun foreground()=ctx.lifecycleState==com.facebook.react.common.LifecycleState.RESUMED &&
        ctx.currentActivity?.let{!it.isFinishing&&!it.isDestroyed}==true &&
        !ctx.getSystemService(KeyguardManager::class.java).isDeviceLocked &&
        ctx.getSystemService(PowerManager::class.java).isInteractive
    private fun synthesize(){
        val turn=active?:return
        val tts=engine?:return
        if(!session.current(turn.ticket)){finish("stopped",true);return}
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
                tts.voice?.let { it.name==selected.name && it.locale==selected.locale &&
                    !it.isNetworkConnectionRequired &&
                    TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED !in it.features.orEmpty() }!=true){
                finish("languageUnavailable",false);return
            }
            if(tts.setSpeechRate(turn.rate.coerceIn(.6f,1.6f))!=TextToSpeech.SUCCESS){
                finish("engineError",false);return
            }
            if(!foreground()){finish("background",true);return}
            val sink=outputKey()
            if(routeLost(turn,sink)){interruption("route");return}
            if(turn.output==null)turn.output=sink
            turn.voiceName=selected.name
            turn.voiceLocale=selected.locale
            if(!session.current(turn.ticket)){finish("stopped",true);return}
            if(tts.speak(turn.text,TextToSpeech.QUEUE_FLUSH,null,turn.nativeId)!=TextToSpeech.SUCCESS)finish("engineError",false)
        }catch(_:RuntimeException){finish("engineError",true)}
    }
    // Only the foreground React turn owns the caption clock. Native
    // offsets stay in UTF-16, and completion evidence is never estimated.
    private fun sameVoice(turn:Turn) = runCatching {
        val actual=engine?.voice?:return@runCatching false
        actual.name==turn.voiceName && actual.locale==turn.voiceLocale &&
            !actual.isNetworkConnectionRequired &&
            TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED !in actual.features.orEmpty()
    }.getOrDefault(false)
    private val listener=object:UtteranceProgressListener(){
        override fun onStart(id:String){main.post {
            val turn=active?:return@post
            if(turn.nativeId!=id||turn.started)return@post
            if(!session.current(turn.ticket)){finish("stopped",true);return@post}
            if(!foreground()){finish("background",true);return@post}
            // A changed voice cannot ground either the caption clock
            // or the completion receipt for the requested offline voice.
            if(!sameVoice(turn)){finish("languageUnavailable",true);return@post}
            val sink=outputKey()
            if(routeLost(turn,sink)){interruption("route");return@post}
            startPath=runCatching { path(turn.locale,turn.rate,true,sink) }.getOrNull()
            completedPath=null
            turn.started=true;SpeechPulse.last=android.os.SystemClock.uptimeMillis()
            main.removeCallbacks(deadline)
            main.postDelayed(deadline,(turn.text.length*135L+9000L).coerceAtLeast(15000L))
            if(ctx.hasActiveReactInstance())ctx.emitDeviceEvent("ArmanSpeechStarted",turn.id)
        }}
        override fun onRangeStart(id:String,start:Int,end:Int,frame:Int){
            main.post{
                val turn=active?:return@post
                if(turn.nativeId==id&&turn.started&&session.advances(turn.ticket,turn.text,turn.lastRange,start,end,turn.lastFrame,frame)){
                    if(!foreground()){finish("background",true);return@post}
                    if(!session.current(turn.ticket)){finish("stopped",true);return@post}
                    turn.lastRange=end
                    if(frame>0)turn.lastFrame=frame
                    SpeechPulse.last=android.os.SystemClock.uptimeMillis()
                    if(ctx.hasActiveReactInstance()){
                        ctx.emitDeviceEvent("ArmanSpeechBoundary",turn.id)
                        ctx.emitDeviceEvent("ArmanSpeechRange", Arguments.createMap().apply{
                            putString("id",turn.id);putInt("start",start);putInt("end",end)
                        })
                    }
                }
            }
        }
        override fun onDone(id:String){main.post{
            val turn=active?:return@post
            if(turn.nativeId!=id)return@post
            // No matching start means neither a completed transcript
            // nor a time sample for the qualification panel.
            finish(when {
                !session.current(turn.ticket) -> "stopped"
                !turn.started -> "engineError"
                !foreground() -> "background"
                !sameVoice(turn)||routeLost(turn,outputKey()) -> "interrupted"
                else -> "done"
            },false)
        }}
        @Deprecated("Android callback") override fun onError(id:String){main.post{if(active?.nativeId==id)finish(if(active?.started==true)"interrupted" else "engineError",false)}}
        override fun onStop(id:String,interrupted:Boolean){main.post{if(active?.nativeId==id)finish("stopped",false)}}
    }
    private fun finish(reason:String,stop:Boolean){
        val turn=active?:return
        val before=startPath
        val output=turn.output
        if(output!=null&&session.current(turn.ticket)&&turn.rate in 0.6f..1.6f&&turn.started&&reason=="done"&&before!=null&&before==runCatching{path(turn.locale,turn.rate,true)}.getOrNull())
            completedPath=Completed(turn.ticket,turn.id,before,turn.locale,turn.rate,output)
        startPath=null
        SpeechPulse.last=0L
        active=null;main.removeCallbacks(deadline)
        if(stop)runCatching{engine?.stop()}
        // If the only waiter cancels while the service is connecting,
        // retire that generation. No new request inherits a hung binder.
        if(!ready&&engine!=null&&!session.probing())releaseEngine()
        if(Build.VERSION.SDK_INT>=26)focusRequest?.let{audio.abandonAudioFocusRequest(it)}
        else {
            @Suppress("DEPRECATION")
            focusListener?.let{audio.abandonAudioFocus(it)}
        }
        focusRequest=null;focusListener=null
        turn.answer.resolve(when {
            reason=="done" && !session.current(turn.ticket) -> "stopped"
            reason=="timeout" && turn.started -> "interrupted"
            else -> reason
        })
    }
    private fun releaseEngine(){generation++;ready=false;runCatching{engine?.shutdown()};engine=null}
    @ReactMethod fun stop(result:Promise){
        session.cancel()
        main.post{
            if(completedPath?.let{!session.current(it.ticket)}==true)completedPath=null
            retireProbe()
            if(active?.let{!session.current(it.ticket)}==true)finish("stopped",true)
            result.resolve(null)
        }
    }
    @ReactMethod fun isSpeaking(result:Promise){main.post{result.resolve(active!=null)}}
    override fun onHostResume(){main.post{
        VoiceLifecycle.handoff(false)
        FloatingControl.caption(null)
    }}
    override fun onHostPause(){
        session.cancel()
        recognition.close()
        main.post{
            if(completedPath?.let{!session.current(it.ticket)}==true)completedPath=null
            retireProbe()
            if(active?.let{!session.current(it.ticket)}==true)finish("background",true)
        }
    }
    override fun onHostDestroy(){
        session.cancel()
        main.post{
            session.settle(false)
            completedPath=null
            finish("stopped",true)
            releaseEngine()
        }
    }
    override fun invalidate(){
        if (VoiceLifecycle.stop === interruption) VoiceLifecycle.stop = null
        recognition.close()
        if(observingOutputs)runCatching{audio.unregisterAudioDeviceCallback(outputs)}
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
