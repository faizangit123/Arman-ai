import * as SecureStore from 'expo-secure-store';
import * as Notifications from 'expo-notifications';
import {AppState} from 'react-native';
import type {Review} from './communication';
import {readReplyStatus,sendMail} from './mailbox';

type Job={id:number;kind:'send'|'follow';due:number;state:'waiting'|'checking'|'submitted'|'reply received'|'follow up'|'check Sent'|'needs attention'|'cancelled';review:Review;thread?:string;message?:string;notification?:string;nextCheck?:number;attempts?:number};
type Store={next:number;items:Job[]};
const key='mail.jobs.v1';
let queue=Promise.resolve(),processing=false;
function transaction<T>(act:(s:Store)=>T){
  const run=queue.then(async()=>{
    const raw=await SecureStore.getItemAsync(key);
    const s:Store=raw?JSON.parse(raw):{next:1,items:[]};
    const result=act(s);
    const encoded=JSON.stringify(s);
    if(encoded!==raw && (raw || s.items.length))await SecureStore.setItemAsync(key,encoded);
    return result;
  });
  queue=run.then(()=>{},()=>{});return run;
}
export async function addMailJob(kind:Job['kind'],review:Review,due:number,thread?:string,message?:string){
  if(!review.mailAccount || !Number.isFinite(due) || due<=Date.now())throw Error('Review the connected mailbox and future time.');
  const job=await transaction(s=>{
    s.items=s.items.filter(j=>j.state==='waiting' || j.state==='checking' || j.due>Date.now()-30*86400000);
    if(s.items.length>=60)throw Error('There are too many saved mail tasks.');
    const j:Job={id:s.next++,kind,review,due,state:'waiting',thread,message};
    s.items.push(j);return j;
  });
  try{
    if(!(await Notifications.getPermissionsAsync()).granted)return job;
    await Notifications.setNotificationChannelAsync('mail-tasks',{name:'Mail tasks',importance:Notifications.AndroidImportance.DEFAULT,lockscreenVisibility:Notifications.AndroidNotificationVisibility.PRIVATE});
    const id=await Notifications.scheduleNotificationAsync({content:{title:'Arman mail task',body:'Open Arman to process your reviewed mail task.'},
      trigger:{type:Notifications.SchedulableTriggerInputTypes.DATE,date:new Date(due),channelId:'mail-tasks'}});
    const retained=await transaction(s=>{const active=s.items.find(j=>j.id===job.id && j.state==='waiting');if(active)active.notification=id;return !!active;});
    if(!retained)await Notifications.cancelScheduledNotificationAsync(id);
  }catch{/* The encrypted task is durable even when Android declines a notification. */}
  return job;
}
export async function mailJobs(){
  return transaction(s=>s.items.slice().sort((a,b)=>b.id-a.id));
}
export async function cancelMailJob(id:number){
  const prior=await transaction(s=>{const job=s.items.find(j=>j.id===id && j.state==='waiting');if(!job)return null;job.state='cancelled';return job;});
  if(prior?.notification)await Notifications.cancelScheduledNotificationAsync(prior.notification).catch(()=>{});
  return prior?'Cancelled mail task '+id+'.':'That task has already started or is unavailable.';
}
export async function retryReplyCheck(id:number){
  return transaction(s=>{
    const job=s.items.find(j=>j.id===id && j.kind==='follow' && j.state==='needs attention');
    if(!job)return 'Choose a reply check marked “needs attention”.';
    job.state='waiting';job.nextCheck=Date.now();job.attempts=0;
    return 'Reply check '+id+' is queued. Keep Arman open while it checks the mailbox.';
  });
}
export async function runDueMailJobs(onUpdate:(s:string)=>void){
  if(processing || AppState.currentState!=='active')return;
  processing=true;
  try{
    // A persisted in-flight send may already have reached the provider at process death.
    const due=await transaction(s=>{
      for(const j of s.items)if(j.state==='checking')j.state=j.kind==='send'?'check Sent':'waiting';
      return s.items.filter(j=>j.state==='waiting' && (j.nextCheck ?? j.due)<=Date.now()).map(j=>j.id);
    });
    for(const id of due){
      if(AppState.currentState!=='active')break;
      const j=await transaction(s=>{const job=s.items.find(x=>x.id===id && x.state==='waiting');if(job)job.state='checking';return job;});
      if(!j)continue;
      let state:Job['state']='needs attention',update='',nextCheck:number|undefined;
      try{
        if(j.kind==='send'){
          const receipt=await sendMail(j.review,false);
          state='submitted';update=receipt.text;
          if(j.review.watchHours && receipt.thread && receipt.message){
            try{await addMailJob('follow',j.review,Date.now()+j.review.watchHours*3600000,receipt.thread,receipt.message);}
            catch{update+=' I could not save the reply check.';}
          }
        }else{
          const replied=await readReplyStatus(j.review,j.thread!,j.message!);
          state=replied?'reply received':'follow up';
          update=replied?'The recipient replied to '+j.review.subject+'.':'No matching reply to '+j.review.subject+'. Ask to draft follow-up '+j.id+'.';
        }
      }catch(e){
        const msg=e instanceof Error?e.message:'Could not verify the mail task.';
        if(j.kind==='send' && /unconfirmed|Check Sent/i.test(msg))state='check Sent';
        update=msg;
        if(j.kind==='follow'){
          const attempt=(j.attempts ?? 0)+1;
          if(attempt<=3 && /reach|busy|incomplete|HTTP 5/i.test(msg)){
            state='waiting';nextCheck=Date.now()+[5,15,60][attempt-1]*60000;
            update+=' I’ll check again when Arman is open.';
          }else update+=' After resolving it, say “retry reply check '+id+'”.';
        }
      }
      await transaction(s=>{
        const job=s.items.find(x=>x.id===id);
        if(job){job.state=state;job.nextCheck=nextCheck;if(nextCheck)job.attempts=(job.attempts ?? 0)+1;}
      });
      if(j.notification)await Notifications.cancelScheduledNotificationAsync(j.notification).catch(()=>{});
      onUpdate(update);
    }
  }finally{processing=false;}
}
