import {reminderTime} from './reminderTime.ts';

export function calendarRequest(text:string,now=new Date()){
  const instruction=/^(?:please )?(?:create|add|schedule|book) (?:an? )?(?:calendar )?(?:event|appointment|meeting)\s+(.+)$/i.exec(text.trim().replace(/[.!?]+$/,''));
  if(!instruction)return;
  const parts=/^(?:(?:called|named|for) )?(.+?)\s+(?:on )?(today|tomorrow|\d{4}-\d{2}-\d{2}) at (\d{1,2})(?::(\d{2}))?\s*(am|pm)?(?: for (\d{1,3}) (minutes?|hours?))?(?: (?:in|on) (?:my |the )?(.+?) calendar)?$/i.exec(instruction[1]);
  if(!parts)return {error:'Include a title and time, for example “Schedule a meeting called Design review tomorrow at 3 PM for 30 minutes”.'} as const;
  const [,title,day,hour,minute='00',period,amount,unit,calendar]=parts;
  const h=Number(hour),duration=amount?Number(amount)*(/^hours?/i.test(unit)?60:1):30;
  if(!title.trim() || title.length>160 || h>(period?12:23) || h<(period?1:0) || Number(minute)>59 || duration<1 || duration>1440)
    return {error:'Use a valid local time and a duration between one minute and one day.'} as const;
  const local=new Date(now);
  if(day.toLowerCase()==='tomorrow')local.setDate(local.getDate()+1);
  const pad=(n:number)=>String(n).padStart(2,'0');
  const date=day.includes('-')?day:local.getFullYear()+'-'+pad(local.getMonth()+1)+'-'+pad(local.getDate());
  const hour24=period?h%12+(/^pm$/i.test(period)?12:0):h;
  try{
    const start=reminderTime(date+' '+pad(hour24)+':'+minute,false,+now).getTime();
    return {title:title.trim(),start,end:start+duration*60000,calendar:calendar?.trim()} as const;
  }catch{return {error:'Choose a future date and time that exists in your local time zone.'} as const;}
}
