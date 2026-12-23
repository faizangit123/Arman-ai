import {eventFromFields,type CalendarDraft} from './calendarRequest.ts';
import {completeFollowUp} from './voiceTurns.ts';
import {leadMinutes} from './meetingReminder.ts';
export type EventDetails={title?:string;day?:string;time?:string;duration?:string};
const eventStart=/^(?:(?:please|can you|could you)\s+)*(?:schedule|create|book|add|set up|arrange)\s+(?:(?:an?|my|another)\s+)?(?:calendar\s+)?(?:event|appointment|meeting)\b[\s:]*/i;
export function collectEvent(text:string,previous:EventDetails|null,now=new Date()){
  const start=eventStart.exec(text.trim());
  if(!start && !previous)return;
  let rest=text.trim().slice(start?.[0].length ?? 0).replace(/[.!?]+$/,'');
  const details:EventDetails=start?{}:{...previous};
  if(!start && /^(?:cancel|never mind|rehne do)$/i.test(rest))return {cancel:true} as const;
  if(!start && /^(?:open|call|send|read|show|remember|install|check)\b/i.test(rest))return;
  const day=/\b(today|tomorrow|\d{4}-\d\d-\d\d)\b/i.exec(rest);
  if(day){
    const date=new Date(now);if(/^tomorrow$/i.test(day[1]))date.setDate(date.getDate()+1);
    details.day=/^\d/.test(day[1])?day[1]:[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
    rest=rest.replace(day[0],' ');
  }
  const duration=/\b(?:for\s+)?(\d{1,3})\s*(minutes?|hours?)\b/i.exec(rest);
  if(duration){details.duration=duration[1]+' '+duration[2];rest=rest.replace(duration[0],' ');}
  rest=rest.replace(/\bnoon\b/i,'12pm').replace(/\bmidnight\b/i,'12am');
  const clock=/\b(?:at\s+(\d{1,2}(?::\d\d)?)(?:\s*(am|pm)\b)?|(\d{1,2}(?::\d\d)?\s*(?:am|pm))\b|(\d{1,2}:\d\d)\b)/i.exec(rest);
  if(clock){details.time=clock[1]?clock[1]+(clock[2]??''):clock[3]??clock[4];rest=rest.replace(clock[0],' ');}
  rest=rest.replace(/^(?:(?:called|named|with the title|for|on|actually|at)\s+)+/i,'').replace(/\s+(?:on|at|for)\s*$/i,'').trim();
  if(rest && !/^(?:on|for|at|actually)$/i.test(rest) && (!details.title || start || /^actually|^called|^named/i.test(text)))details.title=rest.slice(0,160);
  const missing=!details.title?'event title':!details.day?'event date':!details.time?'event start time':undefined;
  return {details,missing} as const;
}

// A time correction is a new proposal. Never carry a selected account,
// conflict signature or an earlier approval through a changed time.
export function reviseEventTime(text:string,current:CalendarDraft,now=new Date()){
  const body=text.trim().replace(/^(?:actually|instead|make it|change (?:it|the time) to)[,\s]+/i,'').replace(/[.!?]+$/,'');
  if(!/^(?:(?:on )?(?:today|tomorrow|\d{4}-\d{2}-\d{2})\s*)?(?:(?:at )?(?:noon|midnight|\d{1,2}(?::\d{2})?\s*(?:am|pm)?)\s*)?(?:(?:for )?\d{1,3}\s*(?:minutes?|hours?))?$/i.test(body)||!body)return;
  const start=new Date(current.start);
  const pad=(n:number)=>String(n).padStart(2,'0');
  const prior={title:current.title,day:[start.getFullYear(),pad(start.getMonth()+1),pad(start.getDate())].join('-'),
    time:pad(start.getHours())+':'+pad(start.getMinutes()),duration:(current.end-current.start)/60000+' minutes'};
  const next=collectEvent(body,prior,now)?.details;
  if(!next||next.day===prior.day&&next.time===prior.time&&next.duration===prior.duration)return;
  return eventFromFields({...next,calendar:current.calendar},now);
}

export function noteRequest(text:string){
  const phrase=text.trim().replace(/^(?:(?:please|could you|can you|would you)\s+)+/i,'');
  if(/^(?:what(?:’s|'s| is) in my notes|(?:show|read|list|pull up)(?: me)? (?:all )?my (?:saved )?notes)[?.!]*$/i.test(phrase))return {read:true} as const;
  const m=/^(?:make|take|save|write|jot down|add)\s+(?:me\s+)?(?:a |this |a quick )?note(?:\s+(?:that|saying|about))?[\s:,-]+(.+)$/is.exec(phrase)??/^(?:note down|jot down|note that)\s+(.+)$/is.exec(phrase);
  return m?{body:m[1].trim()} as const:undefined;
}
export function savedNumber(text:string){
  const m=/^(?:(?:remember|save) (?:that )?)?(.{1,50}?)(?:['’]s (?:phone |mobile )?number is| का नंबर है)\s+([+\d][\d ()-]{5,24})[.!]?$/i.exec(text.trim());
  return m?{name:m[1].trim(),number:m[2].trim()}:undefined;
}
export function stopPhrase(text:string,playback:string){
  const clean=(s:string)=>s.toLowerCase().replace(/[,.!?।]/g,'').trim();
  const phrase=clean(text);
  return /^(?:(?:hey )?arman )?(?:stop speaking|pause|hold on|wait a second|one second|ruko|bas karo|रुको|बस करो)$/.test(phrase) && !clean(playback).includes(phrase);
}

/** During playback only an explicitly addressed new turn may take over.
 * Quoted instructions in Arman's own speech, including shortened echoes, are ignored. */
export function playbackRequest(heard:string,playing:string,meetingReview=false){
  const normalize=(s:string)=>s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const addressed=/^(?:(?:hey\s+)?arm[ai]+n|actually|hold on|wait a second|ruko|रुको|अरमान)[\s,।:–-]+(.+)/iu.exec(heard.trim());
  const request=addressed?.[1]?.trim() ?? (completeFollowUp(heard) || /^(?:where is my next meeting|make a note that .+|meri agli meeting .+)[.?!।]*$/i.test(heard.trim())?heard.trim():undefined);
  if(!playing.trim())return;
  // Keep "actually" when it supplies the only context for the new duration.
  // This can revise an onscreen proposal, never authorize it.
  if(meetingReview&&leadMinutes(heard,true)!==undefined&&!normalize(playing).includes(normalize(heard)))
    return heard.trim();
  if(!request || normalize(request).split(' ').length<2)return;
  if(normalize(playing).includes(normalize(request)))return;
  // Approval stays a separate turn after the assistant has finished reading.
  if(/^(?:yes|confirm|approve|do (?:it|that)|send (?:it|now)|call now|save (?:it|anyway)|set it|schedule it|go ahead|haan|kar do|कर दो|हाँ|हां)(?:$|[\s,.!?।])/i.test(request))return;
  return request;
}
