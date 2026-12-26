import type {Observation} from './semanticReply';
// A progress update, an already spoken answer and an interrupted answer
// have different consequences. Never infer playback from a text match.
export type Lead={text:string;answer?:boolean;played?:boolean};
export function remainingReply(verified:string,lead:Lead|null){
  if(!lead?.answer)return {prefix:'',rest:verified};
  if(!lead.played||!lead.text||!verified)return;
  if(verified===lead.text)return {prefix:lead.text,rest:''};
  const prefix=lead.text+' ';
  if(!verified.startsWith(prefix))return;
  return {prefix,rest:verified.slice(prefix.length)};
}
export function mayReadStatus(status:string,approved:string,muted:boolean,busy:boolean){
  return !!status.trim()&&status===approved&&!muted&&!busy;
}

// Voice replay cannot refresh data or extend a source's validity. Bound a
// multi-clause answer by its oldest time-sensitive fact, including the lead.
export function speechExpiry(facts:Observation[],now=Date.now()){
  let until=Infinity;
  function checked(at:number){
    if(!Number.isSafeInteger(at)||at<=0||at>now)until=0;
    else until=Math.min(until,at+900000);
  }
  for(const fact of facts){
    if(fact.kind==='detail'&&fact.field==='time'){
      if(!Number.isSafeInteger(fact.checked)||fact.checked<=0||fact.checked>now)return 0;
      until=Math.min(until,fact.checked+30000);
    }
    if((fact.kind==='summaryCount'||fact.kind==='status')&&fact.checked!==undefined)checked(fact.checked);
    if(fact.kind==='allocation')checked(fact.record.checked);
    if(fact.kind==='source'||fact.kind==='comparison')checked(fact.checked);
    if(fact.kind==='source'&&(fact.corroboration||fact.definition))until=Math.min(until,fact.checked+300000);
    if(fact.kind==='plan'&&fact.rain)checked(fact.rain.checked);
    if(fact.kind==='offers'&&fact.state==='refreshed'){
      const seen=fact.offers.filter(r=>r.subtotalINR!==undefined);
      if(!seen.length)return 0;
      seen.forEach(row=>checked(row.checked));
    }
  }
  return until;
}

// Recognition follows the user's input choice. Synthesis follows the
// validated turn register and retains the user's regional English voice.
export function replyLocale(preference:string,register:string,phrase=''){
  const english=/^en-[a-z]{2}$/i.test(preference)?preference:'en-IN';
  if(register==='hi')return 'hi-IN';
  if(register==='en')return english;
  if(register==='mixed'||register==='en-IN-x-hinglish')
    return /[\u0900-\u097F]/.test(phrase)?'hi-IN':'en-IN';
  return preference;
}
