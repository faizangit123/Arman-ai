export type Flight={kind:'flight';from:string;to:string;day:string;time:string;travellers:number};
export type SearchDraft=Flight|{kind:'web';query:string};
export const emptyTrip=():Flight=>({kind:'flight',from:'',to:'',day:'',time:'',travellers:1});
export function cityName(value:unknown){
  if(typeof value!=='string')return '';
  const name=value.trim().replace(/ +/g,' ');
  return /^[\p{L}\p{M}][\p{L}\p{M} .'’-]{1,79}$/u.test(name)?name:'';
}
export function withDeparture(v:SearchDraft,city:string):SearchDraft{
  return v.kind==='flight'&&!v.from.trim()&&cityName(city)?{...v,from:cityName(city)}:v;
}
const weekdays=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];
const hourWords=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve'];
const dayPattern=/^(today|tomorrow|(?:next |this )?(?:sunday|monday|tuesday|wednesday|thursday|friday|saturday)|\d{4}-\d\d-\d\d)$/i;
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
  const offset=s==='today'?0:s==='tomorrow'?1:((dow-now.getDay()+7)%7||(s.startsWith('this ')?0:7));
  date.setDate(now.getDate()+offset);
  return localDate(date);
}
export function validDraft(value:unknown):value is SearchDraft{
  if(!value||typeof value!=='object')return false;
  const v=value as SearchDraft;
  if(v.kind==='web')return typeof v.query==='string'&&v.query.length<=320;
  return v.kind==='flight'&&[v.from,v.to,v.day,v.time].every(x=>typeof x==='string'&&x.length<=80)
    &&Number.isInteger(v.travellers)&&v.travellers>=1&&v.travellers<=9;
}
export function reviewIssue(v:SearchDraft,now=new Date()){
  if(v.kind==='web')return v.query.trim()?'':'What would you like to search for?';
  if(!v.from.trim())return 'Which city are you leaving from?';
  if(!v.to.trim())return 'Where are you flying to?';
  if(v.from.trim().toLowerCase()===v.to.trim().toLowerCase())return 'Choose two different cities.';
  if(!v.day||dayOfTravel(v.day,now)!==v.day)return 'Which day would you like to travel?';
  if(v.day<localDate(now))return 'That date has passed. Choose a new travel date.';
  if(/^(?:(?:after|before|at) )?(?:[1-9]|1[0-2])(?::\d\d)?$/i.test(v.time.trim()))return 'Did you mean '+v.time+' in the morning or evening?';
  return '';
}
export function changedDetails(previous:SearchDraft,current:SearchDraft){
  if(previous.kind==='web'&&current.kind==='web')return previous.query===current.query?[]:['Search query'];
  if(previous.kind!=='flight'||current.kind!=='flight')return [];
  const labels={from:'Departure',to:'Destination',day:'Date',time:'Time',travellers:'Travellers'};
  return (Object.keys(labels) as (keyof typeof labels)[]).filter(k=>previous[k]!==current[k]).map(k=>labels[k]);
}
export function searchQuery(v:SearchDraft){
  if(v.kind==='web')return v.query.trim();
  return ['Flights',v.from.trim()&&'from '+v.from.trim(),v.to.trim()&&'to '+v.to.trim(),v.day,v.time,
    v.travellers+(v.travellers===1?' traveller':' travellers')].filter(Boolean).join(' ');
}
export function searchUrl(v:SearchDraft,now=new Date()){
  if(!validDraft(v)||reviewIssue(v,now))throw Error('Review your search details again.');
  return 'https://www.google.com/search?q='+encodeURIComponent(searchQuery(v));
}
export function searchTurn(text:string,active:SearchDraft|null,now=new Date()):SearchDraft|null|undefined{
  const q=normalizeRequest(text);
  const web=/^(?:search (?:the )?web for|search online for|search (?:the )?internet for|google(?: for)?|look up online|search for(?! (?:flights?|tickets?)\b))\s+(.{1,320})$/i.exec(q);
  if(web)return {kind:'web',query:web[1]};
  if(active&&/^(?:cancel(?: (?:trip|search|flight search))?|never mind|stop search)$/i.test(q))return null;
  if(active?.kind==='web'){
    const edit=/^(?:search instead for|change (?:it|search) to)\s+(.{1,320})$/i.exec(q);
    return edit?{kind:'web',query:edit[1]}:undefined;
  }
  if(/^(?:plan (?:a |my )?trip|find flights|search flights)$/i.test(q))return emptyTrip();
  const request=/^(?:(?:find|search for|show|look for|book|get|i need|i want|i'd like|i would like)(?: me)? )?(?:a |an |the )?(?:flight(?: tickets?)?s?|tickets?)(?: for me)? (?:from (.{1,80}?) )?to (.{1,100})$/i.exec(q);
  if(request){
    let destination=request[2].trim();
    const count=/\s+for ([1-9]|one|two|three|four|five|six|seven|eight|nine) (?:people|travellers?|travelers?|passengers?|adults?)$/i.exec(destination);
    if(count)destination=destination.slice(0,count.index);
    const when=/\s+(?:(?:in the )?(?:morning|afternoon|evening|night)|after (?:\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)(?:\s*(?:in the )?(?:am|pm|morning|evening))?)$/i.exec(destination);
    const time=when?searchTurn(when[0].trim(),emptyTrip(),now):null;
    if(when&&time?.kind==='flight')destination=destination.slice(0,when.index);
    const words=destination.split(/\s+/);
    let day='';
    for(let n=2;n>=1;n--){
      if(words.length<=n)continue;
      const parsed=dayOfTravel(words.slice(-n).join(' '),now);
      if(parsed){day=parsed;words.splice(-n);if(words.at(-1)?.toLowerCase()==='on')words.pop();break;}
    }
    return {...emptyTrip(),from:request[1]??'',to:words.join(' '),day,
      time:time?.kind==='flight'?time.time:'',travellers:count?(Number(count[1])||hourWords.indexOf(count[1].toLowerCase())):1};
  }
  if(!active)return;
  const edit=q.replace(/^(?:actually|instead|make it|change (?:that|it|the date) to)[, ]+/i,'').replace(/ instead$/i,'');
  if(/^(?:swap (?:the )?cities|reverse (?:the )?route)$/i.test(edit))return {...active,from:active.to,to:active.from};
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
    !/^(?:call|message|send|remind|open|book|cancel|stop|yes|no|help|who|why|what|check|where|play|show|read|find|search|tell|buy|any|the|i|set|add|make)\b/i.test(edit)){
    return active.from?{...active,to:cityName(edit)}:{...active,from:cityName(edit)};
  }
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
  return ['Flights from '+v.from+' to '+v.to,when,v.time,'for '+v.travellers+(v.travellers===1?' traveller':' travellers')].filter(Boolean).join(', ');
}
export function safeForVoiceSearch(v:SearchDraft,now=new Date()){
  if(!validDraft(v)||reviewIssue(v,now))return false;
  if(v.kind==='flight')return !!cityName(v.from)&&!!cityName(v.to)&&
    (!v.time||/^(?:morning|afternoon|evening|night|after \d{1,2} (?:AM|PM))$/i.test(v.time));
  return !/[@]|(?:\d[ -]?){7,}|\b(?:password|passphrase|pin|otp|account|passport|address|phone number|credit card|debit card|private|my)\b/i.test(v.query);
}
