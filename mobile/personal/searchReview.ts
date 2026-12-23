import {privateTripClause,travelPhrase} from './tripLanguage.ts';

type TripFields={from:string;to:string;day:string;time:string;travellers:number;travelClass?:string;budget?:string};
export type Flight=TripFields&{kind:'flight'};
export type Trip=Flight|(TripFields&{kind:'rail'});
export type SearchDraft=Trip|{kind:'web';query:string};
export const emptyTrip=():Flight=>({kind:'flight',from:'',to:'',day:'',time:'',travellers:1});
export function cityName(value:unknown){
  if(typeof value!=='string')return '';
  const name=value.trim().replace(/ +/g,' ');
  return /^[\p{L}\p{M}][\p{L}\p{M} .'’-]{1,79}$/u.test(name)?name:'';
}
export function withDeparture(v:SearchDraft,city:string):SearchDraft{
  return v.kind!=='web'&&!v.from.trim()&&cityName(city)?{...v,from:cityName(city)}:v;
}
const weekdays=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];
const hourWords=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve'];
const dayPattern=/^(today|tomorrow|day after tomorrow|(?:next |this )?(?:sunday|monday|tuesday|wednesday|thursday|friday|saturday)|\d{4}-\d\d-\d\d)$/i;
export function localDate(d:Date){
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
export function dayOfTravel(raw:string,now=new Date()){
  const s=raw.toLowerCase().trim();
  if(!dayPattern.test(s))return '';
  if(/^\d/.test(s)){
    const d=new Date(s+'T12:00:00');
    return localDate(d)===s?s:'';
  }
  const date=new Date(now);
  const dow=weekdays.indexOf(s.replace(/^(?:next|this) /,''));
  const offset=s==='today'?0:s==='tomorrow'?1:s==='day after tomorrow'?2:((dow-now.getDay()+7)%7||(s.startsWith('this ')?0:7));
  date.setDate(now.getDate()+offset);
  return localDate(date);
}
const classes={
  flight:['Economy','Premium economy','Business','First class'],
  rail:['Sleeper','Second sitting','Chair car','Executive chair car','1A','2A','3A','3E','SL','CC','2S','EC'],
};
export function travelClass(kind:Trip['kind'],input:string){
  const name=input.trim().replace(/^(?:in |class |travel class )/i,'').replace(/ class$/i,'').toLowerCase();
  const alias:Record<string,string>={'first':'first class','first ac':'1a','second ac':'2a','third ac':'3a',
    'ac first':'1a','ac two tier':'2a','ac three tier':'3a','ac chair car':'cc','ac 2 tier':'2a','ac 3 tier':'3a'};
  return classes[kind].find(item=>item.toLowerCase()===(alias[name]??name));
}
export function tripLimit(input:string){
  const s=input.trim().replace(/^(?:₹|rs\.?|inr)\s*/i,'').replace(/\s*(?:rupees?|rupaye|रुपये)$/iu,'');
  if(!/^(?:[1-9]\d{0,7}|[1-9]\d{0,2}(?:,\d{3})+|[1-9]\d?(?:,\d{2})+,\d{3})$/.test(s))return '';
  const limit=s.replace(/,/g,'');
  return limit.length<=8?limit:'';
}
function preferences(v:Trip) {
  return [v.travelClass,v.budget&&'total budget INR '+v.budget].filter(Boolean);
}
const limitPattern=/(?:^|\s+)(?:(?:total )?budget(?: of| is)?|under|up to|within|maximum|max)\s+(.+)$/i;
function routeSuffix(value:string,kind:Trip['kind']){
  let rest=value;
  const details:Pick<Trip,'budget'|'travelClass'>={};
  for(let count=0;count<2;count++){
    const money=limitPattern.exec(rest);
    if(!details.budget&&money&&tripLimit(money[1])){
      details.budget=tripLimit(money[1]);
      rest=rest.slice(0,money.index).trim();
      continue;
    }
    const parts=rest.split(/\s+/);
    for(let i=Math.max(1,parts.length-5);i<parts.length&&!details.travelClass;i++){
      const name=travelClass(kind,parts.slice(i).join(' '));
      if(name){details.travelClass=name;rest=parts.slice(0,i).join(' ');break;}
    }
  }
  return {rest,details};
}

export function validDraft(value:unknown):value is SearchDraft{
  if(!value||typeof value!=='object')return false;
  const v=value as SearchDraft;
  if(v.kind==='web')return typeof v.query==='string'&&v.query.length<=320;
  return (v.kind==='flight'||v.kind==='rail')&&[v.from,v.to,v.day,v.time].every(x=>typeof x==='string'&&x.length<=80)
    &&[v.travelClass,v.budget].every(x=>x===undefined||typeof x==='string'&&x.length<=32)
    &&Number.isInteger(v.travellers)&&v.travellers>=1&&v.travellers<=9;
}
export function missingSearchField(v:SearchDraft,now=new Date()){
  if(v.kind==='web')return v.query.trim()?'':'public search topic';
  if([v.from,v.to,v.time].some(privateTripClause))return 'public travel details';
  if(v.budget==='invalid')return 'total budget';
  if(v.travelClass==='invalid')return 'travel class';
  if(!v.from.trim())return 'departure city';
  if(!v.to.trim())return 'destination city';
  if(!cityName(v.from)||!cityName(v.to))return 'departure or destination city';
  if(v.budget&&!tripLimit(v.budget))return 'total budget';
  if(v.travelClass&&!travelClass(v.kind,v.travelClass))return 'travel class';
  if(v.from.trim().toLowerCase()===v.to.trim().toLowerCase())return 'different destination city';
  if(!v.day||dayOfTravel(v.day,now)!==v.day)return 'travel date';
  if(v.day<localDate(now))return 'future travel date';
  if(/^(?:(?:after|before|at) )?(?:[1-9]|1[0-2])(?::\d\d)?$/i.test(v.time.trim()))return 'departure time';
  return '';
}
export function reviewIssue(v:SearchDraft,now=new Date()){
  switch(missingSearchField(v,now)){
    case 'public search topic':return 'What would you like to search for?';
    case 'public travel details':return 'Keep only public travel details. Remove personal identifiers, payment details and other actions.';
    case 'total budget':return 'Give a total budget in whole rupees, like 5000.';
    case 'travel class':return v.kind==='rail'?'Which rail class, such as Sleeper or 3A?':'Which cabin, such as Economy or Business?';
    case 'departure city':return 'Which city are you leaving from?';
    case 'destination city':return v.kind==='rail'?'Which city or station are you travelling to?':'Where are you flying to?';
    case 'departure or destination city':return 'Check the departure and destination names. Keep fare and class in separate fields.';
    case 'different destination city':return 'Choose two different cities.';
    case 'travel date':return 'Which day would you like to travel?';
    case 'future travel date':return 'That date has passed. Choose a new travel date.';
    case 'departure time':return v.kind==='web'?'':'Did you mean '+v.time+' in the morning or evening?';
    default:return '';
  }
}
export function changedDetails(previous:SearchDraft,current:SearchDraft){
  if(previous.kind==='web'&&current.kind==='web')return previous.query===current.query?[]:['Search query'];
  if(previous.kind==='web'||current.kind==='web')return [];
  const labels={kind:'Mode',from:'Departure',to:'Destination',day:'Date',time:'Time',travellers:'Travellers',travelClass:'Class',budget:'Total budget'};
  return (Object.keys(labels) as (keyof typeof labels)[]).filter(k=>previous[k]!==current[k]).map(k=>labels[k]);
}
export function searchQuery(v:SearchDraft){
  if(v.kind==='web')return v.query.trim();
  return [v.kind==='rail'?'Trains':'Flights',v.from.trim()&&'from '+v.from.trim(),v.to.trim()&&'to '+v.to.trim(),v.day,v.time,
    v.travellers+(v.travellers===1?' traveller':' travellers'),...preferences(v)].filter(Boolean).join(' ');
}
export function searchUrl(v:SearchDraft,now=new Date()){
  if(!validDraft(v)||reviewIssue(v,now))throw Error('Review your search details again.');
  return 'https://www.google.com/search?q='+encodeURIComponent(searchQuery(v));
}
export function searchTurn(text:string,active:SearchDraft|null,now=new Date()):SearchDraft|null|undefined{
  const original=normalizeRequest(text).replace(/[०-९]/g,d=>String(d.charCodeAt(0)-0x966));
  const q=(travelPhrase(original,active&&active.kind!=='web'?active:undefined)??original)
    .replace(/^(?:मुझे )?(.{2,55}?) से (.{2,55}?) (?:की |के लिए )?(ट्रेन|फ्लाइट)(?: टिकट)? (?:दिखाओ|ढूंढो|खोजो)$/u,
      (_,from,to,mode)=>'find '+(mode==='ट्रेन'?'train':'flight')+' from '+from+' to '+to)
    .replace(/^(.+?) रुपये तक$/u,'budget $1')
    .replace(/^(?:स्लीपर|स्लीपर क्लास)$/u,'Sleeper')
    .replace(/^([1-9]) (?:लोग|यात्री|log|yatri)$/iu,'for $1 people')
    .replace(/^(?:शाम|shaam) (?:को |ko )?([1-9]|1[0-2]) (?:के बाद|ke baad)$/iu,'after $1 PM')
    .replace(/^(?:mujhe )?(.{2,55}?) se (.{2,55}?) (?:ki |ke liye )?(train|flight)(?: tickets?)? (?:dikhao|dhundo|dhoondo)$/i,
      (_,from,to,mode)=>'find '+mode+' from '+from+' to '+to)
    .replace(/^(?:kal|कल)$/iu,'tomorrow')
    .replace(/^(.+?) (?:rupaye|rupees) (?:tak|ka budget)$/i,'budget $1');
  const web=/^(?:search (?:the )?web for|search online for|search (?:the )?internet for|google(?: for)?|look up online|search for(?! (?:flights?|tickets?|trains?|railway)\b))\s+(.{1,320})$/i.exec(q);
  if(web)return {kind:'web',query:web[1]};
  if(active&&/^(?:cancel(?: (?:trip|search|flight search|train search))?|never mind|stop search)$/i.test(q))return null;
  if(active?.kind==='web'){
    const edit=/^(?:search instead for|change (?:it|search) to)\s+(.{1,320})$/i.exec(q);
    return edit?{kind:'web',query:edit[1]}:undefined;
  }
  if(/^(?:plan (?:a |my )?trip|find flights|search flights|find flight tickets)$/i.test(q))return emptyTrip();
  if(/^(?:(?:find|check|search for|search|book) )?(?:trains?|railway)(?: tickets?)?$/i.test(q))
    return {...emptyTrip(),kind:'rail'};
  const request=/^(?:(?:find|search for|show|look for|book|get|check|open|i need|i want|i'd like|i would like)(?: me)? )?(?:a |an |the )?(flights?(?: tickets?)?|tickets?|(?:trains?|railway)(?: tickets?)?)(?: for me)? (?:from (.{1,80}?) )?to (.{1,190})$/i.exec(q);
  if(request){
    const kind=/^(train|railway)/i.test(request[1])?'rail':'flight';
    const suffix=routeSuffix(request[3].trim(),kind);
    let destination=suffix.rest;
    const count=/\s+for ([1-9]|one|two|three|four|five|six|seven|eight|nine) (?:people|travellers?|travelers?|passengers?|adults?)$/i.exec(destination);
    if(count){
      const extra=routeSuffix(destination.slice(0,count.index),kind);
      destination=extra.rest;Object.assign(suffix.details,extra.details);
    }
    const when=/\s+(?:(?:in the )?(?:morning|afternoon|evening|night)|after (?:\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)(?:\s*(?:in the )?(?:am|pm|morning|evening))?)$/i.exec(destination);
    const time=when?searchTurn(when[0].trim(),emptyTrip(),now):null;
    if(when&&time?.kind==='flight')destination=destination.slice(0,when.index);
    // Do not attach a conflicting preference to the city and hand it to a browser.
    if(/\b(?:under|up to|within|budget|for (?:\d+|one|two|three|four|five|six|seven|eight|nine) (?:people|adults?|passengers?)|tomorrow .+ tomorrow)\b/i.test(destination))
      return {...emptyTrip(),kind,from:request[2]??'',to:'',budget:'invalid'};
    const words=destination.split(/\s+/);
    let day='';
    for(let n=3;n>=1;n--){
      if(words.length<=n)continue;
      const parsed=dayOfTravel(words.slice(-n).join(' '),now);
      if(parsed){day=parsed;words.splice(-n);if(words.at(-1)?.toLowerCase()==='on')words.pop();break;}
    }
    return {...emptyTrip(),kind,...suffix.details,from:request[2]??'',to:words.join(' '),day,
      time:time?.kind==='flight'?time.time:'',travellers:count?(Number(count[1])||hourWords.indexOf(count[1].toLowerCase())):1};
  }
  if(!active)return;
  const edit=q.replace(/^(?:actually|instead|make it|change (?:that|it|the date) to)[, ]+/i,'').replace(/ instead$/i,'');
  if(/^(?:swap (?:the )?cities|reverse (?:the )?route)$/i.test(edit))return {...active,from:active.to,to:active.from};
  if(/^(?:book it|hold on|pause|resume|continue|pay now|checkout|confirm booking|the (?:first|second|third) one|any discounts|check for discounts)$/i.test(edit))return;
  if(/^(?:by train|take the train|switch to (?:rail|train)|by air|fly|switch to flights?)$/i.test(edit)){
    const kind=/train|rail/i.test(edit)?'rail':'flight';
    return kind===active.kind?active:{...active,kind,travelClass:undefined};
  }
  if(/^(?:no budget|remove (?:the )?budget|any price)$/i.test(edit))return {...active,budget:undefined};
  if(/^(?:any class|remove (?:the )?class)$/i.test(edit))return {...active,travelClass:undefined};
  const limit=limitPattern.exec(edit);
  if(limit?.index===0)return {...active,budget:tripLimit(limit[1])||'invalid'};
  const cabin=travelClass(active.kind,edit);
  if(cabin)return {...active,travelClass:cabin};
  if(/^(?:class |in |travel class )/i.test(edit)&&!/^in the /i.test(edit))return {...active,travelClass:'invalid'};
  const timedDay=/^(.+?) (?:in the )?(morning|evening|night|afternoon)$/i.exec(edit);
  if(timedDay&&dayOfTravel(timedDay[1],now))return {...active,day:dayOfTravel(timedDay[1],now),time:timedDay[2].toLowerCase()};
  const day=dayOfTravel(edit,now);
  if(day)return {...active,day};
  const place=/^(?:leaving |flying )?(from|to) (.+)$/i.exec(edit);
  if(place&&cityName(place[2]))return {...active,[place[1].toLowerCase()]:cityName(place[2])};
  const time=/^after (\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)(?:\s*(?:in the )?(am|pm|morning|evening))?$/i.exec(edit);
  if(time){
    const h=Number(time[1])||hourWords.indexOf(time[1].toLowerCase());
    if(h<1||h>12)return;
    const period=time[2]?(/^(am|morning)$/i.test(time[2])?' AM':' PM'):'';
    return {...active,time:'after '+h+period};
  }
  if(/^after \d+$/.test(active.time)&&/^(?:in the )?(?:morning|evening|am|pm)$/i.test(edit)){
    return {...active,time:active.time+(/(morning|am)$/i.test(edit)?' AM':' PM')};
  }
  if(/^(?:in the )?(?:morning|afternoon|evening|night)$/i.test(edit))return {...active,time:edit.replace(/^in the /i,'').toLowerCase()};
  const count=/^(?:for )?([1-9]|one|two|three|four|five|six|seven|eight|nine) (?:people|travellers?|travelers?|passengers?|adults?)$/i.exec(edit);
  if(count)return {...active,travellers:Number(count[1])||hourWords.indexOf(count[1].toLowerCase())};
  // Accept a short city answer only in the slot that we just asked about.
  if((!active.from||!active.to)&&cityName(edit)&&edit.split(/\s+/).length<=3&&
    !/^(?:call|message|send|remind|open|book|cancel|stop|yes|no|help|hold|pause|resume|continue|pay|checkout|confirm|who|why|what|check|where|play|show|read|find|search|tell|buy|any|the|i|set|add|make)\b/i.test(edit)){
    return active.from?{...active,to:cityName(edit)}:{...active,from:cityName(edit)};
  }
}
export function travelPause(text:string){
  return /^(?:hold on|pause(?: (?:my |the )?trip)?|save (?:my |the )?trip for later|trip rok do|अभी रुको)$/iu.test(normalizeRequest(text));
}
export function travelResume(text:string){
  return /^(?:resume|continue|show|reopen) (?:my |the )?(?:trip|train search|flight search)$|^(?:trip phir se dikhao|यात्रा फिर से दिखाओ)$/iu.test(normalizeRequest(text));
}
export function normalizeRequest(text:string){
  return text.trim().replace(/[.?!]+$/,'').replace(/^(?:hey )?arman[, ]+/i,'')
    .replace(/^(?:please |(?:can|could|would) you (?:please )?)/i,'').replace(/,? please$/i,'').trim();
}
export function wantsSearch(text:string){
  return /^(?:go ahead and search|open (?:the )?(?:search|results|google|flights)|search(?: now| for (?:it|them))?|check (?:the )?fares|find (?:the )?fares|show (?:me )?(?:the )?results)$/i.test(normalizeRequest(text));
}
export function spokenQuery(v:SearchDraft){
  if(v.kind==='web')return v.query.trim();
  const date=new Date(v.day+'T12:00:00');
  const when=Number.isNaN(date.getTime())?'':date.toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',year:'numeric'});
  return [(v.kind==='rail'?'Trains from ':'Flights from ')+v.from+' to '+v.to,when,v.time,'for '+v.travellers+(v.travellers===1?' traveller':' travellers'),...preferences(v)].filter(Boolean).join(', ');
}
export function safeForVoiceSearch(v:SearchDraft,now=new Date()){
  if(!validDraft(v)||reviewIssue(v,now))return false;
  if(v.kind!=='web')return !!cityName(v.from)&&!!cityName(v.to)&&
    (!v.time||/^(?:morning|afternoon|evening|night|after \d{1,2} (?:AM|PM))$/i.test(v.time));
  return !/[@]|(?:\d[ -]?){7,}|\b(?:password|passphrase|pin|otp|account|passport|address|phone number|credit card|debit card|private|my)\b/i.test(v.query);
}
