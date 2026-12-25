import {revisedClock} from './revisedClock.ts';

export type ReminderDraft={body:string;at?:number;key:string;replaces?:{key:string;at:number;body:string};meeting?:import('./meetingReminder').MeetingLink};
/** The note is written independently. The reminder still goes through time collection and confirmation. */
export function noteWithReminder(text:string,now=Date.now()){
  const parts=text.trim().split(/\s*(?:,?\s+(?:and(?: then)?|and also|aur)|;)\s+(?=(?:please )?(?:also )?(?:remind me|set (?:a )?reminder|mujhe yaad))/i);
  if(parts.length!==2)return;
  const note=/^(?:(?:please|can you|could you)\s+)*(?:(?:save|take|make|write|add) (?:a |this |a quick )?note(?: that| about)?|note down|jot down|remember(?: that)?|note karo)\s*[:,-]?\s+(.+)$/is.exec(parts[0])?.[1].trim();
  if(!note||note.length>4000)return;
  let suffix=parts[1].replace(/^(?:please )?(?:also )?(?:remind me|set (?:a )?reminder|mujhe yaad dilana)\b/i,'').trim();
  suffix=suffix.replace(/^(?:(?:about|of|for) (?:this|it|that)(?: note)?|to do (?:this|that))\b\s*/i,'');
  const draft:ReminderDraft={key:'note-dialogue-'+now,body:note};
  // Interpret the second action on its own. Numbers and dates inside the saved
  // note must never silently select a reminder time.
  const explicitBody=/^(?:to|for)\s+(.+)/i.test(suffix);
  const next=explicitBody?reminderTurn(suffix,{body:'',key:draft.key},now,true):suffix?reminderTurn(suffix,draft,now):undefined;
  if(next?.kind==='collect')return {note,draft:{...next.draft,key:draft.key}};
  return {note,draft};
}
type Turn={kind:'collect'|'approve'|'cancel';draft:ReminderDraft};
export function reviewedReminder(current:ReminderDraft|null,shown:ReminderDraft,kind:Turn['kind'],now=Date.now()):Turn|undefined{
  if(!current||current!==shown)return;
  if(kind==='cancel')return {kind,draft:shown};
  if(!shown.at||!Number.isSafeInteger(shown.at)||shown.at<=now)return {kind:'collect',draft:{...shown,at:undefined}};
  if(!shown.body.trim()||!shown.key)return {kind:'collect',draft:shown};
  return {kind,draft:shown};
}
export function sameReminder(a:ReminderDraft,b:ReminderDraft){
  return a.key===b.key&&a.at===b.at&&a.body===b.body&&
    a.replaces?.key===b.replaces?.key&&a.replaces?.at===b.replaces?.at&&a.replaces?.body===b.replaces?.body&&a.meeting?.id===b.meeting?.id&&
    a.meeting?.start===b.meeting?.start&&a.meeting?.source===b.meeting?.source;
}
function timeWords(phrase:string){
  return phrase.replace(/^in (?:half an hour|half hour)$/i,'in 30 minutes')
    .replace(/^in (?:an|one) hour$/i,'in 1 hour').replace(/^in a minute$/i,'in 1 minute')
    .replace(/^(?:aadhe|adhe|aadha) ghante? (?:mein|me|baad)$/i,'in 30 minutes')
    .replace(/^(\d+|ek)\s+(minute?s?|min|ghant[ae]|din)\s+(?:mein|me|baad)$/i,(_,n:string,unit:string)=>
      'in '+(n.toLowerCase()==='ek'?'1':n)+' '+(/^gh/i.test(unit)?'hours':/^din/i.test(unit)?'days':'minutes'))
    .replace(/^(?:(aaj|kal|आज|कल)\s+)?(subah|shaam|sham|raat|सुबह|शाम|रात)\s+(\d{1,2})(?::(\d{2}))?\s*(?:baje|बजे)?$/iu,
      (_,day:string|undefined,period:string,h:string,m?:string)=>
        (day?/^(?:kal|कल)$/iu.test(day)?'tomorrow ':'today ':'')+'at '+h+(m?':'+m:'')+
        (/^(?:subah|सुबह)$/iu.test(period)?' am':' pm'));
}
export function parseTime(phrase:string,now:number,reviewedDay?:number){
  phrase=timeWords(phrase.replace(/[०-९]/gu,n=>String(n.charCodeAt(0)-2406)));
  const relative=/^in (\d{1,4}) (minutes?|hours?|days?)$/i.exec(phrase);
  if(relative && +relative[1]>0)return now+(+relative[1])*(/^minute/i.test(relative[2])?60000:/^hour/i.test(relative[2])?3600000:86400000);
  const civil=/^(?:(today|tomorrow|tonight) )?(?:at )?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?(?: (today|tomorrow|tonight))?$/i.exec(phrase);
  if(!civil)return;
  const day=(civil[1]||civil[5]||'').toLowerCase(),period=(civil[4]||(day==='tonight'?'pm':'')).toLowerCase();
  const hour=+civil[2],minute=Number(civil[3]||0);
  if(minute>59 || (period?(hour<1||hour>12):hour>23))return;
  // Ask for AM/PM rather than silently choosing for an ambiguous spoken hour.
  if(!period && hour>=1 && hour<=12 && !civil[3])return;
  const date=new Date(now);
  if(day==='tomorrow')date.setDate(date.getDate()+1);
  const localHour=period?hour%12+(period==='pm'?12:0):hour;
  if(!day&&reviewedDay!==undefined)return revisedClock(reviewedDay,localHour,minute,now);
  date.setHours(localHour,minute,0,0);
  if(date.getHours()!==localHour)return;
  if(+date<=now){if(day)return;date.setDate(date.getDate()+1);}
  return +date;
}
export function reminderTurn(raw:string,previous:ReminderDraft|null,now=Date.now(),newBody=false):Turn|undefined{
  const text=raw.trim().replace(/[.!?।]+$/,'');
  const start=/^(?:(?:please|can you|could you) )?(?:remind me|(?:set|create|add) (?:a |an? |my )?reminder)(?:\s+|$)(.*)$/i.exec(text);
  if(!start&&!previous)return;
  if(start && /\b(?:before (?:it|that|(?:the|my|my next) meeting)|every|daily|weekly)\b/i.test(start[1]))return;
  let draft:ReminderDraft=start?{body:'',key:'dialogue-'+now}: {...previous!};
  if(!start && ((draft.meeting&&/^(?:no|no thanks|don’t|don't|decline|skip|nahin|nahi|नहीं|नही|no,? leave it|mat lagao|मत लगाओ)$/i.test(text))||/^(?:cancel(?: (?:the |my )?reminder)?|never mind|rehne do)$/i.test(text)))return {kind:'cancel',draft};
  if(!start && /^(?:yes|do that|confirm|save it|set it|confirm reminder|schedule it|haan|kar do)$/i.test(text) && draft.at && draft.body){
    if(draft.at>now)return {kind:'approve',draft};
    draft.at=undefined;
    return {kind:'collect',draft};
  }
  let content=(start?start[1]:text).replace(/^(?:actually[, ]+|make (?:that|it) |change (?:the )?time to )/i,'').trim();
  const changedBody=/^(?:change (?:the )?(?:text|message) to|remind me instead to) (.+)$/i.exec(content);
  const timePattern=/(?:^|\s)((?:in \d{1,4} (?:minutes?|hours?|days?))|(?:(?:today|tomorrow|tonight)(?: at)? |at )\d{1,2}(?::\d{2})?\s*(?:am|pm)?(?: (?:today|tomorrow|tonight))?)(?=\s|$)/i;
  const match=timePattern.exec(content);
  const day=draft.at??draft.replaces?.at;
  const due=parseTime(content,now,day)??(match?parseTime(match[1].trim(),now,day):undefined);
  if(changedBody)draft.body=changedBody[1];
  else if(due){
    draft.at=due;
    content=match?content.replace(match[0],' ').trim():'';
    const body=content.replace(/^(?:to|for|about|that) /i,'').trim();
    if(body)draft.body=body;
  }else if(match){
    draft.at=undefined;
    if(start)draft.body=content.replace(match[0],' ').trim().replace(/^(?:to|for|about) /i,'');
    return {kind:'collect',draft};
  }else if(!start && /^(?:open|send|call|check|show|read|what|where|when|schedule|make a note|cancel|connect|prepare|get me ready)\b/i.test(content))return;
  else if(start || newBody || !draft.body){
    draft.body=content.replace(/^(?:to|for|about|that) /i,'');
  }else return;
  return {kind:'collect',draft};
}
