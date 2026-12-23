// The model chooses a scoped interpretation. All executable arguments come
// from the current turn or the versioned app context, never a generated URL.
import {discussionOnly,excludedLookup} from './meaning.ts';
import {privateTripClause} from './tripLanguage.ts';
import {cityName} from './searchReview.ts';
import {actions} from './deviceCall.ts';
import {labels} from './goalPlan.ts';
import {tools} from './conversationPlan.ts';
import {costScope,deliveredBudget,deliveredQuestion,namedMetric,workbookQuestion,type Comparison} from './contextFacts.ts';
import type {Creation} from './companionLogic.ts';
import type {Mission} from './mission.ts';

export type Focus={trip?:Mission;listing?:string;sheet?:Creation;turn:number;language?:string;pending?:string};
export const purposes={
  chat:'ordinary dialogue, discussion or unrelated request',
  clarify:'a necessary reference or comparison is ambiguous',
  rain:'assess precipitation and practical outdoor conditions at the trip destination',
  revise:'correct the trip destination and refresh affected public facts',
  delivered:'find the complete cost of receiving the selected item',
  max:'identify the period with the highest value of a sheet metric',
  min:'identify the period with the lowest value of a sheet metric',
  research:'public information requiring current evidence or independent sources',
  compare:'new product comparison, price, stock or offer query',
  journey:'new travel, weather, schedule or combined plan',
  capabilities:'available assistance, tools and limitations',
  'suggest.day':'offer a personal daily briefing for review',
  'suggest.meeting':'offer to prepare a briefing for the next meeting',
  'suggest.inbox':'offer to review available inbox messages',
  'suggest.reminders':'offer to list existing reminders',
  phone:'another request for existing phone tools, subject to Android permissions and review',
};
const registry:Record<string,string>={...purposes};
for(const [k,v] of Object.entries(actions))if(k!=='none')registry['device.'+k]=v;
for(const [k,v] of Object.entries(labels))registry['goal.'+k]=v;
for(const [k,v] of Object.entries(tools))registry['plan.'+k]=[v.effect,v.receipt,v.permission].join(' ');
export type Purpose=keyof typeof purposes|`device.${keyof typeof actions}`|`goal.${keyof typeof labels}`|`plan.${keyof typeof tools}`;
const relations=['general','request'] as const;
export type Decision={independent?:boolean;relation?:typeof relations[number];goal:Purpose;target:string;revision:string;register?:'en'|'hi'|'mixed'};
export type Checked={goal:Purpose;reason:string;reference:string;original:string;target:string;
  cost?:{budget?:number;askBudget:boolean};constraints:string[];missing?:string;reads:string[];comparison?:Comparison};
export const version='local-choice-8';
export function reference(f:Focus){
  return [version,f.turn,f.trip?.id,f.trip?.version,f.listing,f.sheet?.type,f.sheet?.name,f.sheet?.body.length].join('|');
}
const travel=(f:Focus)=>!!f.trip?.tools.some(t=>t==='rail'||t==='flight'||t==='forecast');
const protectedInstruction=/\b(?:send|post|buy|book|pay|approve|save|edit|add|change cell|delete|charge|transfer|share|call|cancel|remind|set|order|grant|open|launch|start|download)\b|भेज|खरीद|भुगतान|डिलीट|लगा दो|सेव करो/i;
const refused=/\b(?:skip|ignore|without|never|avoid|do not|don't|don’t|stop|mat)\b|मत |नहीं करना/i;
export function orientation(text:string,f:Focus){
  if(!text.trim()||text.length>500||discussionOnly(text)&&!(f.listing&&deliveredQuestion(text))||excludedLookup(text)||refused.test(text))return 'excluded';
  if(protectedInstruction.test(text)||privateTripClause(text))return 'direct';
  return f.listing||f.sheet||travel(f)?'context':'open';
}
function choices(f:Focus):Purpose[]{
  return (Object.keys(registry) as Purpose[]).filter(k=>
    (travel(f)||k!=='rain'&&k!=='revise')&&(f.sheet||k!=='max'&&k!=='min')&&(f.listing||k!=='delivered'));
}
export function modelQuestion(text:string,f:Focus,prior=false){
  const scoped=!prior&&orientation(text,f)==='context';
  const options=choices(f).filter(key=>!scoped||['chat','clarify','rain','revise','delivered','max','min'].includes(key));
  const available:Record<string,string>=Object.fromEntries(options.map(k=>[k,registry[k]]));
  if(scoped){
    available.chat='general knowledge, creative requests, explanations and discussion unrelated to this object';
    available.independent='only a NEW explicit instruction to perform an unrelated action or live search';
    if(available.rain)available.rain='the existing trip forecast including rain exposure and clothing needs. Leave target empty. Never change the place with this goal';
    if(available.revise)available.revise='the traveler gives a replacement destination';
    if(available.delivered)available.delivered='the price to receive this item, including any transport charges or buyer budget check';
  }
  // Give the decoder a closed set of properly bounded spans, not a text box
  // where it can invent entities or copy the system instruction.
  const candidates=f.trip&&(scoped||prior)?placeCandidates(text,f.trip.city):[];
  const facts=[travel(f)?'Current trip to '+f.trip!.city+' on '+f.trip!.day:'',
    f.listing?'Selected item with public seller pages':'',f.sheet?'Active numeric worksheet in app memory':''].filter(Boolean);
  const scope=scoped?' Prefer chat for general knowledge. Infer practical needs from the active context. Use independent only for an explicitly requested unrelated action.':'';
  const language=prior?'':' Infer the reply language from the current speaker, not from the JSON keys. Use mixed for Roman Hindi or Hinglish, hi for Hindi in Devanagari even with English labels, en for English. Treat the supplied language as a hint for ambiguous follow-ups.';
  const prompt=scoped?[
    {role:'system',content:['Choose the goal of the last user message. You can understand Hindi, Roman Hindi and English.',
      ...facts.map((fact,index)=>index===0&&travel(f)?'Active itinerary for an existing destination and date':fact),
      ...Object.entries(available).map(([key,meaning])=>key+' = '+meaning),
      'target is blank except for a replacement destination. Choose goal first.'+scope+language+
      ' Romanized Hindi uses Latin letters even when all words are Hindi. The register describes the user sentence only. /no_think'].join('\n')},
    {role:'user',content:text},
  ]:undefined;
  return {
    messages:prompt??[{role:'system',content:'Classify the current user goal. Return JSON. Only choose a relevant available outcome. Use chat for discussion, quotes or unrelated speech. Copy an explicitly corrected destination into target, otherwise leave target empty. Do not act.'+scope+language+' /no_think'},
      {role:'user',content:JSON.stringify({language:f.language,revision:f.turn,pending:f.pending??f.trip?.waitingFor,context:facts,available,turn:text})}],
    format:{type:'object',additionalProperties:false,required:prior?['goal','target']:['goal','target','register'],properties:{
      goal:{type:'string',enum:Object.keys(available)},target:{type:'string',enum:['',...candidates]},
      ...prior?{}:{register:{type:'string',enum:['en','hi','mixed']}},
    }},
  };
}
// A fresh task gets one context-free pass within the original turn budget.
// The intermediate choice is never a capability or a dispatch instruction.
export async function resolveDecision(text:string,f:Focus,
  infer:(request:ReturnType<typeof modelQuestion>)=>Promise<string>,live:()=>boolean){
  const revision=reference(f);
  for(const independent of [false,true]){
    if(!live()||revision!==reference(f))return;
    const scope:Focus=independent?{turn:f.turn,language:f.language}:f;
    const request=modelQuestion(text,scope);
    const raw=await infer(request);
    if(!live()||revision!==reference(f))return;
    const value=boundedChoice(raw,request);
    if(!value)return;
    if(value.goal==='independent')continue;
    const choice=decodeChoice(raw,scope);
    if(choice)return independent?{...choice,independent:true,revision}:choice;
    return;
  }
}
export function boundedChoice(raw:string,request:ReturnType<typeof modelQuestion>){
    let value;
    try{value=JSON.parse(raw);}catch{return;}
    const {goal,target}=request.format.properties;
    if(!value||!goal.enum.includes(value.goal)||!target.enum.includes(value.target)||
      !['en','hi','mixed'].includes(value.register)||Object.keys(value).length!==3)return;
    if(value.target&&!['rain','revise'].includes(value.goal))return;
    return {goal:value.goal as string};
}

export function decodeChoice(raw:string,f:Focus):Decision|undefined{
  try{
    const p=JSON.parse(raw);
    if(!p||Object.keys(p).some(k=>!['goal','target','register','relation'].includes(k))||
      p.relation!==undefined&&!relations.includes(p.relation)||
      p.register!==undefined&&!['en','hi','mixed'].includes(p.register)||!choices(f).includes(p.goal)||typeof p.target!=='string'||p.target.length>54)return;
    return {goal:p.goal,target:p.target,revision:reference(f),...p.relation?{relation:p.relation}:{},...p.register?{register:p.register}:{}};
  }catch{return;}
}

const trimPlace=(value:string)=>value.trim().replace(/^(?:today|tomorrow|kal|aaj|ab|आज|कल|अब)\s+/i,'')
  .replace(/\s+(?:today|tomorrow|kal|aaj|hai|है|आज|कल)$/i,'');
const locative=/(?:\b(?:to|in|near|towards|for|via|destination|instead|actually|meant|ab|instead of|nahi)\b|अब|नहीं|जगह|की जगह|गंतव्य)[ ,:]+$/iu;
const suffix=/^\s+(?:में|का |की |जाना|है|के लिए|mein\b|jana\b|jaana\b|ki\b|ka\b|ke liye\b|hai\b)/iu;
export function correctedPlace(text:string,raw:string,old:string){
  const value=cityName(trimPlace(raw));
  if(!/^[\p{L}\p{M}'’-]+(?: [\p{L}\p{M}'’-]+){0,3}$/u.test(value)||!value||value.length>54||value.split(' ').length>4||privateTripClause(value)||value.toLowerCase()===old.toLowerCase()||
    /\b(?:today|tomorrow|morning|evening|kal|aaj|ab|there|here|home|weather|rain|need|my|it|the|please|forecast|umbrella|that|this|now|nahi|not|instead|hotel|work|school)\b|आज|वहाँ|यहाँ|मौसम|बारिश|नहीं/i.test(value))return '';
  const start=text.toLowerCase().indexOf(value.toLowerCase());
  if(start<0)return '';
  const before=text.slice(0,start),after=text.slice(start+value.length);
  // A discourse marker may introduce an instruction rather than a place.
  // Bare action heads and pronouns are never candidate location spans.
  if(/^(?:change|switch|move|go|travel|use|make|check|look|find|tell|take|show|plan|give|see|try|let|i|we|you|he|she|they|my|your|it|this|that|instead|destination|city|route|trip|want|need|think|mean|meant|please|karna|karo|jana|jaana|मुझे|हम|मैं|बदलो|चलो|जाना)$/iu.test(value))return '';
  if(/[\p{L}\p{M}]$/u.test(before)||/^[\p{L}\p{M}]/u.test(after)||
    /(?:not|except|instead of|from|skip|avoid)\s+$/i.test(before)||/^\s+(?:nahi|nahin|नहीं|से |se\s)/i.test(after))return '';
  // A postposition can describe a topic or venue. It cannot on its own
  // authorize sending that token to a public place service.
  // A bare preposition can start a purpose, a time or a conditional
  // clause in Roman Hindi. Do not expose such fragments to a place lookup.
  const discourse=/(?:\\b(?:actually|nahi|nahin|instead|meant)\\b|नहीं)[ ,:]+$/iu.test(before);
  if(discourse&&after.trim()&&!suffix.test(after)&&!/^\\s*(?:[,.!?।]|instead\\b|please\\b)/iu.test(after))return '';
  const weak=/\b(?:to|in|near|for)\s+$/i.test(before);
  const change=/\b(?:change\w*|switch\w*|destination|meant|instead|rather|going|travel\w*|headed|trip)\b/i.test(before);
  if(weak&&!change&&!/^\p{Lu}/u.test(value)&&!suffix.test(after))return '';
  if(!locative.test(before)&&!(suffix.test(after)&&/^(?:\s*(?:जाना|jana\b|jaana\b|के लिए|की ट्रेन|की फ्लाइट))/iu.test(after)))return '';
  // A standalone topic followed by a postposition is not a correction.
  // Require an independent destination relation, or ask instead.
  if(!locative.test(before)&&/^\s+(?:में|mein\b)/iu.test(after)&&!before.trim())return '';
  if(!before.trim()&&/^\s+(?:का|की|है|hai\b|ki\b|ka\b)/iu.test(after))return '';
  if(/(?:^|\s)(?:for|to|at|and|in|or|after|before|on|now|is|my|our|your|their|us|we|of|if|will|would|can|today|tomorrow|ab|kal|mein|jaana|jana|ki|ka|se|aur|ko|hai|हमारा|मेरा|आपका|है|वहाँ|आज|कल|के|की|में|जाना)(?=\s|$)/iu.test(value))return '';
  if(/^(?:है|हो|था|थे|थी|के|में|से|तक|हूँ|को|लिए|की|का|अब|कब|कहाँ|क्या)(?:\s|$)/u.test(value))return '';
  if(/(?:^|\s)(?:ab|अब)[ ,:]+$/iu.test(before)&&!suffix.test(after)&&!/^[,.!?।]|^$/.test(after))return '';
  if(/(?:^|\s)(?:for|to|in|at) $/i.test(before)&&/^(?:a|an|the|that|this|what|how|have|be|do|leave|visit|go|see|myself|it|me)$/i.test(value))return '';
  return text.slice(start,start+value.length);
}
export function placeCandidates(text:string,old:string){
  const parts=[...text.matchAll(/[\p{L}\p{M}][\p{L}\p{M}'’-]*/gu)];
  const candidates=new Set<string>();
  for(const [i,m] of parts.entries()){
    for(let n=Math.min(parts.length-i,3);n>0;n--){
      const last=parts[i+n-1];
      const raw=text.slice(m.index,last.index!+last[0].length);
      const name=correctedPlace(text,raw,old);
      if(name&&name===raw&&(!name.includes(' ')||name.split(' ').every(word=>/^\p{Lu}/u.test(word)))){
        candidates.add(name);
        break;
      }
    }
    if(candidates.size>=8)break;
  }
  return [...candidates];
}
// Bind a travel verb to its immediately preceding destination, not to
// the first token after a correction marker. A list needs clarification.
function directedPlaces(text:string,old:string){
  const spans=placeCandidates(text,old);
  return spans.filter(place=>{
    const start=text.toLowerCase().indexOf(place.toLowerCase());
    const after=text.slice(start+place.length);
    const before=text.slice(0,start);
    return /^\s+(?:जा(?:ना|ऊँ|एँ)|ja+a?na\b|की ट्रेन|की फ्लाइट)/iu.test(after)||
      /(?:\b(?:switch(?:ed)?|change(?:d)?|travel(?:ling)?|going|destination)\s+(?:it\s+)?to|\bmeant)\s+$/iu.test(before);
  });
}
export function explicitRevision(text:string,prior?:Mission){
  if(!prior)return '';
  const q=text.trim().replace(/[.!?।]+$/,'');
  const match=/(?:\b(?:actually|instead|meant|nahi|nahin|rather|changed? (?:it |the destination )?to|switch(?:ed)? to)\b|नहीं|की जगह|अब)[, ]+(?:(?:ab|अब)[, ]+)?([\p{L}\p{M}]+(?: (?!aur\b|sirf\b|not\b|and\b|instead\b|के |की |में |नहीं|और )[\p{L}\p{M}]+)?)/iu.exec(q);
  if(!match)return '';
  const directed=directedPlaces(q,prior.city);
  if(directed.length===1)return directed[0];
  if(directed.length>1)return '';
  const spans=placeCandidates(q,prior.city);
  return spans.find(value=>match[1]===value||match[1].startsWith(value+' '))??'';
}
export function interpret(text:string,f:Focus,p?:Decision):Checked{
  const ref=reference(f);
  const result=(goal:Purpose,reason:string,reads:string[]=[],target='',missing?:string,comparison?:Comparison):Checked=>
    ({goal,reason,reference:ref,original:text,target,missing,reads,comparison,constraints:['read only',...(f.trip?.day?[f.trip.day]:[])]});
  const route=orientation(text,f);
  if(route==='excluded'||route==='direct')return result('chat',route);
  if(p&&p.revision!==ref)return result('chat','stale scope');
  if(p?.relation==='general')return result('chat','general conversation');
  if(p?.independent){
    if(['rain','revise','min','max','delivered'].includes(p.goal))return result('chat','invalid independent target');
    const fresh=interpret(text,{turn:f.turn,language:f.language},{...p,independent:false,revision:reference({turn:f.turn})});
    return {...fresh,reference:ref};
  }
  const revision=explicitRevision(text,f.trip);
  if(f.trip&&(!p||p.goal==='revise'||p.goal==='rain')&&
    (directedPlaces(text,f.trip.city).length>1||
     /(?:\bor\b|\bya\b|या)\s+/iu.test(text)&&placeCandidates(text,f.trip.city).length>0&&
       (p?.goal==='revise'||!!revision)))return result('clarify','multiple possible destinations',[],'','destination');
  // A forecast request does not grant permission to retarget the trip.
  // A destination must be an explicit revision or a validated revise decision.
  const proposed=p?.goal==='revise'&&f.trip?correctedPlace(text,p.target,f.trip.city):'';
  const target=revision||proposed;
  if(p?.goal==='rain'&&p.target&&p.target!==f.trip?.city&&p.target!==revision)
    return result('clarify','conflicting place in forecast',[],'','destination');
  if(p?.goal==='revise'&&!target||p?.goal==='rain'&&!target&&
      (p.target&&p.target!==f.trip?.city||placeCandidates(text,f.trip?.city??'').length))
    return result('clarify','unresolved correction',[],'','destination');
  const stated=!!f.trip&&/(?:\b(?:instead|actually|meant|switch|changed|destination|nahi)\b|की जगह|नहीं|गंतव्य)/i.test(text);
  if(target&&f.trip&&(!p||p.goal==='revise'||p.goal==='rain'||p.goal==='journey'||p.goal==='plan.forecast')){
    const forecast=f.trip.tools.includes('forecast')||p?.goal==='rain';
    return result('revise',revision?'explicit correction':'grounded model correction',forecast?['forecast']:[],target);
  }
  if(stated&&p?.goal==='revise')return result('clarify','unresolved destination',[],'','destination');
  // A worksheet is not a default explanation for every user turn. Require
  // comparative or quantitative scope before reading any cells.
  const numericScope=/\b\p{L}{4,}est\b|\b(?:which|how much|how many|compare|highest|lowest|least|most|max(?:imum)?|min(?:imum)?|rank|larger|smaller|expense|cost|profit|loss|month|period|total|amount|value|kitn\w*|kaun|sabse|kharch\w*)\b|सबसे|कितन|खर्च|कौन|अधिक|कम |राशि|लागत/iu.test(text);
  // A visible worksheet alone does not authorize inspecting its contents.
  const scopedSheet=namedMetric(text)||/\b(?:sheet|workbook|spreadsheet|column|data|rows?|sales|spending|expenses?|revenue|profit|income|costs?|loss|outflow|kharch\w*)\b|शीट|खर्च|लागत|बिक्री|मुनाफा|आय\s/iu.test(text);
  if(f.sheet&&!scopedSheet&&(p?.goal==='min'||p?.goal==='max'))return result('chat','no worksheet reference');
  if(f.sheet&&scopedSheet&&(p?.goal==='min'||p?.goal==='max'||!p&&numericScope)){
    const sheet=workbookQuestion(text,f.sheet,p?.goal==='max'||p?.goal==='min'?p.goal:undefined);
    if(sheet)return result(sheet.status==='ranked'?sheet.operation:p?.goal==='min'?'min':'max','current worksheet',['sheet'],'',undefined,sheet);
  }
  if(f.listing){
    const budget=deliveredBudget(text);
    const evidence=costScope(text);
    if((!p&&budget||p?.goal==='delivered')&&(evidence==='delivery'||evidence==='amount')){
      if(f.sheet&&evidence==='amount'&&scopedSheet)return result('clarify','ambiguous object',[],'','item or worksheet');
      const plan=result('delivered',budget?'stated cost':'current item',['shipping'],f.listing);
      return {...plan,cost:{budget:budget?.ceiling,askBudget:!!budget&&budget.ceiling===undefined}};
    }
    if(p?.goal==='delivered')return result('chat','unverified cost scope');
  }
  if(p?.goal==='rain'&&travel(f)){
    if(stated&&!target)return result('clarify','unresolved correction',[],'','destination');
    if(p.target&&p.target.toLowerCase()!==f.trip!.city.toLowerCase()&&text.toLowerCase().includes(p.target.toLowerCase()))
      return result('clarify','unresolved place',[],'','city');
    return result('rain','active trip',['forecast'],f.trip!.city);
  }
  if(p?.goal==='clarify'){
    const related=!!revision||stated||!!f.sheet&&!!scopedSheet||!!f.listing&&['delivery','amount'].includes(costScope(text))||
      !!f.pending||!!f.trip?.waitingFor;
    return related?result('clarify','ambiguous reference',[],'','active item'):result('chat','no active reference');
  }
  if(p&&['max','min','delivered','revise','rain'].includes(p.goal))return result('clarify','missing scope',[],'','reference');
  return result(p?.goal??'chat',p?'selected capability':'no proposal');
}

export function contextTrip(plan:Checked,f:Focus){
  const prior=f.trip;
  if(!prior||plan.reference!==reference(f)||!['rain','revise'].includes(plan.goal)||!plan.target)return;
  const same=plan.target===prior.city;
  const scoped=plan.goal==='rain';
  const tools=prior.tools.filter(t=>t!=='umbrella');
  if(plan.reads.includes('forecast')&&!tools.includes('forecast'))tools.push('forecast');
  const next:Mission={...prior,version:prior.version+1,state:'checking',waitingFor:undefined,messages:[],
    city:plan.target,tools,clock:undefined,forecast:undefined,locations:undefined,
    advice:scoped,focus:scoped?['forecast']:tools.filter(k=>k!=='agenda'),location:same?prior.location:undefined};
  return next;
}
