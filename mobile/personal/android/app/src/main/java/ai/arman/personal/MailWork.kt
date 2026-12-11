package ai.arman.personal

import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import android.os.Handler
import android.os.Looper
import android.os.PersistableBundle
import com.facebook.react.ReactApplication
import com.facebook.react.ReactInstanceEventListener
import com.facebook.react.bridge.*
import com.facebook.react.jstasks.HeadlessJsTaskConfig
import com.facebook.react.jstasks.HeadlessJsTaskContext
import java.util.UUID

private const val BASE = 110000000
private const val RECOVERY = BASE - 1
private const val DIAGNOSTIC = BASE
private const val GOALS = BASE - 2
private const val PERSONAL_WATCH = BASE - 3
private const val ROUTINES = BASE - 4

/** Android stores only an opaque job number and time. The reviewed mail stays encrypted. */
class MailWork(private val ctx:ReactApplicationContext):ReactContextBaseJavaModule(ctx){
    override fun getName()="ArmanMailWork"
    private val scheduler get()=ctx.getSystemService(JobScheduler::class.java)
    private fun builder(id:Int)=JobInfo.Builder(id,ComponentName(ctx,MailWorkService::class.java))
        .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true)
    private fun submit(job:JobInfo){
        check(scheduler.schedule(job)==JobScheduler.RESULT_SUCCESS){"Android declined to schedule mail work."}
    }
    @ReactMethod fun arm(id:Int,due:Double,p:Promise){
        try{
            require(id in 1..(Int.MAX_VALUE-BASE) && due.isFinite())
            if(scheduler.getPendingJob(RECOVERY)==null)submit(builder(RECOVERY).setPeriodic(60*60*1000L).build())
            val stamp=due.toLong()
            if(scheduler.getPendingJob(BASE+id)?.extras?.getLong("due")!=stamp){
                submit(builder(BASE+id).setExtras(PersistableBundle().apply{putLong("due",stamp)})
                    .setMinimumLatency((stamp-System.currentTimeMillis()).coerceAtLeast(0)).build())
            }
            p.resolve(true)
        }catch(e:Exception){p.reject("MAIL_SCHEDULE","Android could not register the background mail task.",e)}
    }
    @ReactMethod fun cancel(id:Int){if(id in 1..(Int.MAX_VALUE-BASE))scheduler.cancel(BASE+id)}
    @ReactMethod fun clearRecovery(){scheduler.cancel(RECOVERY)}
    @ReactMethod fun watchEnabled(p:Promise) {
        try { p.resolve(scheduler.getPendingJob(PERSONAL_WATCH)!=null) }
        catch(e:Exception){p.reject("WATCH_STATE","Could not read the Android follow-up schedule.",e)}
    }
    @ReactMethod fun setRoutines(enabled:Boolean,p:Promise){
        try{
            if(!enabled)scheduler.cancel(ROUTINES)
            else if(scheduler.getPendingJob(ROUTINES)==null)
                submit(JobInfo.Builder(ROUTINES,ComponentName(ctx,MailWorkService::class.java))
                    .setPersisted(true).setPeriodic(15*60*1000L).build())
            p.resolve((scheduler.getPendingJob(ROUTINES)!=null)==enabled)
        }catch(e:Exception){p.reject("ROUTINE_SCHEDULE","Android could not update scheduled briefings.",e)}
    }
    @ReactMethod fun setWatch(enabled:Boolean,p:Promise) {
        try {
            if(!enabled) scheduler.cancel(PERSONAL_WATCH)
            else if(scheduler.getPendingJob(PERSONAL_WATCH)==null)
                submit(JobInfo.Builder(PERSONAL_WATCH,ComponentName(ctx,MailWorkService::class.java))
                    .setPeriodic(30*60*1000L).setPersisted(true).build())
            p.resolve(scheduler.getPendingJob(PERSONAL_WATCH)!=null)
        }catch(e:Exception){p.reject("WATCH_SCHEDULE","Android could not update periodic follow-ups.",e)}
    }
    @ReactMethod fun armGoals(p:Promise){
        try {
            if(scheduler.getPendingJob(GOALS)==null){
                submit(JobInfo.Builder(GOALS,ComponentName(ctx,MailWorkService::class.java))
                    .setMinimumLatency(15000).setPersisted(true).build())
            }
            p.resolve(true)
        }catch(e:Exception){p.reject("GOAL_SCHEDULE","Android could not register goal recovery.",e)}
    }
    @ReactMethod fun checkWorker(p:Promise){
        try{submit(builder(DIAGNOSTIC).setMinimumLatency(30000).build());p.resolve(true)}
        catch(e:Exception){p.reject("MAIL_SCHEDULE","Android could not register the background check.",e)}
    }
    @ReactMethod fun lastCheck(p:Promise){p.resolve(ctx.getSharedPreferences("mail.worker",0).getLong("checked",0).toDouble())}
    @ReactMethod fun finish(token:String,retry:Boolean){UiThreadUtil.runOnUiThread{MailWorkService.finish(token,retry)}}
}

class MailWorkService:JobService(){
    companion object {
        // JobScheduler and React lifecycle callbacks both run on the main thread.
        private val runs=mutableMapOf<String,(Boolean?)->Unit>()
        fun finish(token:String,retry:Boolean){runs.remove(token)?.invoke(retry)}
    }
    private val tokens=mutableMapOf<Int,String>()
    private val handler=Handler(Looper.getMainLooper())
    @Suppress("DEPRECATION")
    override fun onStartJob(params:JobParameters):Boolean{
        val token=UUID.randomUUID().toString()
        tokens[params.jobId]=token
        val manager=(application as ReactApplication).reactNativeHost.reactInstanceManager
        var listener:ReactInstanceEventListener?=null
        val timeout=Runnable{finish(token,true)}
        fun cleanup(){
            listener?.let{manager.removeReactInstanceEventListener(it)}
            handler.removeCallbacks(timeout)
            tokens.remove(params.jobId)
        }
        runs[token]={retry->
            cleanup()
            if(retry==false && params.jobId==DIAGNOSTIC)getSharedPreferences("mail.worker",Context.MODE_PRIVATE)
                .edit().putLong("checked",System.currentTimeMillis()).apply()
            if(retry!=null)jobFinished(params,retry)
        }
        fun start(context:ReactContext){
            if(!runs.containsKey(token))return
            try{
                val data=Arguments.createMap().apply{putString("token",token);putBoolean("diagnostic",params.jobId==DIAGNOSTIC)}
                val name=when(params.jobId){GOALS->"ArmanGoalWork";PERSONAL_WATCH->"ArmanPersonalWatch";ROUTINES->"ArmanRoutineWork";else->"ArmanApprovedMail"}
                HeadlessJsTaskContext.getInstance(context).startTask(HeadlessJsTaskConfig(name,data,100000,true))
            }catch(e:Exception){finish(token,true)}
        }
        handler.postDelayed(timeout,95000)
        val context=manager.currentReactContext
        if(context!=null)start(context) else {
            listener=object:ReactInstanceEventListener{
                override fun onReactContextInitialized(context:ReactContext){start(context)}
            }
            manager.addReactInstanceEventListener(listener!!)
            try{manager.createReactContextInBackground()}catch(e:Exception){handler.post{finish(token,true)}}
        }
        return true
    }
    override fun onStopJob(params:JobParameters):Boolean{
        // End the native lease. JS may still be completing an already submitted request.
        tokens.remove(params.jobId)?.let{runs.remove(it)?.invoke(null)}
        return true
    }
}
