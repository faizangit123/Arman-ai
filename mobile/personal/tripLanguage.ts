// Parse only complete travel phrases and corrections. Keep the user's original
// city names and never include passenger names or payment details in a handoff.
import type {Trip} from './searchReview.ts';

const counts=['zero','one','two','three','four','five','six','seven','eight','nine'];
const local=['shunya','ek','do','teen','chaar','paanch','chhe','saat','aath','nau'];
const number=(n:string)=>Number(n)||Math.max(counts.indexOf(n.toLowerCase()),local.indexOf(n.toLowerCase()));
const day='(?:day after tomorrow|today|tomorrow|kal|aaj|parso|parson|(?:this |next )?(?:mon|tues|wednes|thurs|fri|satur|sun)day|\\d{4}-\\d{2}-\\d{2})';
const period='(?:subah|dopahar|shaam|raat|morning|afternoon|evening|night)';
const dayPrefix=new RegExp('^('+day+')(?: ('+period+'))? ','i');
const destinations=new RegExp('^(.+?) (?:on )?('+day+')(?: (.*))?$','i');
const classes=/^(?:in )?(premium economy|economy|business|first class|first ac|second ac|third ac|ac (?:two|three|[23]) tier|sleeper|chair car|second sitting|[123]a|3e|sl|cc|2s|ec)(?: class)?$/i;
const duration=/^(?:in the )?(?:morning|evening|afternoon|night|after (?:[1-9]|1[0-2]|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)(?: ?(?:am|pm)| in the (?:morning|evening))?)$/i;
const money=/^(?:(?:under|within|up to|budget(?: of)?|total budget) (?:rs\.? ?|₹|INR )?([\d,]+)(?: rupees?)?|(?:₹|rs\.? ?)?([\d,]+) (?:rupaye|rupees) tak)$/i;
const travellers=/^(?:for )?([1-9]|one|two|three|four|five|six|seven|eight|nine|ek|do|teen|chaar|paanch|chhe|saat|aath|nau) (?:adults?|passengers?|travellers?|travelers?|people|log|logon|yatri)(?: ke liye)?$/i;
const dayName=(raw:string)=>({aaj:'today',kal:'tomorrow',parso:'day after tomorrow',parson:'day after tomorrow'} as Record<string,string>)[raw.toLowerCase()]??raw;
const timeName=(raw:string)=>raw.replace(/\bsubah\b/i,'morning').replace(/\bshaam\b/i,'evening')
  .replace(/\bdopahar\b/i,'afternoon').replace(/\braat\b/i,'night')
  .replace(/^(morning|evening) (\d{1,2})(?: baje)? ke baad$/i,(_,p,n)=>'after '+n+(/^morning$/i.test(p)?' AM':' PM'));

export function privateTripClause(text:string){
  return /(?:\d[ -]?){9,}|[@#&;=\\]|(?:^|\s)(?:passport|password|otp|upi|cvv|card number|account|phone number|address|aadhaar|email|booking id|pnr|private|send|message|pay|call|whatsapp|forward|share|bhejo|file|contact|inbox|remind|note|my home)\b|पासवर्ड|खाता|मैसेज|पता/i.test(text);
}
function parseSuffix(raw:string){
  const tokens=raw.trim().split(/\s+/).filter(Boolean);
  if(tokens.length>34)return;
  const result:{time?:string;count?:number;budget?:string;seat?:string}={};
  // Consume whole fields, in any order. A duplicate or an unexplained token
  // must not result in a narrower search than the one requested.
  while(tokens.length){
    let consumed=0;
    for(let n=Math.min(tokens.length,7);n>0;n--){
      const value=tokens.slice(0,n).join(' ');
      const price=money.exec(value),people=travellers.exec(value),seat=classes.exec(value);
      if(price&&!result.budget)result.budget=price[1]??price[2];
      else if(people&&!result.count)result.count=number(people[1]);
      else if(seat&&!result.seat)result.seat=seat[1];
      else if(duration.test(timeName(value))&&!result.time)result.time=timeName(value);
      else continue;
      consumed=n;break;
    }
    if(!consumed)return;
    tokens.splice(0,consumed);
  }
  return result;
}
export function travelPhrase(text:string,active?:Trip){
  if(text.length>320||privateTripClause(text))return;
  const q=text.replace(/^(?:please |zara |mujhe )/i,'').replace(/,\s+(?=[a-z])/gi,' ');
  const normalized=q.replace(/^(?:what|which) (trains?|flights?) (?:are )?(?:available|running) from /i,'find $1 from ')
    .replace(/^(?:check|show|find) (?:me )?(?:live )?(?:seats?|availability|fares?) (?:on|for) (?:a )?(trains?|flights?) from /i,'find $1 from ');
  const prefix=dayPrefix.exec(normalized);
  const part=prefix?normalized.slice(prefix[0].length):normalized;
  const eng=/^(?:(?:find|check|show|compare|look for|search for)(?: me)? )?(trains?|flights?)(?: (?:tickets?|fares?|availability))? from (.+?) to (.+)$/i.exec(part);
  const hindi=/^(.+?) se (.+?)(?: ki| ke liye)? (trains?|flights?)(?: tickets?)? (?:dikhao|dhoondo|dhundo|check karo|batao)(?: (.+))?$/i.exec(part);
  if(!eng&&!hindi){
    if(!active)return;
    const edit=q.replace(/^(?:actually|instead|nahi|make it)[ ,]+/i,'');
    const corrected=/^(?:nahi|actually|instead)[, ]+(.+)$/i.exec(q);
    if(corrected&&classes.test(edit))return edit;
    const people=travellers.exec(edit);
    if(people)return 'for '+number(people[1])+' people';
    const time=timeName(edit);
    if(duration.test(time))return time;
    const when=new RegExp('^('+day+')(?: ('+period+'))?$','i').exec(edit);
    if(when)return dayName(when[1])+(when[2]?' '+timeName(when[2]):'');
    if(corrected&&/^(?:from|to) [\p{L}\p{M} .'-]{2,65}$/iu.test(edit))return edit;
    return;
  }
  const mode=eng?.[1]??hindi![3],from=eng?.[2]??hindi![1],to=eng?.[3]??hindi![2];
  const dest=destinations.exec(to);
  if(dest&&prefix)return;
  const when=dest?.[2]??prefix?.[1];
  if(!when)return (normalized!==q||eng&&/availability|fares?/i.test(eng[0]))?
    'find '+mode+' from '+from+' to '+to:undefined;
  const city=dest?.[1]??to;
  const other=[prefix?.[2],dest?.[3],hindi?.[4]].filter(Boolean).join(' ');
  const terms=parseSuffix(other);
  if(!terms)return;
  return ['find',mode,'from',from,'to',city,dayName(when),terms.time,
    terms.count&&'for '+terms.count+' people',terms.seat,terms.budget&&'under '+terms.budget].filter(Boolean).join(' ');
}

export function availabilityQuestion(text:string){
  return /^(?:(?:check|show|compare|find)(?: me)? (?:the )?(?:live )?(?:fares?|prices?|seat availability|availability|available seats|waiting list|waitlist|refund rules|baggage|cancellation (?:terms|fees))|(?:any|are there) seats(?: available)?|is (?:it|that) (?:available|refundable)|seats? (?:available hai|hai|milegi|check karo)|kitni seats? (?:hain|hai)|kiraya (?:kya hai|batao)|सीट है|किराया बताओ)$/i.test(text);
}
export function inventoryGap(trip:Trip,hi:boolean){
  const subject=trip.kind==='rail'?'train':'flight';
  const missing=trip.kind==='rail'?'confirmed seats, waitlist or cancellation rules':'seats, baggage or refund rules';
  return hi?'Live '+subject+' provider connected nahi hai. Seats, shartein aur total fare confirm nahi hue. Google ke liye “search now” bolo.':
    'I don’t have a live '+subject+' provider. I can’t verify '+missing+', or the total fare. Say “search now” to open the reviewed Google search.';
}
