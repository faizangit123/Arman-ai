export function reminderTime(value: string, requireOffset = false, now = Date.now()): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(Z|[+-]\d{2}:\d{2})?$/.exec(value);
  if (!match || (requireOffset && !match[8])) throw Error('Specify a complete reminder date and time.');
  const [,year,month,day,hour,minute,second='00',,zone] = match;
  const lastDay = new Date(Date.UTC(+year,+month,0)).getUTCDate();
  if (+month<1 || +month>12 || +day<1 || +day>lastDay || +hour>23 || +minute>59 || +second>59)
    throw Error('That calendar date or time does not exist.');
  const date = new Date(value.replace(' ','T'));
  if (!Number.isFinite(+date) || (!zone && (date.getHours()!==+hour || date.getMinutes()!==+minute)))
    throw Error('That time does not exist in the selected time zone.');
  if (+date<=now) throw Error('Choose a future reminder time.');
  return date;
}
// Resolve local civil time on the device. "Tonight" only supplies a PM period.
export function clockReminder(text:string,now=new Date()){
  const match=/^remind me (?:to (.+?) (?:at (\d{1,2})(?::(\d{2}))?\s*(am|pm)?(?: (tonight|today|tomorrow))?)|(?:at (\d{1,2})(?::(\d{2}))?\s*(am|pm)?(?: (tonight|today|tomorrow))? to (.+?)))[.!?]?$/i.exec(text.trim());
  if(!match)return;
  const hour=Number(match[2] || match[6]),minute=Number(match[3] || match[7] || 0);
  const day=(match[5] || match[9] || '').toLowerCase(),period=(match[4] || match[8] || (day==='tonight'?'pm':'')).toLowerCase();
  if(minute>59 || hour>(period?12:23) || hour<(period?1:0))return;
  const due=new Date(now);
  if(day==='tomorrow')due.setDate(due.getDate()+1);
  due.setHours(period?hour%12+(period==='pm'?12:0):hour,minute,0,0);
  if(+due<=+now){
    if(day)return;
    due.setDate(due.getDate()+1);
  }
  return {due,body:(match[1] || match[10]).trim()};
}
