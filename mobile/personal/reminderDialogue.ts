export type ReminderDraft={body:string;at?:number;key:string};
type Turn={kind:'collect'|'approve'|'cancel';draft:ReminderDraft;message:string};
function parseTime(phrase:string,now:number){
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
  date.setHours(localHour,minute,0,0);
  if(date.getHours()!==localHour)return;
  if(+date<=now){if(day)return;date.setDate(date.getDate()+1);}
  return +date;
}
export function reminderTurn(raw:string,previous:ReminderDraft|null,now=Date.now()):Turn|undefined{
  const text=raw.trim().replace(/[.!?।]+$/,'');
  const start=/^(?:(?:please|can you|could you) )?(?:remind me|(?:set|create|add) (?:a |an? |my )?reminder)(?:\s+|$)(.*)$/i.exec(text);
  if(!start&&!previous)return;
  if(start && /\b(?:before (?:it|that|(?:the|my|my next) meeting)|every|daily|weekly)\b/i.test(start[1]))return;
  let draft:ReminderDraft=start?{body:'',key:'dialogue-'+now}: {...previous!};
  if(!start && /^(?:cancel(?: (?:the |my )?reminder)?|never mind|rehne do)$/i.test(text))return {kind:'cancel',draft,message:'Reminder cancelled.'};
  if(!start && /^(?:yes|do that|confirm|save it|set it|confirm reminder|schedule it|haan|kar do)$/i.test(text) && draft.at && draft.body){
    if(draft.at>now)return {kind:'approve',draft,message:''};
    draft.at=undefined;
    return {kind:'collect',draft,message:'That time has passed. When should I remind you?'};
  }
  let content=(start?start[1]:text).replace(/^(?:actually[, ]+|make (?:that|it) |change (?:the )?time to )/i,'').trim();
  const changedBody=/^(?:change (?:the )?(?:text|message) to|remind me instead to) (.+)$/i.exec(content);
  const timePattern=/(?:^|\s)((?:in \d{1,4} (?:minutes?|hours?|days?))|(?:(?:today|tomorrow|tonight)(?: at)? |at )\d{1,2}(?::\d{2})?\s*(?:am|pm)?(?: (?:today|tomorrow|tonight))?)(?=\s|$)/i;
  const match=timePattern.exec(content);
  const due=parseTime(content,now)??(match?parseTime(match[1].trim(),now):undefined);
  if(changedBody)draft.body=changedBody[1];
  else if(due){
    draft.at=due;
    content=match?content.replace(match[0],' ').trim():'';
    const body=content.replace(/^(?:to|for|about|that) /i,'').trim();
    if(body)draft.body=body;
  }else if(match){
    draft.at=undefined;
    if(start)draft.body=content.replace(match[0],' ').trim().replace(/^(?:to|for|about) /i,'');
    return {kind:'collect',draft,message:'What future time should I use? Include AM or PM, for example “tomorrow at 8 PM”.'};
  }else if(!start && /^(?:open|send|call|check|show|read|what|where|when|schedule|make a note|cancel|connect|prepare|get me ready)\b/i.test(content))return;
  else if(start || !draft.body){
    draft.body=content.replace(/^(?:to|for|about|that) /i,'');
  }else return;
  const message=!draft.body?'What should I remind you to do?':!draft.at?'When should I remind you to '+draft.body+'?':
    'Remind you to '+draft.body+' on '+new Date(draft.at).toLocaleString()+'? Say “set it” or change the time.';
  return {kind:'collect',draft,message};
}
