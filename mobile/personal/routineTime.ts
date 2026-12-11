export type Cadence='daily'|'weekdays';
const hours:Record<string,number>={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,
  ek:1,do:2,teen:3,chaar:4,paanch:5,chhe:6,saat:7,aath:8,nau:9,das:10,gyarah:11,barah:12};
export function recurringRequest(text:string){
  const match=/^(?:please\s+)?(every day|every morning|every evening|daily|each day|every weekday|on weekdays|weekdays|roz|har din)\s+(?:at\s+)?(?:(subah|shaam)\s+)?(\d{1,2}|[a-z]+)(?:(?::(\d{2}))|\s+(fifteen|thirty|forty[- ]five))?(?:\s*(a\.?m\.?|p\.?m\.?|in the morning|in the evening))?(?:\s+baje)?(?:\s*[,;]\s*|\s+)(.+)$/i.exec(text.trim());
  if(!match)return;
  const word=match[3].toLowerCase(),hour=/^\d+$/.test(word)?Number(word):hours[word];
  const minute=match[4]?Number(match[4]):match[5]?(/fifteen/i.test(match[5])?15:/thirty/i.test(match[5])?30:45):0;
  const period=(match[6]||match[2]||(/morning|evening/i.exec(match[1])?.[0])||'').toLowerCase();
  const suffix=period?/^p|shaam|evening/.test(period)?'pm':'am':undefined;
  if(!Number.isInteger(hour)||minute>59||hour>23||(suffix&&(hour<1||hour>12)))return;
  const clockHour=suffix?hour%12+(suffix==='pm'?12:0):hour;
  return {cadence:/weekday/i.test(match[1])?'weekdays' as const:'daily' as const,minute:clockHour*60+minute,request:match[7].trim()};
}
export function nextRoutine(cadence:Cadence,minute:number,after:number){
  const next=new Date(after);
  next.setHours(Math.floor(minute/60),minute%60,0,0);
  if(+next<=after)next.setDate(next.getDate()+1);
  while(cadence==='weekdays'&&[0,6].includes(next.getDay()))next.setDate(next.getDate()+1);
  return +next;
}
export function scheduleTime(text:string){
  const value=text.trim().replace(/[.!?]+$/,'');
  // Reuse the speech clock parser, and require it to consume the entire edit.
  const parsed=recurringRequest(value+' check');
  if(parsed?.request==='check')return {cadence:parsed.cadence,minute:parsed.minute};
}
export function localDay(stamp:number){
  const date=new Date(stamp);
  return [date.getFullYear(),date.getMonth()+1,date.getDate()].join('-');
}
