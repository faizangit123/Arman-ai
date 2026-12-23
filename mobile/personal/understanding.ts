// The model chooses a scoped interpretation. All executable arguments come
// from the current turn or the versioned app context, never a generated URL.
import {discussionOnly,excludedLookup} from './meaning.ts';
import {privateTripClause} from './tripLanguage.ts';
import {cityName} from './searchReview.ts';
import {actions} from './deviceCall.ts';
import {labels} from './goalPlan.ts';
import {tools} from './conversationPlan.ts';
import {deliveredBudget,namedMetric,workbookQuestion,type Comparison} from './contextFacts.ts';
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
  phone:'another request for existing phone tools, subject to Android permissions and review',
};
const registry:Record<string,string>={...purposes};
for(const [k,v] of Object.entries(actions))if(k!=='none')registry['device.'+k]=v;
for(const [k,v] of Object.entries(labels))registry['goal.'+k]=v;
for(const [k,v] of Object.entries(tools))registry['plan.'+k]=[v.effect,v.receipt,v.permission].join(' ');
export type Purpose=keyof typeof purposes|`device.${keyof typeof actions}`|`goal.${keyof typeof labels}`|`plan.${keyof typeof tools}`;
export type Decision={goal:Purpose;target:string;revision:string};
export type Checked={goal:Purpose;reason:string;reference:string;original:string;target:string;
  constraints:string[];missing?:string;reads:string[];comparison?:Comparison};
export const version='local-choice-2';
export function reference(f:Focus){
  return [version,f.turn,f.trip?.id,f.trip?.version,f.listing,f.sheet?.type,f.sheet?.name,f.sheet?.body.length].join('|');
}
const travel=(f:Focus)=>!!f.trip?.tools.some(t=>t==='rail'||t==='flight'||t==='forecast');
const protectedInstruction=/\b(?:send|post|buy|book|pay|approve|save|edit|add|change cell|delete|charge|transfer|share|call|cancel|remind|set|order|grant|open|launch|start|download)\b|भेज|खरीद|भुगतान|डिलीट|लगा दो|सेव करो/i;
const refused=/\b(?:skip|ignore|without|never|avoid|do not|don't|don’t|stop|mat)\b|मत |नहीं करना/i;
export function orientation(text:string,f:Focus){
  if(!text.trim()||text.length>500||discussionOnly(text)||excludedLookup(text)||refused.test(text))return 'excluded';
  if(protectedInstruction.test(text)||privateTripClause(text))return 'direct';
  return f.listing||f.sheet||travel(f)?'context':'open';
}
function choices(f:Focus):Purpose[]{
  return (Object.keys(registry) as Purpose[]).filter(k=>
    (travel(f)||k!=='rain'&&k!=='revise')&&(f.sheet||k!=='max'&&k!=='min')&&(f.listing||k!=='delivered'));
}
export function modelQuestion(text:string,f:Focus){
  const options=choices(f);
  // Give the decoder a closed set of properly bounded spans, not a text box
  // where it can invent entities or copy the system instruction.
  const candidates=f.trip?placeCandidates(text,f.trip.city):[];
  const facts=[travel(f)?'Current trip to '+f.trip!.city+' on '+f.trip!.day:'',
    f.listing?'Selected item with public seller pages':'',f.sheet?'Active numeric worksheet in app memory':''].filter(Boolean);
  return {
    messages:[{role:'system',content:'Classify the current user goal. Return JSON. Only choose a relevant available outcome. Use chat for discussion, quotes or unrelated speech. Copy an explicitly corrected destination into target, otherwise leave target empty. Do not act. /no_think'},
      {role:'user',content:JSON.stringify({language:f.language,revision:f.turn,pending:f.pending??f.trip?.waitingFor,context:facts,available:Object.fromEntries(options.map(k=>[k,registry[k]])),turn:text})}],
    format:{type:'object',additionalProperties:false,required:['goal','target'],properties:{
      goal:{type:'string',enum:options},target:{type:'string',enum:['',...candidates]}}},
  };
}
export function decodeChoice(raw:string,f:Focus):Decision|undefined{
  try{
    const p=JSON.parse(raw);
    if(!p||Object.keys(p).length!==2||!choices(f).includes(p.goal)||typeof p.target!=='string'||p.target.length>54)return;
    return {goal:p.goal,target:p.target,revision:reference(f)};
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
  if(/[\p{L}\p{M}]$/u.test(before)||/^[\p{L}\p{M}]/u.test(after)||
    /(?:not|except|instead of|from|skip|avoid)\s+$/i.test(before)||/^\s+(?:nahi|nahin|नहीं|से |se\s)/i.test(after))return '';
  // A postposition can describe a topic or venue. It cannot on its own
  // authorize sending that token to a public place service.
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
export function explicitRevision(text:string,prior?:Mission){
  if(!prior)return '';
  const q=text.trim().replace(/[.!?।]+$/,'');
  const match=/(?:\b(?:actually|instead|meant|nahi|nahin|rather|changed? (?:it |the destination )?to|switch(?:ed)? to)\b|नहीं|की जगह|अब)[, ]+([\p{L}\p{M}]+(?: (?!aur\b|sirf\b|not\b|and\b|instead\b|के |की |में |नहीं|और )[\p{L}\p{M}]+)?)/iu.exec(q);
  if(!match)return '';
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
  const revision=explicitRevision(text,f.trip);
  const proposed=(p?.goal==='rain'||p?.goal==='revise')&&f.trip?correctedPlace(text,p.target,f.trip.city):'';
  const target=revision||proposed;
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
  if(f.sheet&&scopedSheet&&(p?.goal==='min'||p?.goal==='max'||!p&&numericScope)){
    const sheet=workbookQuestion(text,f.sheet,p?.goal==='max'||p?.goal==='min'?p.goal:undefined);
    if(sheet)return result(p?.goal==='min'||(!p&&/lowest|minimum/i.test(text))?'min':'max','current worksheet',['sheet'],'',undefined,sheet);
  }
  const budget=f.listing&&deliveredBudget(text);
  if(f.listing&&(!p&&budget||p?.goal==='delivered'&&text.trim().length>=6&&
    (numericScope||/[?？]|₹|रुपये|कुल|रकम/.test(text))))
    return result('delivered',budget?'stated cost':'current item',['shipping'],f.listing);
  if(p?.goal==='rain'&&travel(f)){
    if(stated&&!target)return result('clarify','unresolved correction',[],'','destination');
    if(p.target&&p.target.toLowerCase()!==f.trip!.city.toLowerCase()&&text.toLowerCase().includes(p.target.toLowerCase()))
      return result('clarify','unresolved place',[],'','city');
    return result('rain','active trip',['forecast'],f.trip!.city);
  }
  if(p?.goal==='clarify')
    return result('clarify','multiple active items',[],'','active item');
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
