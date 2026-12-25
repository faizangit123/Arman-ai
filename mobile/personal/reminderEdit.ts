import type {NotificationRequest} from 'expo-notifications';
import {parseTime,type ReminderDraft} from './reminderDialogue.ts';

// Only an ordinary, uniquely identified one-shot schedule can be edited.
// Meeting, routine and goal alarms have their own owners and validators.
export function editableReminder(row:NotificationRequest,now=Date.now()){
  const key=row.identifier,body=row.content.body,data=row.content.data;
  const trigger=row.trigger as {type?:string;value?:number;repeats?:boolean}|null;
  if(!/^(?:dialogue|studio|tool-reminder|note-reminder|list-reminder|note-dialogue)-\d+$/.test(key)||
    data?.repeatKey!==key||data.goalId||!body?.trim()||!Number.isSafeInteger(data.at)||
    typeof data.at!=='number'||data.at<=now||trigger?.type!=='date'||trigger.repeats===true||trigger.value!==data.at)return;
  return {key,at:data.at,body};
}
export function editRequest(text:string){
  return text.length<=360&&/(?:\breminders?\b|रिमाइंडर|रिमाइन्डर)/iu.test(text)&&
    !/["“”\n]|(?:^|\s)(?:don't|do not|never|mat|मत|नहीं)(?:\s|$)/iu.test(text);
}
// Ask for literal spans only. No schedule or private reminder content
// is sent to a decoder. An edit is always a new review, never approval.
export function editPrompt(text:string){
  return {messages:[
    {role:'system',content:'Is this a direct request to change one existing reminder? For a change, copy exact separate substrings from the request for its current subject, new time (including day or period), and new subject. Leave absent fields empty. For a question, refusal, other task, new reminder or multiple instructions choose other. /no_think'},
    {role:'user',content:text},
  ],format:{type:'object',additionalProperties:false,required:['operation','subject','time','replacement'],
    properties:{operation:{type:'string',enum:['other','edit']},subject:{type:'string'},time:{type:'string'},replacement:{type:'string'}}}};
}
export function editFields(text:string,raw?:string){
  if(!raw||!editRequest(text))return;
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
