export type MeetingOccurrence={id:string;title:string;start:number;end:number;place:string;allDay:boolean};
export type MeetingAlert={event:MeetingOccurrence;selected:boolean;status:'pending'|'scheduled'|'unavailable';detail?:string};
export type MeetingBatch={revision?:number;minutes:number;rows:MeetingAlert[];approved:boolean;overflow:number};

export function leadMinutes(text:string){
  const match=/(\d{1,3}|five|ten|fifteen|twenty|thirty|half an|one|an|ek|das|pandrah)\s*(min(?:ute)?s?|hours?|ghant[ae]|minute?)\s*(?:before|earl(?:y|ier)|ahead|pehle|पहले)/i.exec(text);
  if(!match)return;
  const words:Record<string,number>={five:5,ten:10,fifteen:15,twenty:20,thirty:30,'half an':.5,one:1,an:1,ek:1,das:10,pandrah:15};
  const value=(Number(match[1])||words[match[1].toLowerCase()])*(/hour|ghant/i.test(match[2])?60:1);
  return Number.isInteger(value)&&value>0&&value<=1440?value:undefined;
}

/** Recognize requests for multiple calendar reminders. The same review is used
 * for spoken requests and the agenda screen. A model cannot approve a write. */
export function wantsMeetingAlerts(text:string){
  return /\b(?:meetings|appointments|events|har meeting|each meeting|every meeting)\b/i.test(text)
    && /\b(?:remind me|(?:set|create|schedule|add) (?:some |my |a )?reminders?|alert me|notify me|give me a heads.up|yaad dila)/i.test(text)
    && !/\b(?:do not|don't|never|nahi|mat|cancel|delete|remove|except|unless|only|skip|exclude|every weekday|every day|week(?:ly)?|month)\b/i.test(text);
}
export function occurrenceKey(e:MeetingOccurrence){return e.id+'@'+e.start;}
export function meetingCandidates(events:MeetingOccurrence[],minutes:number,now=Date.now()):MeetingBatch{
  const eligible=events.filter(e=>!e.allDay&&e.start>now&&e.id&&Number.isFinite(e.start)).sort((a,b)=>a.start-b.start);
  const unique=[...new Map(eligible.map(e=>[occurrenceKey(e),e])).values()];
  return {minutes,approved:false,overflow:Math.max(0,unique.length-24),rows:unique.slice(0,24).map(event=>({event,selected:event.start-minutes*60000>now,status:'pending'}))};
}
// Compare the ordered review, even when the identifier stayed the same.
// Legacy rows start at revision zero. A change and reversal still invalidates it.
export function sameMeetingReview(a:MeetingBatch|undefined,b:MeetingBatch|undefined){
  if(!a||!b||a.approved||b.approved||a.minutes!==b.minutes||a.overflow!==b.overflow||
    (a.revision??0)!==(b.revision??0)||a.rows.length!==b.rows.length)return false;
  return a.rows.every((row,i)=>{
    const other=b.rows[i],event=other.event;
    return row.selected===other.selected&&row.status===other.status&&row.event.id===event.id&&
      row.event.start===event.start&&row.event.end===event.end&&row.event.title===event.title&&
      row.event.place===event.place&&row.event.allDay===event.allDay;
  });
}
export function reviewMeetingAlerts(batch:MeetingBatch){
  const selected=batch.rows.filter(r=>r.selected&&r.status==='pending').length;
  const list=batch.rows.map((r,i)=>(i+1)+'. '+r.event.title+' · '+new Date(r.event.start).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})+
    ' · '+(r.status==='scheduled'?'scheduled':r.status==='unavailable'?r.detail:r.selected?'selected':'excluded'));
  if(batch.overflow)list.push(batch.overflow+' additional events are outside this review.');
  if(selected)list.push('Pending review · '+selected);
  return [batch.minutes+' minutes before each selected meeting.',...list].join('\n');
}
export type MeetingEdit={kind:'lead';minutes:number}|{kind:'skip'|'only'|'include';index:number};
export function parseMeetingEdit(text:string):MeetingEdit|undefined{
  const minutes=leadMinutes(text);
  if(minutes&&/^(?:(?:change|make|set) (?:it|that|them|the reminders?) (?:to )?)?(?:\d|five|ten|fifteen|twenty|thirty|half|one|an|ek|das|pandrah)/i.test(text.trim()))return {kind:'lead',minutes};
  const m=/^(skip|exclude|only|include|add)(?:\s+the)?\s+(?:meeting|event|appointment)\s+(\d+)[.!?]?$/i.exec(text.trim());
  if(m)return {kind:/skip|exclude/i.test(m[1])?'skip':/only/i.test(m[1])?'only':'include',index:Number(m[2])-1};
}
export function editMeetingBatch(batch:MeetingBatch,edit:MeetingEdit,now=Date.now()){
  if(batch.approved)throw Error('This batch has already been approved.');
  if(edit.kind==='lead'){
    if(!Number.isInteger(edit.minutes)||edit.minutes<1||edit.minutes>1440)throw Error('Choose a lead time between 1 minute and 24 hours.');
    if(batch.rows.some(row=>row.status==='scheduled')&&batch.minutes!==edit.minutes)
      throw Error('Existing Android reminders use the reviewed lead time.');
    batch.minutes=edit.minutes;
    for(const row of batch.rows)if(row.event.start-batch.minutes*60000<=now)row.selected=false;
  }else{
    const row=batch.rows[edit.index];
    if(!row||row.status!=='pending')throw Error('Choose a pending meeting number from this review.');
    if(edit.kind!=='skip'&&row.event.start-batch.minutes*60000<=now)throw Error('That reminder time has passed. Choose a shorter lead time.');
    if(edit.kind==='only')for(const entry of batch.rows)entry.selected=false;
    row.selected=edit.kind!=='skip';
  }
  batch.revision=(batch.revision??0)+1;
}
