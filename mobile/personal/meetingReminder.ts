export type Occurrence={id:string;title:string;start:number};
export type MeetingLink=Occurrence&{source:string};
type Lookup=(source:string)=>Promise<Occurrence|null>;
const quantities:Record<string,number>={
  a:1,an:1,one:1,ek:1,एक:1,two:2,do:2,दो:2,five:5,paanch:5,panch:5,पाँच:5,पांच:5,
  ten:10,das:10,दस:10,fifteen:15,pandrah:15,pandra:15,पंद्रह:15,पन्द्रह:15,
  twenty:20,bees:20,बीस:20,thirty:30,tees:30,तीस:30,'forty five':45,'half an':.5,
  aadha:.5,aadhe:.5,आधा:.5,आधे:.5,
};
function duration(value:string,implicitMinutes:boolean){
  if(value==='a quarter of an hour'||value==='a quarter hour')return 15;
  const unit=/\s*(hours?|ghant[ae]|घंट[ेा]|minutes?|mins?|मिनट)$/.exec(value);
  const amount=unit?value.slice(0,unit.index).trim():value;
  const n=/^\d{1,4}$/.test(amount)?Number(amount):quantities[amount];
  if(typeof n!=='number'||(!unit&&(!implicitMinutes||/^(?:a|an|do|half an)$/.test(amount))))return;
  const hours=unit&&/^(?:hour|ghant|घंट)/.test(unit[1]);
  if(n===.5&&!hours)return;
  return n*(hours?60:1);
}

// A unitless correction is meaningful only while editing a specific meeting.
// Match the entire turn so an appended instruction cannot become approval.
export function leadMinutes(question:string,editing=false){
  const q=question.trim().toLowerCase().replace(/[.!?।]+$/,'').replace(/\s+/g,' ')
    .replace(/[०-९]/g,d=>String(d.charCodeAt(0)-0x966)).replace('forty-five','forty five');
  const full=/^(?:yes[, ]+(?:and )?)?(?:please |can you |could you )?remind me (.+?) (?:before(?: (?:it|that|the meeting|my meeting|my next meeting|that meeting))?|early)$/.exec(q);
  const hindi=/^(?:(?:mujhe|मुझे) )?(?:(?:meeting|मीटिंग) (?:se|से) )?(.+?) (?:pehle|pahle|पहले) (?:(?:mujhe|मुझे) )?(?:yaad dila(?:na|o| do| dena)|याद दिला(?:ना|ओ| दो| देना))$/.exec(q);
  if(full||hindi)return duration((full??hindi)![1],false);
  if(!editing)return;
  const prefix=/^(?:(?:no|actually|nahi|nahin|नहीं|असल में)[, ]+)?(?:(?:make (?:that|it) |change (?:it|that) to ))?/.exec(q)![0];
  const rest=q.slice(prefix.length);
  const value=rest.replace(/ (?:before(?: it| that| the meeting)?|early|instead|pehle|pahle|पहले|kar do|कर दो)$/,'');
  if(!prefix&&value===rest)return;
  return duration(value,true);
}

export async function prepareAlert(source:string,minutes:number,lookup:Lookup,now=Date.now()){
  if(!Number.isInteger(minutes)||minutes<1||minutes>1440)throw Error('Choose a lead time between one minute and one day.');
  const item=await lookup(source);
  if(!item||!item.id||!item.title.trim()||!Number.isSafeInteger(item.start))throw new MeetingChanged('I can’t verify that meeting. Ask for your next meeting again.');
  const at=item.start-minutes*60000;
  if(at<=now)throw Error('That reminder time has passed. Ask for a shorter lead time.');
  const meeting={...item,source};
  return {body:item.title,at,key:alertKey(meeting,at),meeting};
}
export async function validateAlert(link:MeetingLink,at:number,lookup:Lookup,now=Date.now()){
  const item=await lookup(link.source);
  if(!item||item.id!==link.id||item.start!==link.start||item.title!==link.title)
    throw new MeetingChanged('That meeting changed or is no longer visible. Check Reminders for earlier alerts and ask for your next meeting again.');
  if(!Number.isSafeInteger(at)||at<=now||at>=link.start)throw Error('Choose a future reminder time before the meeting.');
}
export function alertKey(link:MeetingLink,at:number){
  return 'meeting-'+link.id+'-'+link.start+'-'+((link.start-at)/60000);
}

export class MeetingChanged extends Error {}

// Never follow a moved series to another occurrence. The Android resolver only
// returns the current start of the original, non-recurring timed event.
export async function movedReview(previous:MeetingDraft,resolve:(id:string)=>Promise<number|null>,lookup:Lookup,now=Date.now()){
  const {meeting,at}=previous;
  const minutes=(meeting.start-at)/60000;
  if(!Number.isInteger(minutes)||minutes<1||minutes>1440||!/^\d+$/.test(meeting.id))return;
  const start=await resolve(meeting.id);
  if(!start||!Number.isSafeInteger(start)||start===meeting.start||start-minutes*60000<=now)return;
  const source='live:'+meeting.id+':'+start;
  const item=await lookup(source);
  if(!item||item.id!==meeting.id||item.title!==meeting.title||item.start!==start)return;
  return reviewedTime({...item,source},start-minutes*60000,now);
}
export type MeetingDraft={body:string;at:number;key:string;meeting:MeetingLink};
type Scheduled={identifier:string;content:{body?:string|null;data?:Record<string,unknown>|null}};
export function reviewedTime(link:MeetingLink,at:number,now=Date.now()){
  if(!Number.isSafeInteger(at)||at<=now||at>=link.start||link.start-at>86400000)
    throw Error('Choose a future alert within one day before the meeting.');
  return {body:link.title,meeting:link,at,key:alertKey(link,at)};
}
export function reviewText(spec:MeetingDraft){
  return 'Remind you to attend '+spec.meeting.title+'? The meeting starts '+new Date(spec.meeting.start).toLocaleString()+
    '. I’ll alert you at '+new Date(spec.at).toLocaleString()+'. Say “set it”, change the time or cancel.';
}
export function matchingAlert(rows:Scheduled[],spec:MeetingDraft){
  const matches=rows.filter(r=>r.identifier===spec.key||r.content.data?.repeatKey===spec.key);
  if(!matches.length)return false;
  const [row]=matches;
  if(matches.length!==1||row.identifier!==spec.key||row.content.data?.repeatKey!==spec.key||
     row.content.body!==spec.body||row.content.data?.at!==spec.at)
    throw Error('A different reminder or duplicate exists. Review it in Reminders.');
  return true;
}
export function asksForReceipt(text:string){
  return /^(?:reminder (?:lag gaya|set hua)|रिमाइंडर लग गया|did you set (?:it|(?:my |the )?(?:meeting )?reminder)|(?:when is|check|verify|show(?: me)?) (?:my |the )?meeting reminders?|is (?:my |the )?meeting reminder (?:set|scheduled))[.!?]*$/i.test(text.trim());
}
// Read Android's schedule on every request, including a fresh process. Never recreate a missing entry.
export async function meetingReceipt(rows:Scheduled[],enabled:boolean,lookup:Lookup,now=Date.now()){
  const entries:MeetingDraft[]=[];
  for(const row of rows){
    const data=row.content.data;
    const key=data?.repeatKey;
    if(typeof key!=='string'||!key.startsWith('meeting-'))continue;
    const at=data?.at;
    if(typeof at==='number'&&at<=now)continue;
    const parts=/^meeting-(\d+)-(\d+)-[\d.]+$/.exec(key);
    if(!parts||typeof at!=='number'||!row.content.body) return 'I can’t verify this alert. Check Reminders.';
    const meeting={id:parts[1],start:Number(parts[2]),title:row.content.body,source:'live:'+parts[1]+':'+parts[2]};
    const spec={key,at,body:meeting.title,meeting};
    if(key!==alertKey(meeting,at)||!Number.isSafeInteger(at)||at>=meeting.start)return 'I can’t verify this alert. Check Reminders.';
    matchingAlert(rows,spec);
    entries.push(spec);
  }
  if(!entries.length)return 'I found no upcoming meeting reminder in Android. No new reminder was created.';
  const next=entries.sort((a,b)=>a.at-b.at)[0];
  const label='Android lists '+entries.length+' upcoming meeting reminder'+(entries.length===1?'':'s')+'. Next is '+next.body+' at '+new Date(next.at).toLocaleString()+'. ';
  const warning=enabled?'':'Notifications are off. ';
  try{await validateAlert(next.meeting,next.at,lookup,now);}
  catch(error){return label+warning+(error instanceof MeetingChanged?'The meeting changed or is no longer visible. Review this alert in Reminders.':'I couldn’t recheck the calendar.');}
  return label+warning+'Meeting starts '+new Date(next.meeting.start).toLocaleString()+'.';
}
