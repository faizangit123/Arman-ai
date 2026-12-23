import {PhoneAccessNeeded} from './phoneAccess';
import * as SecureStore from 'expo-secure-store';
import * as Notifications from 'expo-notifications';
import {AppRegistry,NativeModules} from 'react-native';
import type {Review} from './communication';
import {readReplyStatus,sendMail} from './mailbox';

export type Job={id:number;kind:'send'|'follow';due:number;state:'waiting'|'checking'|'submitted'|'reply received'|'follow up'|'check Sent'|'needs attention'|'cancelled';review:Review;thread?:string;message?:string;notification?:string;nextCheck?:number;attempts?:number;detail?:string};
type Store={next:number;items:Job[]};
const key='mail.jobs.v1';
const worker=NativeModules.ArmanMailWork;
let queue=Promise.resolve(),processing:Promise<void>|undefined;
function transaction<T>(act:(s:Store)=>T|Promise<T>){
  const run=queue.then(async()=>{
    const raw=await SecureStore.getItemAsync(key);
    const s:Store=raw?JSON.parse(raw):{next:1,items:[]};
    const result=await act(s);
    const encoded=JSON.stringify(s);
    if(encoded!==raw && (raw || s.items.length))await SecureStore.setItemAsync(key,encoded);
    return result;
  });
  queue=run.then(()=>{},()=>{});return run;
}
export async function addMailJob(kind:Job['kind'],review:Review,due:number,thread?:string,message?:string){
  if(!review.mailAccount || !Number.isFinite(due) || due<=Date.now())throw Error('Review the connected mailbox and future time.');
  return transaction(async s=>{
    s.items=s.items.filter(j=>j.state==='waiting' || j.state==='checking' || j.due>Date.now()-30*86400000);
    if(s.items.length>=60)throw Error('There are too many saved mail tasks.');
    const j:Job={id:s.next++,kind,review,due,state:'waiting',thread,message};
    await worker.arm(j.id,due);
    s.items.push(j);return j;
  });
}
export async function mailJobs(){
  return transaction(s=>s.items.slice().sort((a,b)=>b.id-a.id));
}
function reviewedJob(store:Store,shown:Job,active:()=>boolean){
  const current=store.items.find(item=>item.id===shown.id);
  if(!current||JSON.stringify(current)!==JSON.stringify(shown)||!active())throw Error('Mail task changed · Refresh required');
  return current;
}
export async function cancelMailJob(shown:Job,active:()=>boolean){
  const prior=await transaction(s=>{
    const job=reviewedJob(s,shown,active);
    if(job.state!=='waiting')throw Error('Only pending tasks can be cancelled');
    job.state='cancelled';
    return job;
  });
  if(prior.notification)await Notifications.cancelScheduledNotificationAsync(prior.notification).catch(()=>{});
  worker.cancel(prior.id);
  return prior;
}
export async function retryReplyCheck(shown:Job,active:()=>boolean){
  return transaction(async s=>{
    const job=reviewedJob(s,shown,active);
    if(job.kind!=='follow'||job.state!=='needs attention'||!job.thread||!job.message)
      throw Error('Missing reply check reference');
    const now=Date.now();
    await worker.arm(job.id,now);
    if(!active())throw Error('Review interrupted');
    job.state='waiting';job.nextCheck=now;job.attempts=0;delete job.detail;
    return job;
  });
}
export function restoreMailSchedule(){
  return transaction(async s=>{
    for(const j of s.items){
      if(j.state!=='waiting' && j.state!=='checking')continue;
      await worker.arm(j.id,j.nextCheck ?? j.due);
      if(j.notification){
        await Notifications.cancelScheduledNotificationAsync(j.notification).catch(()=>{});
        delete j.notification;
      }
    }
  });
}
export function runDueMailJobs(onUpdate:(id:number,state:Job['state'])=>void){
  if(!processing)processing=processDue(onUpdate).finally(()=>{processing=undefined;});
  return processing;
}
async function processDue(onUpdate:(id:number,state:Job['state'])=>void){
    // A persisted in-flight send may already have reached the provider at process death.
    const due=await transaction(s=>{
      for(const j of s.items)if(j.state==='checking'){
        j.state=j.kind==='send'?'check Sent':'waiting';
        if(j.kind==='send')j.detail='Submission interrupted · Check Sent';
      }
      return s.items.filter(j=>j.state==='waiting' && (j.nextCheck ?? j.due)<=Date.now()).map(j=>j.id);
    });
    for(const id of due){
      const j=await transaction(s=>{const job=s.items.find(x=>x.id===id && x.state==='waiting');if(job)job.state='checking';return job;});
      if(!j)continue;
      let state:Job['state']='needs attention',update='',nextCheck:number|undefined;
      try{
        if(j.kind==='send'){
          const receipt=await sendMail(j.review,false);
          state='submitted';update=receipt.text;
          if(j.review.watchHours && receipt.thread && receipt.message){
            try{await addMailJob('follow',j.review,Date.now()+j.review.watchHours*3600000,receipt.thread,receipt.message);}
            catch{update+=' · Reply check unavailable';}
          }else if(j.review.watchHours)update+=' · Missing provider reference';
        }else{
          const replied=await readReplyStatus(j.review,j.thread!,j.message!);
          state=replied?'reply received':'follow up';
          update=replied?'Matching reply':'No matching reply';
        }
      }catch(e){
        const msg=e instanceof Error?e.message:'Could not verify the mail task.';
        if(j.kind==='send' && /unconfirmed|Check Sent/i.test(msg))state='check Sent';
        update=msg;
        const attempt=(j.attempts ?? 0)+1;
        // Any transport error during a POST is explicitly "unconfirmed" in mailbox.ts.
        // Only a failed read before submission or a provider throttling response is replayable.
        const transient=j.kind==='follow'?/reach|busy|incomplete|HTTP 5/i.test(msg):
          /^(?:Could not reach the mail provider\.|The mail provider is busy\. Try again later\.)$/.test(msg);
        if(attempt<=3 && transient && state!=='check Sent'){
          state='waiting';nextCheck=Date.now()+[5,15,60][attempt-1]*60000;
          update+=' · Retry pending';
        }else if(j.kind==='follow'){
          update+=' · Reply check paused';
        }
      }
      await transaction(s=>{
        const job=s.items.find(x=>x.id===id);
        if(job){job.state=state;job.detail=update;job.nextCheck=nextCheck;if(nextCheck)job.attempts=(job.attempts ?? 0)+1;}
      });
      if(nextCheck)await worker.arm(id,nextCheck);
      if(j.notification)await Notifications.cancelScheduledNotificationAsync(j.notification).catch(()=>{});
      onUpdate(id,state);
    }
    await transaction(s=>{
      if(!s.items.some(j=>j.state==='waiting' || j.state==='checking'))worker.clearRecovery();
    });
}

export async function mailAlertsEnabled(){return (await SecureStore.getItemAsync('mail.jobAlerts'))==='yes';}
export async function setMailAlerts(enabled:boolean){
  if(enabled){
    await Notifications.setNotificationChannelAsync('mail-task-updates',{name:'Mail task updates',importance:Notifications.AndroidImportance.DEFAULT,
      lockscreenVisibility:Notifications.AndroidNotificationVisibility.PRIVATE});
    let permission=await Notifications.getPermissionsAsync();
    if(!permission.granted && permission.canAskAgain)permission=await Notifications.requestPermissionsAsync();
    if(!permission.granted)throw new PhoneAccessNeeded({access:'Notifications',action:{kind:'mailAlerts'}});
  }
  await SecureStore.setItemAsync('mail.jobAlerts',enabled?'yes':'no');
}
AppRegistry.registerHeadlessTask('ArmanApprovedMail',()=>async({token,diagnostic}:{token:string;diagnostic:boolean})=>{
  try{
    if(diagnostic)await mailJobs(); // Exercise the encrypted queue without submitting any mail.
    else {
      let changed=false;
      await runDueMailJobs(()=>{changed=true;});
      if(changed && await mailAlertsEnabled()){
        // Mailbox addresses, subjects and the outcome stay inside Arman's encrypted history.
        await Notifications.scheduleNotificationAsync({content:{title:'Mail task update',body:'Open Connections to see the result.'},
          trigger:{channelId:'mail-task-updates'}}).catch(()=>{});
      }
    }
    worker.finish(token,false);
  }catch{worker.finish(token,true);}
});
