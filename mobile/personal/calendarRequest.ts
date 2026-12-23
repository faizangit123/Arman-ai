import {reminderTime} from './reminderTime.ts';

export function calendarRequest(text:string,now=new Date()){
  const instruction=/^(?:please )?(?:create|add|schedule|book) (?:an? )?(?:calendar )?(?:event|appointment|meeting)\s+(.+)$/i.exec(text.trim().replace(/[.!?]+$/,''));
  if(!instruction)return;
  const parts=/^(?:(?:called|named|for) )?(.+?)\s+(?:on )?(today|tomorrow|\d{4}-\d{2}-\d{2}) at (\d{1,2})(?::(\d{2}))?\s*(am|pm)?(?: for (\d{1,3}) (minutes?|hours?))?(?: (?:in|on) (?:my |the )?(.+?) calendar)?$/i.exec(instruction[1]);
  if(!parts)return {error:'event details'} as const;
  const [,title,day,hour,minute='00',period,amount,unit,calendar]=parts;
  return eventFromFields({title,day,time:hour+':'+minute+(period??''),duration:amount?amount+' '+unit:undefined,calendar},now);
}

export type CalendarDraft={title:string;start:number;end:number;calendar?:string};
export type CalendarReview=CalendarDraft & {
  calendars:{id:string;name:string}[];selected?:number;conflictSignature?:string;conflictDescription?:string;
};
export type CalendarAction={kind:'choose';index:number}|{kind:'cancel'}|{kind:'save';override:boolean};
export function localStart(day:string,time:string,now=new Date()){
  const clock=/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i.exec(time.trim());
  if(!clock||!/^(?:today|tomorrow|\d{4}-\d{2}-\d{2})$/i.test(day))return;
  const [,hour,minute='00',period]=clock,h=Number(hour);
  if(h>(period?12:23)||h<(period?1:0)||+minute>59)return;
  const local=new Date(now);
  if(day.toLowerCase()==='tomorrow')local.setDate(local.getDate()+1);
  const pad=(n:number)=>String(n).padStart(2,'0');
  const date=day.includes('-')?day:local.getFullYear()+'-'+pad(local.getMonth()+1)+'-'+pad(local.getDate());
  const hour24=period?h%12+(/^pm$/i.test(period)?12:0):h;
  try{return reminderTime(date+' '+pad(hour24)+':'+minute,false,+now).getTime();}
  catch{return;}
}

export function eventFromFields(fields:{title?:string;day?:string;time?:string;duration?:string;calendar?:string},now=new Date()){
  const title=fields.title?.trim(),calendar=fields.calendar?.trim();
  if(!title||title.length>160)return {error:'event title'} as const;
  const duration=/^(\d{1,4}) (minutes?|hours?)$/i.exec(fields.duration??'30 minutes');
  const minutes=duration?+duration[1]*(/^hour/i.test(duration[2])?60:1):0;
  if(!minutes||minutes>1440)return {error:'duration in minutes'} as const;
  const start=localStart(fields.day??'',fields.time??'',now);
  if(!start)return {error:'future local date and time'} as const;
  return {title,calendar,start,end:start+minutes*60000} as const;
}

export function validDraft(value:unknown,now=Date.now()):value is CalendarDraft{
  if(!value||typeof value!=='object')return false;
  const {title,start,end,calendar}=value as CalendarDraft;
  return typeof title==='string'&&!!title.trim()&&title.length<=160&&
    Number.isSafeInteger(start)&&start>now&&Number.isSafeInteger(end)&&Number.isFinite(+new Date(end))&&
    end>start&&end-start<=86400000&&(end-start)%60000===0&&
    (calendar===undefined||typeof calendar==='string'&&!!calendar.trim()&&calendar.length<=240);
}

// Restore only fields. A permission grant is never an instruction to write.
export function restoreDraft(raw:string,now=new Date()):CalendarDraft|undefined{
  try{
    const record=JSON.parse(raw);
    if(record?.version!==1||!validDraft(record.draft,+now))return;
    const {title,start,end,calendar}=record.draft;
    return {title,start,end,calendar};
  }catch{
    // Legacy relative dates have no creation timestamp. Require a new date.
    if(!/\d{4}-\d{2}-\d{2} at /i.test(raw))return;
    const old=calendarRequest(raw,now);
    if(validDraft(old,+now))return old;
  }
}

export function preparationSlot(start:number):CalendarDraft{
  return {title:'Preparation time',start,end:start+1800000};
}

// Explicit authorization controls only. Unknown speech never commits a write.
export function calendarAction(text:string):CalendarAction|undefined{
  const input=text.trim().replace(/[.!?]+$/,'');
  if(/^(?:cancel(?: (?:it|the event|that event))?|never mind)$/i.test(input))return {kind:'cancel'};
  const choice=/^(?:calendar |option |number )?(\d+|one|two|three|four|five)$/i.exec(input);
  if(choice)return {kind:'choose',index:(Number(choice[1])||['','one','two','three','four','five'].indexOf(choice[1].toLowerCase()))-1};
  if(/^(?:yes[, ]+)?(?:save (?:it|the event|anyway)|add it|confirm|do that|go ahead|yes)$/i.test(input))
    return {kind:'save',override:/save anyway$/i.test(input)};
}

export function calendarGate(item:CalendarReview,action:CalendarAction,now=Date.now()){
  if(action.kind==='cancel')return 'cancel';
  if(!validDraft(item,now))return 'expired';
  if(action.kind==='choose')return item.calendars[action.index]?'preview':'choose';
  if(item.selected===undefined||!item.calendars[item.selected])return 'choose';
  if(typeof item.conflictSignature!=='string')return 'preview';
  return item.conflictSignature&&!action.override?'conflict':'submit';
}
