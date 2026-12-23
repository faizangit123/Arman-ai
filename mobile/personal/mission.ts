import {AmbiguousWeatherCity,choosePlace,placeLabel,validPlace,type PlaceChoice} from './placeChoice.ts';
import {explicitRevision,correctedPlace,placeCandidates,pauseTripRead,nonPlaceArgument} from './understanding.ts';
import {interpretNeed,withdrawReminder} from './meaning.ts';
import {tools,type Selection,type Tool} from './conversationPlan.ts';
import {cityName,localDate} from './searchReview.ts';
import {privateTripClause} from './tripLanguage.ts';

export type Rain={city:string;day:string;zone:string;mm:number;checked:number;url:string};
export type Meeting={start:number;end:number};
type Alarm={key:string;at:number;city:string;state:'pending'|'verified'|'unknown'|'missing'};
export type Finding='agenda.empty'|'agenda.multiple'|'agenda.unavailable'|'agenda.found'|
  'forecast.found'|'forecast.ambiguous'|'forecast.unavailable'|'rail.unavailable'|'flight.unavailable'|
  'reminder.unchanged'|'reminder.withdrawn'|'reminder.noForecast'|'reminder.dry';
export type Mission={findings?:Finding[];id:string;version:number;city:string;from:string;day:string;language:Selection['language'];tools:Tool[];
  focus?:Tool[];advice?:boolean;locations?:PlaceChoice[];location?:PlaceChoice;
  state?:'checking'|'paused'|'waiting'|'ready';waitingFor?:'location'|'date'|'city'|'clock'|'meeting'|'departure';
  meeting?:Meeting;meetingAt?:number;forecast?:Rain;clock?:string;alarm?:Alarm;engine:string;messages:string[]};
export type MissionControl={kind:'refresh'}|{kind:'choose';id:number};
export function controlledMission(prior:Mission|undefined,control:MissionControl):Mission{
  if(!prior||prior.waitingFor==='city'&&!prior.city)throw Error('Missing plan');
  const matches=control.kind==='choose'?prior.locations?.filter(p=>p.id===control.id&&validPlace(p,prior.city)):undefined;
  if(control.kind==='choose'&&matches?.length!==1)throw Error('Expired selection');
  // Keep exactly the authorized tools and any prior receipt. Recheck availability.
  return {...prior,version:prior.version+1,location:matches?.[0]??prior.location,locations:undefined,
    alarm:prior.alarm&&{...prior.alarm},messages:[],findings:[],forecast:undefined,waitingFor:undefined,
    state:'checking',engine:'Reviewed plan'};
}
type Inputs={control?:MissionControl;prepared?:Mission;proposal?:{selection?:Selection;engine:string};signal:AbortSignal;now:()=>number;
  infer:(text:string,prior:Tool[],signal:AbortSignal)=>Promise<{selection?:Selection;engine:string}>;
  save:(value:Mission)=>Promise<void>;agenda:(at:number)=>Promise<Meeting[]>;
  forecast:(city:string,day:string,signal:AbortSignal,place?:PlaceChoice)=>Promise<Rain>;
  readAlarm:(key:string,at:number,body:string)=>Promise<boolean>;
  schedule:(key:string,at:number,body:string)=>Promise<void>;
  availability:(kind:'rail'|'flight',job:Mission)=>Promise<string>;
  progress:(state:'checking')=>void;answer?:(finding:Finding)=>void};
const weather=/weather|forecast|\brain(?:s|y|ing|fall)?\b|showers|downpour|baarish|barish|mausam|barsaat|बारिश|मौसम|वर्षा/i;
const after=/meeting|appointment|calendar|meetup|session|stand[- ]?up|briefing|मुलाकात|बैठक|मीटिंग/i;
const rails=/\b(?:trains?|rail(?:way)?|gaadi|sleeper|express)\b|ट्रेन|रेल/i;
const air=/\b(?:flights?|fly|plane|air|airfare|flying|airline|airways)\b|उड़ान|फ्लाइट|हवाई/i;
const gear=/umbrella|chhat[ar]i?|chata|छात/i;
const wants=/remind(?:er)?|alert|nudge|notify|yaad|याद|रिमाइंडर/i;
const refuse=/\b(?:no|not|never|without|don't|do not|mat|nahi|nahin|skip|cancel)\b|मत |नहीं/iu;
const ordinal=/^(?:use |after |choose )?(?:the )?(first|second|third|pehli|dusri|doosri|पहली|दूसरी)(?: one| meeting| appointment| वाली)?$/i;
const relative=/^(?:today|tomorrow|aaj|kal|आज|कल)$/i;
const correction=/^(?:(?:ruko|wait|stop|रुको)[,. ]+)?(?:actually|instead|change|no[, ]|nahi|i meant|rather|sirf|only|नहीं|सिर्फ)|(?:nahi|nahin|नहीं)[, ]+|(?:only|sirf|सिर्फ) (?:flight|train|rail|ट्रेन|फ्लाइट)/i;
const resume=/^(?:resume my plan|continue my plan|refresh my plan|check my plan|plan phir se dekho|योजना जारी रखो)$/i;
const clean=(s:string)=>s.trim().replace(/[.!?।]+$/,'').replace(/^(?:hey )?arman[, ]+/i,'');
const clockWords=(value:string)=>{
  const number=['','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve'];
  const spoken=['','ek','do','teen','chaar','paanch','chhe','saat','aath','nau','das','gyarah','barah'];
  const devanagari=['','एक','दो','तीन','चार','पाँच','छह','सात','आठ','नौ','दस','ग्यारह','बारह'];
  const text=value.replace(/[०-९]/g,d=>String(d.charCodeAt(0)-2406))
    .replace(/\b([ap])\.\s*m\.?$/i,'$1m');
  return text.replace(/([\p{L}\p{M}]+)(?=\s+(?:am|pm|baje|बजे)$)/iu,word=>{
    const k=word.toLowerCase(),n=Math.max(number.indexOf(k),spoken.indexOf(k),devanagari.indexOf(k));
    return n>0?String(n):word;
  });
};
export function clockSlot(text:string){
  const q=clockWords(clean(text));
  const m=/(?:^|\s)(?:at |for |ko )?(?:(subah|shaam|सुबह|शाम) )?([01]?\d|2[0-3])(?::([0-5]\d))?\s*(am|pm|baje|बजे)?$/i.exec(q);
  if(!m)return;
  let h=Number(m[2]);
  const period=m[1]||m[4];
  if(period&&/^(am|pm|subah|shaam|सुबह|शाम)$/i.test(period)){
    if(h<1||h>12)return;
    h=h%12+(/pm|shaam|शाम/i.test(period)?12:0);
  }else if(!m[3]||h>=1&&h<=12&&m[2].length<2)return;
  return String(h).padStart(2,'0')+':'+(m[3]??'00');
}
const reminderTime=(s:string)=>/^(?:(?:at|for|ko|remind me at|reminder|instead|actually)[ ,]+)?(?:(?:subah|shaam|सुबह|शाम) )?[0-9०-९]{1,2}(?::[0-9०-९]{2})?\s*(?:am|pm|baje|बजे)?$/i.test(clockWords(s))&&!!clockSlot(s);
const shortCity=(s:string)=>/^[\p{L}\p{M}.'’-]+(?: [\p{L}\p{M}.'’-]+){0,2}$/u.test(s)&&
  !/\b(stop|cancel|forget|discard|resume|pause|no|yes|my|the|i|tell|what|how|why|check|skip|actually|not|thank|thanks|go|never|ok|okay|please|don't)\b|रुको|नहीं|बंद|रद्द/i.test(s)&&!!place(s);
const locationReply=(q:string,row?:Mission)=>row?.locations&&row.waitingFor==='location'?choosePlace(row.locations,q):undefined;
const placeReply=(s:string,row?:Mission)=>(row?.waitingFor==='city'||row?.waitingFor==='departure')&&shortCity(s);
const declineAlarm=(s:string)=>/(?:no|without|skip|cancel|don't|do not|never|not)\s+(?:need to |set |an? |the |any |my |to |send )*(?:alert|remind|nudge|notif)|(?:remind|alert|yaad|याद|रिमाइंडर).{0,26}(?:mat |nahi|मत|नहीं)/i.test(s);
export function missionTurn(text:string,prior?:Mission,proposal?:Selection){
  const q=clean(text);
  if(!q||q.length>550||prior&&pauseTripRead(text)||privateTripClause(q.replace(/\bremind me\b/gi,'reminder'))||/\b(?:book|send|message|charge|purchase|transfer|buy|save|whatsapp)\b/i.test(q))return false;
  const meaning=interpretNeed(text,!!prior,proposal);
  if(meaning.prohibited)return false;
  if(meaning.dependencies.length||prior?.tools.includes('umbrella')&&meaning.readOnly)return true;
  if(prior?.advice&&weather.test(q)&&wants.test(q))return true;
  if(prior&&(resume.test(q)||placeReply(q,prior)||locationReply(q,prior)||
    prior.tools.includes('umbrella')&&declineAlarm(q)||(!prior.day&&relative.test(q))||
    (prior.tools.includes('agenda')&&ordinal.test(q))||
    (correction.test(q)&&(rails.test(q)||air.test(q)||weather.test(q)||wants.test(q)||/nahi[, ]|नहीं[, ]|instead[, ]|i meant /i.test(q)))||/^(?:from |leaving from |departing from |मैं .+ से|.+ se chalna)/i.test(q)||
    prior.tools.includes('umbrella')&&reminderTime(q)))return true;
  if(weather.test(q)&&/\btomorrow\b|\btoday\b|\bkal\b|\baaj\b|कल|आज/i.test(q)&&
    /\b(?:in|for|at|rain|weather|forecast)\b|मौसम|बारिश|mausam|baarish/i.test(q))return true;
  return [weather,after,rails,air].filter(r=>r.test(q)).length>=2&&
    (rails.test(q)||air.test(q)||gear.test(q))||weather.test(q)&&gear.test(q)&&wants.test(q);
}
export function missionCorrection(text:string,prior?:Mission){
  return !!prior&&(correction.test(clean(text))||declineAlarm(text))&&missionTurn(text,prior);
}
function place(raw:string){
  const city=cityName(raw);
  if(!city||city.length>54||city.split(' ').length>4||privateTripClause(city)||
    /^(?:tomorrow|today|morning|tonight|evening|meeting|appointment|rain|umbrella|alert|a|an|the|my meeting|my appointment|me|air|rail|kal|aaj|weather|city|flight|train|home|unknown|none|keep|there|only|my|it|place|here|nahi|mein|में|कल|वहाँ)$/i.test(city))return '';
  return city;
}
function grounded(raw:string,text:string){
  const value=place(raw);
  if(!value)return '';
  const start=text.toLowerCase().indexOf(value.toLowerCase());
  if(start<0||/[\p{L}\p{M}]/u.test(text[start-1]||'')||/[\p{L}\p{M}]/u.test(text[start+value.length]||''))return '';
  if(/(?:\bnot |don't use |except )$/i.test(text.slice(0,start))||/^\s+(?:nahi|nahin|नहीं)/i.test(text.slice(start+value.length)))return '';
  return text.slice(start,start+value.length);
}
const extract=(text:string,pattern:RegExp)=>grounded(pattern.exec(text)?.[1]??'',text);
export function reviseMission(text:string,old:Mission|undefined,selection:Selection|undefined,engine:string,departure:string,now:number):Mission{
  const q=clean(text);
  const meaning=interpretNeed(text,!!old,selection);
  const advice=meaning.practical||meaning.outcome==='forecast';
  const fix=old&&(missionCorrection(q,old)||meaning.readOnly);
  const condition=weather.test(q)&&wants.test(q)&&/\b(?:if|when|agar|toh|yadi|in case)\b|अगर|यदि|तो |हो तो/i.test(q);
  const contextualWeather=!!old&&weather.test(q)&&!after.test(q)&&!rails.test(q)&&!air.test(q);
  const scoped=!!old&&(condition||meaning.dependencies.length>0||meaning.readOnly||contextualWeather)&&!after.test(q)&&
    (!rails.test(q)&&!air.test(q)||meaning.outcome==='itinerary'||meaning.practical&&!/\b(?:compare|train|flight|tickets?)\b/i.test(q));
  const location=locationReply(q,old);
  const reply=placeReply(q,old);
  const previous=old&&(scoped||location||reply||fix||ordinal.test(q)||relative.test(q)||resume.test(q)||reminderTime(q)&&old.tools.includes('umbrella')||/^(?:from |departing from |leaving from |मैं .+ से|.+ se chalna)/i.test(q))?old:undefined;
  const replacement=fix?explicitRevision(q,old):'';
  const origin=extract(q,/(?:^|\s)(?:departing |leaving )?from ([\p{L}\p{M}]+(?: (?!to\b|after\b|and\b|tomorrow\b)[\p{L}\p{M}]+)?)/iu)||
    extract(q,/(?:^|\s)([\p{L}\p{M}]+) (?:se chalna|से निकलना)/iu);
  const target=extract(q,/(?:^|\s)(?:to|in|for|near|around|towards|visiting|reach|into) ((?:New|North|South|East|West|Greater|Navi|Old|Los|San|Santa|Port|Lake|St[.]) [\p{L}\p{M}'’-]+)(?=[.,?! ]|$)/iu)||
    extract(q,/(?:^|\s)([\p{L}\p{M}]+) (?:jaana|jana|की ट्रेन|की फ्लाइट|जाना|का मौसम|ki flight|ki train)/iu)||
    extract(q,/(?:^|\s)(?:to|in|for|around|near|towards|visiting|reach|into) ([\p{L}\p{M}]+)(?=[,.?!]| (?:by|tomorrow|today|after|and|on|once|via|if|this|before|then)\b|$)/iu);
  // No arbitrary quoted token or person name may become a network query.
  const named=grounded(selection?.city??'',q);
  const locationPhrase=named&&q.toLowerCase().split(named.toLowerCase());
  const modelCity=locationPhrase&&(/(?:^|\s)(?:to|in|for|near|around|towards|visiting|reach|at|into|via)\s+$/i.test(locationPhrase[0])||
    /^\s+(?:jaana|jana|weather|forecast|ki |ka |mein|का |में |जाना)/i.test(locationPhrase[1]))?named:'';
  const correctionTarget=old&&fix&&selection?.city?correctedPlace(q,selection.city,old.city):'';
  const direct=target&&modelCity.toLowerCase().startsWith(target.toLowerCase()+' ')?modelCity:target;
  const carryOnly=previous&&(location||resume.test(q)||ordinal.test(q)||relative.test(q)||!!origin||!!clockSlot(q)&&!weather.test(q));
  // Never issue a speculative lookup for the old city if the user has
  // supplied a new, still unresolved place.
  const pendingPlace=scoped&&/(?:\b(?:in|near|around|towards|reach|visiting|into|ab)\s+(?!the\b|that\b|a\b)|[\p{L}\p{M}]+ (?:जाना|में )|अब )/iu.test(q);
  const spans=old&&scoped?placeCandidates(q,old.city):[];
  const revisedPlace=old&&scoped?explicitRevision(q,old)||(spans.length===1?spans[0]:''):'';
  const city=reply&&previous?.waitingFor==='city'?place(q):carryOnly?previous.city:replacement||correctionTarget||revisedPlace||direct||
    (modelCity!==origin?modelCity:'')||(!pendingPlace?previous?.city:'')||'';
  const from=reply&&previous?.waitingFor==='departure'?place(q):origin||previous?.from||place(departure);
  const later=/day after tomorrow|\bparso[n]?\b|परसों/i.test(q);
  const tomorrow=/tomorrow|\bkal\b|कल/i.test(q);
  const today=/\btoday\b|\baaj\b|आज/i.test(q);
  const day=new Date(now);
  if(later||tomorrow)day.setDate(day.getDate()+(later?2:1));
  const date=later||tomorrow||today?localDate(day):previous?.day??'';
  const active=new Set<Tool>(previous?.tools??[]);
  const advisory=advice||contextualWeather&&!condition||!!previous?.advice&&resume.test(q)||meaning.readOnly&&!!previous?.tools.includes('forecast')||!!previous?.advice&&(!!location||reply||relative.test(q));
  const focused=!condition&&advisory&&(!rails.test(q)&&!air.test(q)&&!after.test(q)||scoped);
  const focus:Tool[]|undefined=focused?['forecast']:meaning.outcome==='itinerary'?meaning.dependencies:undefined;
  const mentioned:Record<Tool,boolean>={
    agenda:after.test(q),rail:rails.test(q),flight:air.test(q),forecast:weather.test(q)||meaning.dependencies.includes('forecast'),
    umbrella:weather.test(q)&&(gear.test(q)||!!previous?.advice&&/\bremind me(?: at [a-z0-9: ]+)?$|याद दिलाना|yaad dila/i.test(q))&&wants.test(q)&&!refuse.test(q)&&
      /\b(?:if|when|agar|toh|yadi|in case)\b|अगर|यदि|तो |हो तो/i.test(q),
  };
  for(const read of meaning.dependencies)if(tools[read].effect==='read')mentioned[read]=true;
  // Keep registry scope independent from generated instructions.
  for(const name of [...new Set([...(selection?.tools??[]),...Object.keys(tools) as Tool[]])])
    if(mentioned[name])active.add(name);
  if(/\b(?:no|skip|without|ignore|don't (?:check|use|read|access)|do not (?:check|use|read|access)) (?:the |my )?(?:calendar|meeting|appointment)\b|कैलेंडर मत/i.test(q))
    active.delete('agenda');
  if(/\b(?:no|skip|without|ignore|don't (?:check|use|read)|do not (?:check|use|read)) (?:the )?(?:weather|forecast)\b|मौसम मत/i.test(q)){
    active.delete('forecast');active.delete('umbrella');
  }
  if(/only|sirf|सिर्फ|just /i.test(q)){
    if(rails.test(q)&&!air.test(q))active.delete('flight');
    if(air.test(q)&&!rails.test(q))active.delete('rail');
  }
  if(/(?:not|no|skip|without) (?:the )?(?:flight|air)|flight (?:nahi|mat)|फ्लाइट नहीं/i.test(q))active.delete('flight');
  if(/(?:not|no|skip|without) (?:the )?(?:rail|train)|train (?:nahi|mat)|ट्रेन नहीं/i.test(q))active.delete('rail');
  if(meaning.prohibited)active.clear();
  if(advisory&&!wants.test(q)||meaning.readOnly||declineAlarm(q)||(wants.test(q)||gear.test(q))&&refuse.test(q)&&!replacement)active.delete('umbrella');
  const language=/[\u0900-\u097f]/.test(q)?'hi':/\b(?:kal|aaj|se|sirf|aur|nahi|baarish|ki|bhi|mausam)\b/i.test(q)?'mixed':
    previous?.language??selection?.language??'en';
  // A repeated full request after a restart is still the same reminder.
  const replay=!previous&&old?.alarm&&active.has('umbrella')&&old.day===date&&
    old.city.toLowerCase()===city.toLowerCase()&&(!clockSlot(q)||clockSlot(q)===old.clock)?old:undefined;
  const receipt=previous??replay;
  return {id:receipt?.id??now.toString(36),version:(receipt?.version??0)+1,tools:[...active],language,
    city,from,day:date,clock:active.has('umbrella')?((reminderTime(q)||wants.test(q)?clockSlot(q):undefined)??receipt?.clock):undefined,
    focus,advice:advisory,location:location??(receipt?.city===city?receipt.location:undefined),
    state:'checking',engine,messages:[],alarm:receipt?.alarm?{...receipt.alarm}:undefined,
    meeting:previous?.day===date?previous.meeting:undefined,meetingAt:previous?.day===date?previous.meetingAt:undefined};
}

// Use the same lifetime in a resident process and after a restart.
export function missionExpired(row:Mission,now=Date.now()){
  const started=parseInt(row.id,36);
  return !Number.isSafeInteger(started)||now-Math.max(started,row.alarm?.at??0)>48*3600000;
}
export function restoreMission(raw:string|null,now=Date.now()):Mission|undefined{
  try{
    const row=JSON.parse(raw??'null') as Mission;
    if(!row||!/^[a-z0-9]{5,15}$/.test(row.id)||!Number.isSafeInteger(row.version)||!Array.isArray(row.tools)||
      !row.tools.every(t=>Object.hasOwn(tools,t))||!Array.isArray(row.messages)||row.messages.some(s=>typeof s!=='string')||
      typeof row.city!=='string'||typeof row.from!=='string'||row.city&&row.city!==place(row.city)||row.from&&row.from!==place(row.from)||
      row.day&&!/^\d{4}-\d\d-\d\d$/.test(row.day)||row.clock&&!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(row.clock))return;
    if(nonPlaceArgument(row.city)){
      row.city='';row.waitingFor='city';row.state='waiting';
      delete row.forecast;delete row.location;delete row.locations;
      row.messages=[];row.findings=[];
    }
    if(row.alarm&&(!Number.isSafeInteger(row.alarm.at)||(row.alarm.key!=='rain-'+row.alarm.at&&row.alarm.key!=='rain-'+row.id+'-'+row.alarm.at)||!place(row.alarm.city)))return;
    if(row.focus&&(!Array.isArray(row.focus)||!row.focus.every(k=>Object.hasOwn(tools,k)&&tools[k].effect==='read')))return;
    if(row.location&&!validPlace(row.location,row.city))return;
    if(row.locations&&(!Array.isArray(row.locations)||row.locations.length>5||!row.locations.every(p=>validPlace(p,row.city))))return;
    if(row.state==='checking')row.state='paused';
    if(row.meeting&&(!Number.isSafeInteger(row.meeting.start)||!Number.isSafeInteger(row.meeting.end)||row.meeting.end<=row.meeting.start))return;
    if(row.meeting&&(!row.meetingAt||row.meetingAt>now||now-row.meetingAt>=300000||row.meeting.end<=now)){
      delete row.meeting;delete row.meetingAt;
      row.state='waiting';
    }
    if(row.alarm?.state==='pending')row.alarm.state='unknown';
    if(row.forecast&&!freshRain(row,row.forecast,now)){
      delete row.forecast;row.messages=[];row.state='waiting';
    }
    if(missionExpired(row,now))return;
    return row;
  }catch{return;}
}
function freshRain(job:Mission,r:Rain,now:number){
  return r.day===job.day&&r.city===job.city&&Number.isFinite(r.mm)&&r.mm>=0&&Number.isFinite(r.checked)&&r.checked<=now&&now-r.checked<900000;
}
function alarmText(city:string){return 'Take an umbrella for '+city+'.';}
async function within<T>(operation:Promise<T>,timeout:number,signal:AbortSignal){
  let timer:ReturnType<typeof setTimeout>|undefined;
  let cancel=()=>{};
  const stop=new Promise<never>((_,reject)=>{
    cancel=()=>reject(Error('Interrupted'));
    if(signal.aborted)return cancel();
    signal.addEventListener('abort',cancel);
    timer=setTimeout(()=>reject(Error('Timeout')),timeout);
  });
  try{return await Promise.race([operation,stop]);}
  finally{clearTimeout(timer);signal.removeEventListener('abort',cancel);}
}
export async function coordinate(request:string,prior:Mission|undefined,departure:string,h:Inputs){
  const check=()=>{if(h.signal.aborted)throw Error('Interrupted');};
  check();
  const started=h.now();
  // Resolve the revision before saving or starting any dependent read.
  // A validated context update is already a plan. Never reinterpret it.
  if(h.control&&(h.prepared||h.proposal||request.trim()))throw Error('Conflicting revision');
  const controlled=h.control&&controlledMission(prior,h.control);
  const prepared=h.prepared;
  if(prepared&&(!prior||prepared.id!==prior.id||prepared.version!==prior.version+1||
      !prepared.city||nonPlaceArgument(prepared.city)||prepared.tools.includes('umbrella')||prepared.day!==prior.day||
      prepared.tools.some(k=>k!=='forecast'&&!prior.tools.includes(k))))throw Error('Invalid revision');
  const infer=()=>within(Promise.resolve().then(()=>h.infer(request,prior?.tools??[],h.signal)),7300,h.signal)
    .catch(()=>({engine:'Local rules · model unavailable',selection:undefined}));
  const initial=h.proposal??(prior&&!prepared&&!controlled?await infer():undefined);
  check();
  const job=controlled??(prepared?{...prepared,messages:[] as string[],engine:initial?.engine??prepared.engine}:
    reviseMission(request,prior,initial?.selection,initial?.engine??'Planning on this phone',departure,started));
  if(!controlled&&interpretNeed(request,!!prior,h.proposal?.selection).prohibited)throw Error('Read excluded');
  // Run explicitly authorized reads even if model initialization is slow.
  // Only a grounded, validated proposal may fill a missing slot.
  const inference=initial||prepared||controlled?undefined:infer();
  const which=controlled||prepared||locationReply(clean(request),prior)?undefined:ordinal.exec(clean(request))?.[1];
  if(which||!job.tools.includes('agenda')){delete job.meeting;delete job.meetingAt;}
  const findings:Finding[]=[];job.findings=findings;
  const has=(key:Tool)=>job.tools.includes(key)&&(!job.focus||job.focus.includes(key));
  job.messages=[]; // Older checkpoints may contain localized messages.
  const day=Date.parse(job.day+'T00:00:00');
  const valid=Number.isFinite(day)&&job.day>=localDate(new Date(h.now()));
  const needsTrip=()=>has('flight')||has('rail');
  let needMeeting=false;

  await h.save(job);
  check();
  if(valid)h.progress('checking');
  const publish=(finding:Finding|undefined)=>{
    check();
    if(finding){findings.push(finding);h.answer?.(finding);}
  };
  const meetings=async():Promise<Finding|undefined>=>{
    if(!has('agenda')||!valid)return;
    if(!job.meeting||!job.meetingAt||job.meetingAt>h.now()||h.now()-job.meetingAt>=300000||job.meeting.end<=h.now()){
      delete job.meeting;delete job.meetingAt;
      try{
        const rows=(await within(h.agenda(day),tools.agenda.timeout,h.signal))
          .filter(r=>Number.isSafeInteger(r.start)&&Number.isSafeInteger(r.end)&&r.end>r.start&&r.end>h.now());
        check();
        rows.sort((a,b)=>a.start-b.start);
        const index=which?/^(first|pehli|पहली)$/i.test(which)?0:/^third$/i.test(which)?2:1:0;
        if(!rows[index]||!which&&rows.length!==1){
          needMeeting=rows.length>1;
          return rows.length?'agenda.multiple':'agenda.empty';
        }
        job.meeting={start:rows[index].start,end:rows[index].end};job.meetingAt=h.now();
      }catch{return 'agenda.unavailable';}
    }
    return 'agenda.found';
  };
  const conditions=async():Promise<Finding|undefined>=>{
    if(!has('forecast')||!job.city||!valid)return;
    try{
      const r=await within(h.forecast(job.city,job.day,h.signal,job.location),tools.forecast.timeout,h.signal);
      check();
      if(!freshRain(job,r,h.now()))throw Error();
      job.forecast=r;
      return 'forecast.found';
    }catch(e){
      check();
      if(e instanceof AmbiguousWeatherCity){
        job.locations=e.choices;
        delete job.location;
        return 'forecast.ambiguous';
      }
      return 'forecast.unavailable';
    }
  };
  const travel=async(kind:'rail'|'flight'):Promise<Finding|undefined>=>{
    if(!has(kind)||!valid||!job.city)return;
    // The existing hook has no independently verifiable fare receipt.
    try{await within(h.availability(kind,job),tools[kind].timeout,h.signal);}catch{check();}
    return kind==='rail'?'rail.unavailable':'flight.unavailable';
  };
  const local=meetings().then(r=>{if(!h.signal.aborted)publish(r);});
  // Join reads already in flight. A later validated dependency gets one
  // dispatch. A model cannot add a write or repeat any prior side effect.
  const reads=new Map<Tool,Promise<Finding|undefined>>();
  const ensureReads=()=>{
    if(job.city&&nonPlaceArgument(job.city)){
      job.city='';delete job.location;delete job.locations;delete job.forecast;
    }
    if(!valid||!job.city)return;
    for(const key of ['forecast','rail','flight'] as const){
      if(!has(key)||reads.has(key))continue;
      reads.set(key,key==='forecast'?conditions().then(r=>{
        if(!h.signal.aborted&&has('forecast'))publish(r);
        return r;
      }):travel(key));
    }
  };
  ensureReads();
  const proposed=inference?await inference:undefined;
  if(h.signal.aborted){await Promise.allSettled([local,...reads.values()]);check();}
  if(proposed)job.engine=proposed.engine;
  if(proposed?.selection){
    const revised=reviseMission(request,prior,proposed.selection,proposed.engine,departure,started);
    if(!job.city)job.city=revised.city;
    if(!job.from)job.from=revised.from;
    job.language=revised.language;
    job.tools=revised.tools;
    job.advice=revised.advice;
    job.focus=revised.focus;
  }
  ensureReads();
  await Promise.all(reads.values());
  const rail=has('rail')?await reads.get('rail'):undefined;
  const flight=has('flight')?await reads.get('flight'):undefined;
  await local;
  check();
  if(rail)findings.push(rail);
  if(flight)findings.push(flight);
  const at=job.clock?Date.parse(job.day+'T'+job.clock+':00'):NaN;
  const changed=!!job.alarm&&(job.alarm.city!==job.city||job.alarm.at!==at||!has('umbrella'));
  // Changing the destination cannot move an already scheduled alert.
  // Surface that limitation even on the verified prepared read path.
  if(job.alarm&&prepared&&job.alarm.city!==job.city)findings.push('reminder.unchanged');
  if(job.alarm&&!prepared){
    const alarm=job.alarm;
    try{
      alarm.state=await h.readAlarm(alarm.key,alarm.at,alarmText(alarm.city))?'verified':'missing';
    }catch{alarm.state='unknown';}
    check();
    if(changed)findings.push('reminder.unchanged');
  }
  const rain=job.forecast;
  const requested=has('umbrella')&&!job.alarm;
  if(prior?.tools.includes('umbrella')&&withdrawReminder(request)&&!job.alarm)
    findings.push('reminder.withdrawn');
  const needsTime=requested&&rain&&rain.mm>0&&(!Number.isFinite(at)||at<=h.now());
  if(requested){
    if(!rain)findings.push('reminder.noForecast');
    else if(rain.mm===0)findings.push('reminder.dry');
    else if(!needsTime&&freshRain(job,rain,h.now())){
      const alarm:Alarm={key:'rain-'+job.id+'-'+at,at,city:job.city,state:'pending'};
      const body=alarmText(job.city);
      job.alarm=alarm;
      await h.save(job);
      check();
      try{
        const found=await h.readAlarm(alarm.key,at,body);
        check();
        if(!found&&freshRain(job,rain,h.now())&&at>h.now())
          await within(h.schedule(alarm.key,at,body),tools.umbrella.timeout,h.signal);
      }catch{/* Reconcile the exact key even after a rejected Android request. */}
      try{alarm.state=await h.readAlarm(alarm.key,at,body)?'verified':'unknown';}
      catch{alarm.state='unknown';}
      await h.save(job);check();
    }
  }
  job.waitingFor=job.advice&&!job.city?'city':!valid?'date':!job.city?'city':job.locations?'location':needsTime?'clock':needMeeting?'meeting':needsTrip()&&!job.from?'departure':undefined;
  job.state=job.waitingFor||has('forecast')&&!job.forecast||has('agenda')&&!job.meeting||needsTrip()||
    (job.alarm&&job.alarm.state!=='verified')?'waiting':'ready';

  check();await h.save(job);check();
  return job;
}
