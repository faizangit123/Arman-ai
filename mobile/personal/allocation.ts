import {spokenQuantity} from './spokenQuantity.ts';
import {quotedRequest} from './meaning.ts';
import {outboundLimits} from './deviceCall.ts';

import {pairedChange,reviseOperand,type Operand as Role,type Mention as Value} from './allocationChange.ts';

type Unit='minutes'|'rupees';
type Quantity={value:number;turn:number};
export type Allocation={unit:Unit;revision:number;checked:number;total:Quantity;reserved:Quantity;count:Quantity;
  item:string;purpose:string};
type Plan={text:string;values:Value[];prior?:Allocation;unit:Unit;roles:Role[][];increment:boolean;decrement?:boolean;requiresProposal?:boolean;crossScript?:string};
export type AllocationFact={kind:'allocation';record:Allocation;each:number};
const roles:Role[]=['total','reserved','count'];
const split=/\b(?:each|per|equally|evenly|equal|split|divide|distribute|apiece|har|prati|barabar|baant\w*|bant\w*)\b|प्रति|हर |बराबर|समान|बाँट|बांट|हिस्स/iu;
const total=/\b(?:total|overall|budget|available|altogether|kul)\b|कुल|बजट/iu;
const reserve=/\b(?:reserv\w*|aside|fixed|deduct\w*|allow\w*|spend\w*|keep|bachak\w*|alag|rakh\w*)\b|अलग|रख|छोड़|निकाल|बचाकर/iu;
const change=/\b(?:actually|instead|only|now|then|change|make|switch|rather|just|increase|decrease|add|more|extra|ab|bas|sirf|karo|badal\w*|aur)\b|अब|की जगह|सिर्फ|केवल|बदल|कर दो|करें|बढ़ा/iu;
const add=/\b(?:additional|extra|more|add|increase by|another)\b|और जोड़|अतिरिक्त|बढ़ा/iu;
// Relative changes bind to a scalar role only. A change *to* a value
// replaces the operand. A change *by* a value uses the old operand.
function adjustment(text:string){
  const down=/\b(?:reduce|decrease|lower|cut)\b/iu.test(text);
  const up=/\b(?:increase|raise)\b/iu.test(text);
  const replacement=/\bto\s*(?:₹|inr|rs\.?)?\s*\d/iu.test(text);
  const relative=/\bby\s*(?:₹|inr|rs\.?)?\s*\d/iu.test(text);
  const minus=/\b(?:subtract|less|fewer|ghata\w*)\b|\bkam\s+(?:kar\w*|rakho)\b|घटा|कम (?:कर|रख)/iu.test(text);
  const plus=add.test(text)&&!up||/\bbadha\w*\b|बढ़ा/iu.test(text);
  const ambiguous=(down||up)&&(replacement===relative||minus||plus)||down&&up||minus&&plus;
  return {decrement:minus||down&&relative,increment:plus||up&&relative,ambiguous,relative:up||down||minus||plus};
}
const unsafe=/\b(?:remind\w*|alarm|send|call|book|order|purchase|pay|transfer|delete|save|message|timer|schedule a|negative|minus|not|don't|never|mat)\b|भेज|फ़ोन|भुगतान|मत |नहीं |अलार्म|रिमाइंडर|बुक कर/iu;
const amount=/₹\s*|(?:\b(?:rs\.?|inr|rupees?|rupay\w*|minutes?|mins?|minute|minat)\b|रुप[यए]\S*|मिनट)/iu;
const numeral=/(?<![\p{L}\p{N}])(?:\d+(?:\.\d+)?|one|ek|एक)(?![\p{L}\p{N}])/giu;
const norm=(s:string)=>s.normalize('NFC').toLowerCase().replace(/[०-९]/gu,c=>String(c.charCodeAt(0)-2406));
const unitOf=(s:string):Unit=>/min|मिनट/iu.test(s)?'minutes':'rupees';
const words=(s:string)=>norm(s).match(/[\p{L}\p{M}]+/gu)??[];
const stop=/^(?:of|the|a|an|for|to|and|in|per|on|i|we|is|it|my|out|from|have|left|rest|remaining|with|if|can|will|are|get|time|then|only|take|how|much|many|what|across|among|between|ka|ki|ke|ko|liye|mein|me|ke|hai|hain|se|kar|do|aur|का|की|के|को|में|और|है|हैं|लिए|कर|दो|से|तो|मुझे|कितने|कितना|समय)$/iu;
function label(text:string){
  return words(text).find(w=>w.length>=2&&w.length<=36&&!stop.test(w)&&!amount.test(w)&&!split.test(w)&&
    !change.test(w)&&!total.test(w)&&!reserve.test(w))??'';
}
function refers(text:string,key:string){
  return !!key&&words(text).some(w=>w===key||w+'s'===key||w===key+'s');
}
export function perShare(a:Allocation){
  const [t,r,n]=[a.total.value,a.reserved.value,a.count.value];
  if(!Number.isSafeInteger(n)||n<1||n>100000||![t,r].every(q=>Number.isFinite(q)&&q>=0&&q<=1e8&&Math.round(q*100)/100===q)||r>t||t===0)return;
  const remaining=Math.round(t*100)-Math.round(r*100);
  if(remaining%n!==0)return;
  const each=remaining/n;
  if(each*n+Math.round(r*100)!==Math.round(t*100))return;
  return each/100;
}
export function restoreAllocation(value:unknown,now=Date.now()):Allocation|undefined{
  const a=value as Allocation;
  const valid=(x:unknown)=>typeof x==='string'&&/^[\p{L}\p{M}]{0,36}$/u.test(x);
  if(!a||!['minutes','rupees'].includes(a.unit)||!Number.isSafeInteger(a.revision)||a.revision<1||
      !Number.isSafeInteger(a.checked)||a.checked<=0||a.checked>now||now-a.checked>=900000||
      !roles.every(k=>a[k]&&Number.isSafeInteger(a[k].turn)&&a[k].turn>=1&&a[k].turn<=a.revision)||
      !roles.some(k=>a[k].turn===a.revision)||!valid(a.item)||!valid(a.purpose)||perShare(a)===undefined)return;
  return a;
}
// Admit only explicit quantities from this turn. The decoder assigns roles,
// never amounts. Corrections replace one operand and keep the other sources.
export function allocationPlan(input:string,stored?:Allocation,proposed=false):Plan|undefined{
  if(input.length>600)return;
  const text=spokenQuantity(norm(input));
  if(/\b(?:hypothetically|imagine|suppose|what if|if i|if we|agar|maan lo)\b|अगर|यदि|मान लो/iu.test(text))return;
  if(text.length>600||unsafe.test(text)||outboundLimits(text)||quotedRequest(text)||
      /[-+]\s*\d|[0-9][,:/][0-9]|%|[$€£]|\b(?:hours?|days?|seconds?|double|half|quarter|thirds?|times)\b|घंट|सेकंड|\b(?:ghant\w*|hrs?|hundred|thousand|million|lakh|hazaar|sau)\b|सौ|हज़?ार/iu.test(text))return;
  const prior=restoreAllocation(stored);
  const delta=adjustment(text);
  const hits=[...text.matchAll(numeral)];
  if(!hits.length)return;
  const values=hits.map((m,i)=>{
    const start=m.index!,tail=text.slice(start+m[0].length,hits[i+1]?.index);
    const marker=tail.match(/^\s*(?:(?:total|कुल|kul)\s+)?(minutes?|mins?|minat|मिनट|rupees?|rupay\w*|रुपये?|रुपए)(?![\p{L}\p{M}])/iu)?.[1]??
      text.slice(0,start).match(/(?:₹|\b(?:inr|rs\.?))\s*$/iu)?.[0];
    return {value:Number.isNaN(Number(m[0]))?1:Number(m[0]),unit:marker?unitOf(marker):undefined,tail,start};
  });
  const unit=values.find(v=>v.unit)?.unit;
  function roleHints(part:string):Role[]{
    if(!prior)return [];
    const item=refers(part,prior.item),purpose=refers(part,prior.purpose);
    return [...(total.test(part)?['total' as const]:[]),
      ...(purpose||reserve.test(part)&&!item&&!total.test(part)?['reserved' as const]:[]),
      ...(item?['count' as const]:[])];
  }
  if(prior&&values.length===2&&!split.test(text)&&(change.test(text)||proposed||
      roleHints(text).length===2&&!unit)){
    const correction=pairedChange(text,values,prior,roleHints);
    if(correction){
      // Do not guess which operand a relative adjustment applies to in
      // a compound edit. Request clarification without mutating either.
      return {text,prior,unit:prior.unit,values:correction.values,
        roles:delta.relative?[]:correction.roles,increment:false,requiresProposal:proposed||!change.test(text)};
    }
  }
  if(values.length>=2){
    if(!unit||proposed&&values.length!==3||delta.decrement||delta.ambiguous)return;
    // An implied division is only a candidate. It requires a positive
    // semantic decision, even with one possible ordering of the operands.
    // A compact ledger needs an explicit total, a named deduction and
    // a counted group. Don't reinterpret three unrelated numbers.
    const ledger=values.length===3&&total.test(text)&&!!values[0].unit&&
      /[,;।]\s*[\p{L}\p{M}]+\s*$/u.test(text.slice(0,values[1].start))&&
      /^\s*(?:and|aur|और)\s*$/iu.test(values[1].tail)&&!!label(values[2].tail);
    const requiresProposal=!split.test(text)&&!ledger;
    if(!proposed&&requiresProposal&&(values.length!==3||!/(?:[?？]|\b(?:left|remaining|rest|among|across|between|baaki|bacha\w*|kitn\w*)\b|कितन|बाकी|बच)/iu.test(text)))return;
    const fixed=values.map((value,i)=>{
      if(ledger)return roles[i];
      if(!value.unit&&/\b(?:among|across|between|amongst|over|into)\s*$/iu.test(text.slice(0,value.start)))return 'count';
      const left=text.slice(i?values[i-1].start+1:0,value.start).split(/[,;।.!?]/u).at(-1)??'';
      const context=left.split(/\s+/u).filter(Boolean).slice(-3).join(' ');
      const marker=value.tail.trim().replace(/^(?:minutes?|mins?|rupees?|minat|मिनट|रुपये?)\s*/iu,'').split(/[,;।.!?]/u)[0].trim().split(/\s+/u)[0];
      if(total.test(marker)||total.test(context)&&!reserve.test(context))return 'total';
      // An imperative directly before the next measured amount
      // governs that amount. A postposition or sentence break instead
      // leaves the predicate attached to the current amount.
      const next=values[i+1];
      const governsNext=next?.unit&&reserve.test(marker)&&
        value.tail.trim().endsWith(marker)&&!/[,.!?;।]/u.test(value.tail);
      if(reserve.test(context)||reserve.test(marker)&&!governsNext)return 'reserved';
    });
    const choices:Role[][]=[];
    if(values.length===3&&!values.some(v=>v.unit&&v.unit!==unit)){
      for(const c of [0,1,2]){
        if(values[c].unit||fixed.some((role,i)=>role==='count'&&i!==c))continue;
        for(const t of [0,1,2]){
          if(t===c)continue;
          const r=3-t-c;
          if(values[t].value<values[r].value||fixed[t]==='reserved'||fixed[r]==='total')continue;
          choices.push(values.map((_,i)=>i===c?'count':i===t?'total':'reserved'));
        }
      }
    }
    return {text,values,unit,roles:choices,increment:false,requiresProposal};
  }
  if(!prior)return;
  const item=refers(text,prior.item),purpose=refers(text,prior.purpose);
  // Translated role names cannot be matched by spelling. Only a compact,
  // explicit scalar edit with a single new noun may ask the local model
  // to link it to an existing role. No candidate from questions or prose.
  if(!item&&!purpose&&change.test(text)&&!total.test(text)&&!delta.relative&&
      !/[?？]/u.test(text)&&!split.test(text)&&(!unit||unit===prior.unit)){
    const names=words(text).filter(w=>!stop.test(w)&&!change.test(w)&&!amount.test(w)&&!reserve.test(w)&&
      !/^(?:that|this|it|now|instead|only|actually|तो|वही|इतना)$/u.test(w));
    const name=names[0];
    if(names.length===1&&name.length>=2&&name.length<=36&&words(text).length<=9){
      const specific=/\bfor\b|\bke liye\b|के लिए/iu.test(text)||reserve.test(text);
      const role=specific?'reserved':'count';
      const earlier=specific?prior.purpose:prior.item;
      const hindi=(word:string)=>/[\p{Script=Devanagari}]/u.test(word);
      if(earlier&&hindi(name)!==hindi(earlier)&&(!unit||specific))
        return {text,values,prior,unit:prior.unit,roles:[[role]],increment:false,requiresProposal:true,crossScript:name};
    }
  }
  const scopedTotal=total.test(text)&&unit===prior.unit&&!/[?？]/u.test(text)&&words(text).every(w=>
    stop.test(w)||total.test(w)||amount.test(w)||change.test(w)||/^(?:समय|घटाओ|बढ़ाओ)$/u.test(w));
  if(!item&&!purpose&&!scopedTotal&&!((change.test(text)||delta.relative||proposed)&&(total.test(text)||reserve.test(text)||split.test(text))))return;
  if(!change.test(text)&&!reserve.test(text)&&!total.test(text)&&!unit&&text.length>60)return;
  // A new question about the same noun is not an edit to the budget.
  if(!change.test(text)&&!reserve.test(text)&&!total.test(text)&&
      (/[?？]|\b(?:why|where|when|who|which|did|explain|read|summarize|describe|kyun|kaise)\b|क्यों|कैसे|कौन|पढ़/iu.test(text)))return;
  const hints=roleHints(text);
  const valid=!delta.ambiguous&&(unit===undefined||unit===prior.unit)&&
    !(delta.relative&&total.test(text)&&!scopedTotal&&!change.test(text)&&!proposed&& !/\bby\b/iu.test(text));
  return {text,values,prior,unit:prior.unit,roles:valid&&hints.length===1&&!(unit&&item)?[hints]:[],increment:delta.increment,decrement:delta.decrement,requiresProposal:proposed};
}
export function allocationPrompt(plan:Plan){
  const options=plan.roles.map(row=>row.join(','));
  const prior=plan.prior;
  const facts=plan.values.map(v=>({number:v.value,unit:v.unit??'unspecified'}));
  const context=prior&&{total:prior.total.value,reserved:prior.reserved.value,reservedFor:prior.purpose,
    count:prior.count.value,sharedBetween:prior.item,unit:prior.unit};
  const messages=[{role:'system' as const,content:[
    'Determine whether the speaker wants equal allocation of the remainder or a revision to that calculation. If unrelated, narrative or unequal, choose unclear. Otherwise identify each NEW number. Never calculate.',
    'total = starting amount, reserved = amount set aside, count = how many shares.',
    plan.crossScript?'Check the new noun against the old role in its original language. The reserved role must mean the same purpose as reservedFor. The count role must mean the same group as sharedBetween. Reject different subjects or uncertain translations with unclear.':
    prior?'This is a follow-up. Match only newQuantities to existing roles in order, even if the language switched. Values being replaced are not new quantities.':
      'Return the roles in order of appearance. A currency sign denotes money, not a count.',
    'Select a compatible mapping if the text supports it. Use unclear only for conflicting, missing or unrelated information. /no_think',
  ].join(' ')},{role:'user' as const,content:JSON.stringify({context,request:plan.text,newLabel:plan.crossScript,newQuantities:facts,compatibleMappings:options})}];
  return {messages,format:{type:'object',properties:{roles:{type:'string',enum:[...options,'unclear']}},required:['roles'],additionalProperties:false}};
}
export function applyAllocation(plan:Plan,selected?:string,now=Date.now()):AllocationFact|undefined{
  const mapping=selected===undefined&&!plan.requiresProposal&&plan.roles.length===1?plan.roles[0]:plan.roles.find(row=>row.join(',')===selected);
  if(!mapping||plan.prior&&!restoreAllocation(plan.prior,now))return;
  const revision=(plan.prior?.revision??0)+1;
  const record:Allocation=plan.prior?{...plan.prior,revision,checked:now}:
    {unit:plan.unit,revision,checked:now,item:'',purpose:'',total:{turn:0,value:0},reserved:{turn:0,value:0},count:{turn:0,value:0}};
  if(mapping.length!==plan.values.length||new Set(mapping).size!==mapping.length)return;
  for(const [i,role] of mapping.entries()){
    const source=plan.values[i];
    const value=reviseOperand(record[role].value,source.value,plan.increment,plan.decrement);
    if(value===undefined)return;
    record[role]={turn:revision,value};
    if(plan.prior||role==='total')continue;
    const before=plan.text.slice(0,source.start).split(/[,;।.!?]/u).at(-1)??'';
    const after=source.tail.split(/[,;।.!?]/u)[0];
    const following=after.split(/\s+(?:and|aur|और)\s+/iu)[0];
    const named=label(following)||label(words(before).reverse().join(' '));
    if(role==='count')record.item=named;else record.purpose=named;
  }
  if(!restoreAllocation(record,now))return;
  return {kind:'allocation',record,each:perShare(record)!};
}
