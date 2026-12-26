import type {Notification,NotificationRequest} from 'expo-notifications';
import {parseTime,type ReminderDraft} from './reminderDialogue.ts';

// Only an ordinary, uniquely identified one-shot schedule can be edited.
// Meeting, routine and goal alarms have their own owners and validators.
const ordinary=/^(?:dialogue|studio|tool-reminder|note-reminder|list-reminder|note-dialogue)-\d+$/;

// A pending row only proves scheduling. A presented Android notification
// can attest display separately, including after process restart. An older
// notification may share its identifier with the corrected appointment.
export function presentedAlarms(notices:Notification[],pending:NotificationRequest[],now=Date.now()){
  const found=new Map<string,{key:string;due:number;posted:number;replaced:boolean}>();
  for(const notice of notices){
    const {identifier:key,content}=notice.request;
    const data=content.data;
    const due=data?.at,posted=notice.date;
    if(!ordinary.test(key)||data?.repeatKey!==key||data.goalId||typeof due!=='number'||
        !Number.isSafeInteger(due)||due<=0||due>now||!Number.isSafeInteger(posted)||
        posted<due-1000||posted>now||now-posted>86400000)continue;
    const prior=found.get(key);
    if(prior&&prior.posted>=posted)continue;
    const replaced=pending.some(item=>item.identifier===key&&item.content.data?.at!==due);
    found.set(key,{key,due,posted,replaced});
  }
  return [...found.values()].sort((a,b)=>b.posted-a.posted).slice(0,4);
}
export function editableReminder(row:NotificationRequest,now=Date.now()){
  const key=row.identifier,body=row.content.body,data=row.content.data;
  const trigger=row.trigger as {type?:string;value?:number;repeats?:boolean}|null;
  if(!ordinary.test(key)||
    data?.repeatKey!==key||data.goalId||!body?.trim()||!Number.isSafeInteger(data.at)||
    typeof data.at!=='number'||data.at<=now||trigger?.type!=='date'||trigger.repeats===true||trigger.value!==data.at)return;
  return {key,at:data.at,body};
}
// Tie a spoken correction to the exact receipt, never to a list index
// or a similar title. Recheck both identity and payload again at commit.
export function scheduledCorrection(rows:NotificationRequest[],receipt:{key:string;body:string;at:number},at:number,now=Date.now()):ReminderDraft|undefined{
  const matches=rows.filter(r=>r.identifier===receipt.key||r.content.data?.repeatKey===receipt.key);
  const previous=matches.length===1?editableReminder(matches[0],now):undefined;
  if(!previous||previous.at!==receipt.at||previous.body!==receipt.body||!Number.isSafeInteger(at)||at<=now||at===previous.at)return;
  return {...previous,at,replaces:previous};
}
export function editRequest(text:string,pending=false){
  return text.length<=360&&(pending||/(?:\breminders?\b|रिमाइंडर|रिमाइन्डर)/iu.test(text))&&
    !/["“”\n]|(?:^|\s)(?:don't|do not|never|mat|मत|नहीं)(?:\s|$)/iu.test(text);
}
// Ask for literal spans only. No schedule or private reminder content
// is sent to a decoder. An edit is always a new review, never approval.
export function editPrompt(text:string,pending=false){
  return {messages:[
    {role:'system',content:(pending?
      'There is one unapproved reminder draft. Is this a correction to that draft? A change of time or subject may refer to it implicitly. For approval, cancellation, a new topic, an unrelated time or any uncertainty choose other.':
      'Is this a direct request to change one existing reminder?')+' For a change, copy exact separate substrings from the request for its current subject, new time (including day or period), and new subject. Leave absent fields empty. For a question, refusal, other task, new reminder or multiple instructions choose other. /no_think'},
    {role:'user',content:text},
  ],format:{type:'object',additionalProperties:false,required:['operation','subject','time','replacement'],
    properties:{operation:{type:'string',enum:['other','edit']},subject:{type:'string'},time:{type:'string'},replacement:{type:'string'}}}};
}
export function editFields(text:string,raw?:string,pending=false){
  if(!raw||!editRequest(text,pending))return;
  try{
    const v=JSON.parse(raw);
    if(v.operation!=='edit'||Object.keys(v).length!==4||(!v.time&&!v.replacement))return;
    const spans=[v.subject,v.time,v.replacement];
    if(spans.some(s=>typeof s!=='string'||s.trim()!==s||!text.includes(s)))return;
    const parts=spans.filter(Boolean).map(s=>[text.indexOf(s),text.indexOf(s)+s.length]).sort((a,b)=>a[0]-b[0]);
    if(parts.some(([start],i)=>i>0&&parts[i-1][1]>start))return;
    return {subject:String(v.subject),time:String(v.time),replacement:String(v.replacement)};
  }catch{return;}
}
export function proposeEdit(fields:NonNullable<ReturnType<typeof editFields>>,rows:NotificationRequest[],now=Date.now()):ReminderDraft|undefined{
  const needle=fields.subject.normalize('NFC').toLowerCase();
  const candidates=rows.filter(r=>!needle||r.content.body?.normalize('NFC').toLowerCase().includes(needle));
  if(candidates.length!==1)return;
  const prior=editableReminder(candidates[0],now);
  if(!prior||rows.filter(r=>r.identifier===prior.key||r.content.data?.repeatKey===prior.key).length!==1)return;
  const at=fields.time?parseTime(fields.time,now,prior.at):prior.at;
  const body=fields.replacement||prior.body;
  if(!at||at<=now||body===prior.body&&at===prior.at)return;
  return {key:prior.key,body,at,replaces:prior};
}

/** A proposal replaces only a draft. It cannot approve, reschedule
 * or fetch a notification. Preserve the original CAS precondition. */
export function revisePending(draft:ReminderDraft,fields:NonNullable<ReturnType<typeof editFields>>,now=Date.now()){
  if(draft.meeting||!draft.key||!draft.body.trim()||!draft.at||draft.at<=now)return;
  const fold=(s:string)=>s.toLowerCase().normalize('NFC');
  if(fields.subject&&!fold(draft.body).includes(fold(fields.subject)))return;
  const at=fields.time?parseTime(fields.time,now,draft.at):draft.at;
  const body=fields.replacement||draft.body;
  if(!at||at<=now||!body.trim()||at===draft.at&&body===draft.body)return;
  return {...draft,at,body};
}
