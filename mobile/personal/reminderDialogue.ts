import {spokenQuantity} from './spokenQuantity.ts';
import {revisedClock} from './revisedClock.ts';

export type ReminderDraft={revision?:number;ordinal?:number;revisedTime?:string;origin?:{clause:string;subject:string;time:string};body:string;at?:number;key:string;replaces?:{key:string;at:number;body:string};meeting?:import('./meetingReminder').MeetingLink};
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
  return (a.revision??0)===(b.revision??0)&&a.key===b.key&&a.at===b.at&&a.body===b.body&&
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
  phrase=phrase.trim().replace(/[०-९]/gu,n=>String(n.charCodeAt(0)-2406));
  const duration=spokenQuantity(phrase).replace(/(?:मिनट|minat|mins?)(?=\s|$)/giu,'minutes')
    .replace(/(?:घंटे?|घंटा|ghante?)(?=\s|$)/giu,'hours');
  const relativeWords=/^(\d{1,4})\s+(minutes?|hours?|days?|दिन|din)\s+(?:mein|me|baad|ke baad|में|बाद|के बाद)$/iu.exec(duration);
  if(relativeWords)phrase='in '+relativeWords[1]+' '+(/^(दिन|din)$/iu.test(relativeWords[2])?'days':relativeWords[2]);
  else if(/^in \d+ (minutes?|hours?|days?)$/iu.test(duration))phrase=duration;
  else if(/(?:baje|बजे)$/iu.test(phrase)||/^(?:(?:aaj|kal|आज|कल)\s+)?(?:subah|shaam|sham|raat|सुबह|शाम|रात)\s/iu.test(phrase))phrase=duration;
  phrase=timeWords(phrase);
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
// A time-only correction has no authority to create or approve a reminder.
// Parse the *whole* time expression. A second clause, subject or condition
// must go back to normal interpretation rather than replacing the title.
export function correctedClock(raw:string,day:number,now=Date.now()){
  const value=raw.trim().replace(/[.!।]+$/u,'').trim();
  if(!value||value.length>110||value.includes('?'))return;
  const clock=value.replace(/^(?:actually|instead|sorry|make (?:that|it)|change (?:the )?time to|nahi+n?|नहीं)[,،\s]+/iu,'')
    .replace(/\s+(?:instead|please|kar (?:do|dena)|कर (?:दो|देना))$/iu,'');
  const at=parseTime(clock,now,day);
  return at&&at>now&&at!==day?at:undefined;
}
export function reminderTurn(raw:string,previous:ReminderDraft|null,now=Date.now(),newBody=false):Turn|undefined{
  const text=raw.trim().replace(/[.!?।]+$/,'');
  const start=/^(?:(?:please|can you|could you) )?(?:remind me|(?:set|create|add) (?:a |an? |my )?reminder)(?:\s+|$)(.*)$/i.exec(text);
  if(!start&&!previous){
    if(/(?:\b(?:what|why|when|how|if|agar|kya|kyun|kab)\b|क्या|कब|कैसे|क्यों|अगर)/iu.test(text))return;
    const draft=reminderSpan(text,now);
    if(draft?.at&&!/[;?।!]|\b(?:and|aur|then|every|weekly|daily)\b| और /iu.test(text))return {kind:'collect',draft};
    return;
  }
  if(start && /\b(?:before (?:it|that|(?:the|my|my next) meeting)|every|daily|weekly)\b/i.test(start[1]))return;
  let draft:ReminderDraft=start?{body:'',key:'dialogue-'+now}: {...previous!};
  if(!start && ((draft.meeting&&/^(?:no|no thanks|don’t|don't|decline|skip|nahin|nahi|नहीं|नही|no,? leave it|mat lagao|मत लगाओ)$/i.test(text))||/^(?:cancel(?: (?:the |my )?reminder)?|never mind|rehne do)$/i.test(text)))return {kind:'cancel',draft};
  if(!start && /^(?:yes|do that|confirm|save it|set it|confirm reminder|schedule it|haan|kar do)$/i.test(text) && draft.at && draft.body){
    if(draft.at>now)return {kind:'approve',draft};
    draft.at=undefined;
    return {kind:'collect',draft};
  }
  if(!start&&draft.at&&draft.body&&!draft.meeting){
    const at=correctedClock(raw,draft.at,now);
    if(at)return {kind:'collect',draft:{...draft,at}};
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

// Extract only contiguous source text. The planner may select a clause
// but cannot supply the reminder description, number or notification key.
const requestMark=/(?:^|\s)(?:remind\s+me|(?:set|create|add)\s+(?:a\s+)?reminder|(?:mujhe\s+)?yaad\s+(?:dila(?:na|o|na hai)?|dila\s+dena)|(?:मुझे\s+)?याद\s+दिला(?:ना|ओ|एँ| देना)?|(?:reminder|रिमाइंडर)\s+(?:laga(?:o|na)?|लगा(?:ना|ओ)?))(?![\p{L}\p{M}])/iu;
const trimScope=(s:string)=>s.trim().replace(/^[,;।?!.\s]+|[,;।?!.\s]+$/gu,'');
export function reminderSpan(source:string,now=Date.now(),index=0):ReminderDraft|undefined{
  const clause=trimScope(source);
  const op=requestMark.exec(clause);
  if(!op||clause.length>300||/\b(?:do not|don't|don’t|never|cancel|skip|discard|refuse)\b|मत\s|नहीं/iu.test(clause)||/\b(?:not|never|don't|unless|if|mat|nahi|agar)\b|मत |नहीं|अगर|यदि/iu.test(clause))return;
  const left=trimScope(clause.slice(0,op.index)).replace(/^(?:please|could you|can you|mujhe|मुझे|कृपया)(?:\s+|$)/iu,'');
  const right=trimScope(clause.slice(op.index+op[0].length)).replace(/^(?:dena|do|देना|दो)(?:\s+|$)/iu,'');
  if(requestMark.test(left)||requestMark.test(right))return;
  const parts=[left,right].filter(Boolean);
  const slots:{value:string;at?:number;rest:string;index:number}[]=[];
  for(const [partIndex,part] of parts.entries()){
    const words=Array.from(part.matchAll(/\S+/gu));
    for(let i=0;i<words.length;i++){
      for(let j=Math.min(words.length,i+7);j>i;j--){
        const start=words[i].index!,end=words[j-1].index!+words[j-1][0].length;
        const value=trimScope(part.slice(start,end));
        if(!/^(?:in\s|at\s|tomorrow\s|today\s|tonight\s)|(?:\s(?:am|pm|baje|mein|me|baad|बजे|में|बाद))$/iu.test(value))continue;
        const at=parseTime(value,now);
        const uncertain=/^(?:(?:today|tomorrow)\s+)?at\s+\d{1,2}$|^[\d०-९]{1,2}\s+(?:baje|बजे)$/iu.test(value);
        if(!at&&!uncertain)continue;
        const prefix=trimScope(part.slice(0,start)),suffix=trimScope(part.slice(end));
        if(prefix&&suffix)return;
        slots.push({value,at,rest:prefix||suffix,index:partIndex});
        i=j-1;break;
      }
    }
  }
  if(slots.length>1)return;
  const slot=slots[0];
  const remaining=parts.map((s,i)=>i===slot?.index?slot.rest:s).filter(Boolean);
  if(remaining.length!==1)return;
  const body=remaining[0].replace(/^(?:to|for|about|that|ki|कि)\s+/iu,'').trim();
  if(!body||body.length>180||!clause.includes(body))return;
  return {key:'dialogue-'+(now*10+index),body,at:slot?.at,revision:1,
    origin:{clause,subject:body,time:slot?.value??''}};
}

// Resolve a named or numbered pending item locally. A bare confirmation
// never chooses among multiple drafts.
export function reminderTarget(text:string,drafts:ReminderDraft[]){
  const fold=(s:string):string[]=>s.normalize('NFC').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu)??[];
  const tokens=fold(text);
  const ordinals=[
    ['first','1st','pehla','pehli','pehle','पहला','पहली','पहले'],
    ['second','2nd','doosra','dusra','doosri','dusri','दूसरा','दूसरी'],
    ['third','3rd','teesra','teesri','तीसरा','तीसरी'],
    ['fourth','4th','chautha','chauthi','चौथा','चौथी'],
    ['fifth','5th','paanchva','paanchvi','पाँचवाँ','पाँचवीं'],
    ['sixth','6th','chhatha','chhathi','छठा','छठी'],
    ['seventh','7th','saatva','saatvi','सातवाँ','सातवीं'],
    ['eighth','8th','aathva','aathvi','आठवाँ','आठवीं'],
  ];
  // Every supplied identifier must agree. Stable positions survive
  // focus changes and gaps. Shared subject words narrow the candidate
  // set without vetoing a second, distinguishing word.
  let matches=drafts;
  let identified=false;
  const subjects=drafts.map(d=>fold(d.body));
  for(const word of new Set(tokens)){
    const position=ordinals.findIndex(forms=>forms.includes(word));
    if(position>=0){
      matches=matches.filter(d=>(d.ordinal??drafts.indexOf(d))===position);
      identified=true;
      continue;
    }
    if(word.length<3||['the','for','karna','करना'].includes(word))continue;
    const named=drafts.filter((d,i)=>subjects[i].includes(word));
    if(!named.length)continue;
    matches=matches.filter(d=>named.includes(d));
    identified=true;
  }
  if(!identified)return;
  return matches.length===1?matches[0]:undefined;
}

export function revisedDraft(draft:ReminderDraft,at:number,revisedTime?:string){
  return {...draft,at,revisedTime,revision:(draft.revision??0)+1};
}

export function restorePeers(value:unknown,activeKey?:string):ReminderDraft[]{
  if(!Array.isArray(value)||value.length>7)return [];
  const seen=new Set([activeKey]);
  const positions=new Set<number>();
  const peers:ReminderDraft[]=[];
  for(const row of value){
    if(!row||typeof row.key!=='string'||!/^dialogue-\d+$/u.test(row.key)||seen.has(row.key)||
        !Number.isSafeInteger(row.revision)||row.revision<1||row.meeting||row.replaces||
        row.at!==undefined&&!Number.isSafeInteger(row.at)||typeof row.body!=='string'||!row.body.trim()||
        row.body.length>180||row.origin?.subject!==row.body||typeof row.origin.clause!=='string'||
        row.origin.clause.length>300||typeof row.origin.time!=='string'||
        !row.origin.clause.includes(row.body)||!row.origin.clause.includes(row.origin.time))return [];
    if(!Number.isInteger(row.ordinal)||row.ordinal<0||row.ordinal>=8||positions.has(row.ordinal)||
       row.revisedTime!==undefined&&(typeof row.revisedTime!=='string'||row.revisedTime.length>120))return [];
    positions.add(row.ordinal);
    seen.add(row.key);
    peers.push({key:row.key,body:row.body,revision:row.revision,at:row.at,ordinal:row.ordinal,revisedTime:row.revisedTime,
      origin:{clause:row.origin.clause,subject:row.body,time:row.origin.time}});
  }
  return peers;
}

// A targeting proposal never approves an effect. Reject competing times,
// negation, requests about a draft, and instructions involving two targets.
export function reminderEditTurn(text:string,drafts:ReminderDraft[],now=Date.now()){
  const draft=reminderTarget(text,drafts);
  // ASR may punctuate an exclusion as a separate clause.
  const normalized=text.replace(/[\p{P}\p{S}]+/gu,value=>/['’]/u.test(value)?value:' ');
  if(/(?:^|\s)(?:not|don['’]t|never|mat|nahi|नहीं|मत|अगर|यदि|if|unless|except|without)(?=\s|$)/iu.test(normalized))return;
  if(!draft||draft.meeting||draft.replaces||/[?？"“”]|(?:^|\s)(?:not|don't|never|mat|nahi|क्या|मत|नहीं|if|unless|अगर|यदि|why|when|what|kab|kyun|kya)(?=\s|$)/iu.test(text))return;
  if(/\b(?:and|both|or|aur|except|unless|without|before|after|all|neither|agar|nahi|don’t)\b|और|दोनों|पहले|अगर|सिवाय/iu.test(text))return;
  const cancel=/(?:^|\s)(?:cancel|discard|hatao|hata do|हटाओ|हटा दो|रद्द करो)(?:\s|$)/iu.test(trimScope(text));
  const revise=/(?:^|\s)(?:change|move|reschedule|make|shift|instead|actually|badlo|badal|kar do|बदलो|बदल|कर दो)(?:\s|$)/iu.test(trimScope(text));
  if(cancel===revise)return;
  const words=trimScope(text).split(/\s+/u);
  const times:{at:number;source:string}[]=[];
  for(let i=0;i<words.length;i++){
    for(let j=Math.min(i+7,words.length);j>i;j--){
      const time=words.slice(i,j).join(' ');
      if(!/^(?:in |at |today |tomorrow )|(?: am| pm| baje| बजे| baad| में| बाद| mein)$/iu.test(time))continue;
      const at=parseTime(time,now,draft.at);
      if(at){times.push({at,source:time});i=j-1;break;}
    }
  }
  if(cancel&&!times.length)return {draft,at:null};
  if(revise&&times.length===1)return {draft,at:times[0].at,source:times[0].source};
}
