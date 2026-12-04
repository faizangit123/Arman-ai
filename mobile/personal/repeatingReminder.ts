const days=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];

export function repeatingReminder(text:string) {
  const match=/^remind me (?:every (day|sunday|monday|tuesday|wednesday|thursday|friday|saturday)|(daily)) at (\d{1,2})(?::(\d{2}))?\s*(am|pm)? to (.+)$/i.exec(text.trim());
  if(!match)return;
  const hour=Number(match[3]), minute=Number(match[4] ?? '0');
  if(minute>59 || (match[5] ? hour<1 || hour>12 : hour>23))return;
  const day=(match[1] || 'day').toLowerCase();
  return {weekday:days.indexOf(day)+1,hour:match[5]?hour%12+(match[5].toLowerCase()==='pm'?12:0):hour,
    minute,body:match[6].trim(),label:'every '+day+' at '+match[3]+':'+String(minute).padStart(2,'0')+(match[5]?' '+match[5].toUpperCase():'')};
}
