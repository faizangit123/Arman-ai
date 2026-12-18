export type Occurrence={id:string;title:string;start:number};
export type MeetingLink=Occurrence&{source:string};
type Lookup=(source:string)=>Promise<Occurrence|null>;
export function leadMinutes(question:string,editing=false){
  const q=question.trim().toLowerCase().replace(/[.!?।]+$/,'');
  const full=/^(?:yes[, ]+(?:and )?)?(?:please |can you |could you )?remind me (.+?) (?:before(?: (?:it|that|the meeting|my meeting|my next meeting|that meeting))?|early)$/.exec(q);
  const edit=editing?/^(?:(?:no|actually)[, ]+)?(?:(?:make (?:that|it) |change (?:it|that) to ))?(.+?) (?:before(?: it| that| the meeting)?|early|instead)$/.exec(q):null;
  const correction=editing?/^(?:(?:no|actually)[, ]+)?(?:make (?:that|it) |change (?:it|that) to )(.+?)$/.exec(q):null;
  const value=full?.[1]??edit?.[1]??correction?.[1];
  if(value==='a quarter of an hour'||value==='a quarter hour')return 15;
  if(!value)return;
  const match=/^(an?|one|two|five|ten|fifteen|twenty|thirty|forty five|half an|\d{1,4}) (hours?|minutes?|mins?)$/.exec(value);
  if(!match)return;
  const words:Record<string,number>={a:1,an:1,one:1,two:2,five:5,ten:10,fifteen:15,twenty:20,thirty:30,'forty five':45,'half an':.5};
  return (words[match[1]]??Number(match[1]))*(match[2].startsWith('hour')?60:1);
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
  return /^(?:did you set (?:it|(?:my |the )?(?:meeting )?reminder)|(?:when is|check|verify|show(?: me)?) (?:my |the )?meeting reminders?|is (?:my |the )?meeting reminder (?:set|scheduled))[.!?]*$/i.test(text.trim());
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
