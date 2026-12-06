export type GreetingMode='daily'|'period'|'inactivity'|'unlock'|'important'|'off';
export const greetingModes:Record<GreetingMode,string>={daily:'First eligible visit each day',period:'Morning, afternoon and evening',inactivity:'After four hours away',unlock:'Each eligible unlock',important:'Only with upcoming reminders',off:'Off'};
export type Presence={name:string;mode:GreetingMode;spoken:boolean;timeout:number};
export const defaults:Presence={name:'Faizan',mode:'daily',spoken:false,timeout:30};
export function parsePresence(value:string|null):Presence{
  if(!value)return {...defaults};
  try{
    const s=JSON.parse(value);
    return {name:typeof s.name==='string'?s.name.trim().slice(0,45):defaults.name,mode:Object.prototype.hasOwnProperty.call(greetingModes,s.mode)?s.mode:defaults.mode,
      spoken:s.spoken===true,timeout:[15,30,60,90].includes(s.timeout)?s.timeout:30};
  }catch{return {...defaults};}
}
export function greeting(now:Date,previous:number,mode:GreetingMode,kind:'visit'|'unlock',reminders:number,lastVisit=previous){
  const hour=now.getHours(),period=hour<12?'morning':hour<18?'afternoon':'evening';
  const before=new Date(previous),priorPeriod=before.getHours()<12?'morning':before.getHours()<18?'afternoon':'evening';
  const sameDay=previous>0 && before.toDateString()===now.toDateString();
  if(mode==='off' || now.getTime()-previous<60000 || (mode==='daily' && sameDay) ||
    (mode==='period' && sameDay && period===priorPeriod) || (mode==='inactivity' && lastVisit>0 && now.getTime()-lastVisit<4*3600000) ||
    (mode==='unlock' && kind!=='unlock') || (mode==='important' && (!reminders || sameDay && priorPeriod===period)))return;
  return {period,detail:reminders?'You have '+reminders+' upcoming reminder'+(reminders===1?'':'s')+'. Would you like a brief?':'What can I take care of for you?'};
}
