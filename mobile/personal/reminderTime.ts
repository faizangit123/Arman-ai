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
