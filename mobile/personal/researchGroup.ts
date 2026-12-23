import {discussionOnly,excludedLookup} from './meaning.ts';
import {briefingField,type ReadTool} from './devicePlan.ts';
import {parallelReads,type ReadMetrics} from './parallelReads.ts';
import {normalizeRequest} from './searchReview.ts';
import {webTurn,restoreWeb,staleWeb,type WebQuery,type WebReport} from './webResearch.ts';

export type ResearchItem={query:WebQuery;report?:WebReport};
export type ResearchGroup={rows:ResearchItem[];selected:number};
export const maxQuestions=100;
const unsafe=/\b(?:unless|if|never|except|don't|don’t|do not|only if|without|instead|nahi|mat|instead of|cancel|stop|forward|text|send|email|whatsapp|save|delete|buy|pay|order|open|schedule|remind|book|set|download|upload|call)\b/i;
const dependent=/\b(?:it|its|those|them|these|that one|the first|the second|previous|former|latter|this one|iska|uska|unke|inki|unki)\b/i;
const separate=/(?:[;?\n।]+[ \t]*(?:(?:and|also|aur|और)\s+)?|\s*,?\s+(?:and(?: also)?|also|aur|और)\s+(?=(?:who|what|when|where|why|how|which|explain|research|compare|look up|tell me about|kya|kaise|kab|kaun)\s)|,\s+(?=(?:who|what|where|which|why|when|how)\s))/i;

// Split independent public questions only. Never send the entire prompt or
// invent a search from an unrecognized clause or a reference to another result.
export function researchGroup(input:string,mixed=false):ResearchGroup|undefined{
  const text=normalizeRequest(input).replace(/[।]+$/,'');
  if(text.length>4000||/["“”]/.test(text)||unsafe.test(text))return;
  const questions=text.replace(/(\b(?:hai|hain|hota hai|hote hain)|है|हैं)\s+(?:aur|और|and)\s+(?=[^;?।\n]{1,100}(?:\b(?:kya|kyun|kaise|kab|kaun)\b|क्या|कौन|कब|कैसे))/gi,'$1; ');
  const parts=questions.split(separate).map(s=>s.trim()).filter(Boolean);
  if(parts.length<2||parts.length>maxQuestions)return;
  const rows:ResearchItem[]=[];
  const seen=new Set<string>();
  for(const part of parts){
    if(dependent.test(part)||/\b(?:my|mera|meri|mere|apni|password|otp|upi|notes|reminders|calendar|contacts|inbox)\b/i.test(part))return;
    const turn=webTurn(part);
    if(turn?.kind!=='lookup')return;
    const key=turn.query.terms.toLowerCase();
    if(!seen.has(key)){
      seen.add(key);
      rows.push({query:{...turn.query,mixed:mixed||turn.query.mixed}});
    }
  }
  return rows.length?{rows,selected:0}:undefined;
}

// A mixed turn is accepted only if every clause can run independently.
// Do not send planner input, private results, or unknown trailing commands.
export function mixedReads(input:string,mixed=false){
  const text=normalizeRequest(input).replace(/[?।.!]+$/u,'');
  if(/(?:^|\s)(?:अगर|यदि|तब|उसके बाद|फिर|मत|नहीं|ना|भेजो|भेजना|खोलो|सहेजो|लगाओ|जिसमें|उसे|उसकी|उसका|उसके|इसके|इनका|इसका|इसे)(?=\s|$)/u.test(text))return;
  if(text.length>4000||unsafe.test(text)||/["“”]|(?:\bthen\b|\bafter\b|\bbefore\b|\buske baad\b|\bphir\b)/i.test(text))return;
  const parts=text.split(/\s*(?:[;?\n।]+|,)\s*(?:(?:and|aur|और|plus)\s+)?|\s+(?:and|aur|और|plus|साथ ही|as well as)\s+/iu)
    .map(part=>part.trim().replace(/^(?:(?:also|could you|would you|can you|please|kindly|जरा|ज़रा|कृपया|साथ में|मुझे|mujhe|zara)\s+)+/iu,'')
      .replace(/^(?:tell me |let me know )(?=(?:what|when|how|why|where|which|who)\s)/iu,'')
      .replace(/\s+(?:too|please|as well|bhi batao|bhi bata do|भी बताओ|भी बता दो|भी बताना)$/iu,''));
  if(parts.length<2||parts.some(part=>!part.trim()))return;
  const local=new Set<ReadTool>(),questions:string[]=[];
  for(const part of parts){
    const field=briefingField(part);
    if(field){
      if(['inbox','whatsapp'].includes(field))return;
      local.add(field);
    }else{
      // Do not turn an unconsumed clause or a private dependency into a public query.
      if(dependent.test(part)||/\b(?:related|above|same|there|uska|iske|inka|wahan)\b|वहाँ|वही|इनके|इनकी/iu.test(part)||
        !/^(?:what(?:'s)?|which|how|when|who|where|why|tell me about|research|explain|look up|define)\s|\b(?:kya|kaise|kaun|kyun|kab)\b|क्या|कैसे|क्यों|कौन|कब/iu.test(part))return;
      questions.push(part);
    }
  }
  if(!local.size||!questions.length||questions.length+local.size>maxQuestions)return;
  const hi=mixed||/\b(?:mera|meri|mere|batao|aur)\b|[\u0900-\u097f]/i.test(text);
  const group=questions.length>1?researchGroup(questions.join('; '),hi):undefined;
  if(group)return {group,phone:[...local]};
  if(questions.length!==1)return;
  const key=webTurn(questions[0]);
  if(key?.kind!=='lookup')return;
  return {phone:[...local],group:{rows:[{query:{...key.query,mixed:hi||key.query.mixed}}],selected:0} as ResearchGroup};
}

// Enumerate boundaries, not generated queries. Even when speech has no
// punctuation, each proposal must account for every word in both spans.
export function proposeReadSpans(input:string,mixed=false){
  const text=normalizeRequest(input).replace(/[?।.!]+$/u,'');
  // Explanatory framing can belong to a public span. Other mentions,
  // hypothetical speech and exclusions remain ineligible for private reads.
  if(excludedLookup(text)||discussionOnly(text.replace(/\bexplain why\b/giu,'explain'))||
      /\b(?:avoid|skip|ignore|suppose|pretend|imagine)\b/iu.test(text))return;
  if(text.length>560||!/[\s,]/u.test(text)||unsafe.test(text)||/["“”]|(?:\b(?:before|then|after|phir|based on|using|from those|according to|offline|private only|share|publish|edit|write|create)\b)|अगर|यदि|फिर|उसके बाद|के आधार|नहीं|मत |भेज|लिख|बनाओ|खोलो|सहेज/iu.test(text))return;
  const local=/\b(?:notes|reminders?|agenda|meeting|calendar|commitments|preferences|time)\b|नोट्स|रिमाइंडर|बैठक|कैलेंडर|समय/iu;
  const publicAsk=/\b(?:what|why|how|where|who|which|when|explain|describe|research|kaise|kyun|kyu|kya|kab|kaun)\b|क्यों|कैसे|क्या|कौन|कब/iu;
  if(!local.test(text)||!publicAsk.test(text))return;
  const strip=(s:string)=>s.trim().replace(/^[,;।?\s]+|[,;।?\s]+$/gu,'')
    .replace(/^(?:(?:and|also|while|whilst|as|at the same time|in parallel|meanwhile|alongside|you|you're|can you|could you|please|aur|saath mein|saath hi|jab|tab|और|साथ ही|जब|तब|ज़रा)\s+)+/iu,'')
    .replace(/^(?:checking|looking at|taking a look at|take a look at|look at|go through|reading|review|reviewing)\s+/iu,'check ')
    .replace(/^explaining\s+/iu,'explain ').replace(/\s+(?:bhi|भी|as well|too|in parallel)$/iu,'');
  const options=new Map<string,NonNullable<ReturnType<typeof mixedReads>>>();
  for(const gap of text.matchAll(/[\s,;।?]+/gu)){
    const left=strip(text.slice(0,gap.index)),right=strip(text.slice(gap.index!+gap[0].length));
    for(const [device,topic,order] of [[left,right,'local'],[right,left,'public']]){
      if(!local.test(device)||!publicAsk.test(topic)||local.test(topic)||dependent.test(topic)||
          /(?:^|\s)(?:while|whilst|alongside|checking|meanwhile|also|saath|साथ|जब|तब|और|and|aur|दिखाओ|दिखा|पढ़ो|चेक|dikhao|dekho|padho|check|show|read)(?=\s|$)/iu.test(topic)||
          /\b(?:same|above|related|mentioned|there|those|their|they|them|that|this|iske|unka|wahi|wahan)\b|वही|उसक|इसक|उसमें|इनक|वहाँ|उनक|यह|वो/iu.test(topic))continue;
      const field=briefingField(device.replace(/\bprivate\s+(?=(?:saved )?notes\b)/iu,'').replace(/निजी\s+(?=नोट्स)/u,''));
      if(!field||field==='inbox'||field==='whatsapp')continue;
      const read=webTurn(topic);
      if(read?.kind!=='lookup')continue;
      const query={...read.query,mixed:mixed||read.query.mixed};
      const key=order+'-'+field;
      const previous=options.get(key);
      if(previous&&previous.group.rows[0].query.terms!==query.terms)return;
      options.set(key,{phone:[field],group:{rows:[{query}],selected:0}});
    }
  }
  if(!options.size)return;
  const choices=Array.from(options,([id,p])=>({id,local:p.phone[0],public:p.group.rows[0].query.terms}));
  const messages=[{role:'system' as const,content:'Choose the ID covering both requested independent reads in order. local- means local first. public- means public first. Reject quoted, hypothetical, incomplete, dependent, private-derived topics or writes with clarify. /no_think'},
    {role:'user' as const,content:JSON.stringify({request:text,choices})}];
  const format={type:'object',properties:{decision:{type:'string',enum:[...options.keys(),'clarify']}},required:['decision'],additionalProperties:false};
  return {request:{messages,format},select:(id?:string)=>id?options.get(id):undefined};
}

// The model can reject a mistaken decomposition but cannot invent a URL,
// source, recipient, read or permission. An unsupported clause blocks dispatch.
export function compoundPrompt(text:string,plan:NonNullable<ReturnType<typeof mixedReads>>){
  const messages=[{role:'system' as const,content:'Verify the proposed read-only plan covers the entire request. Choose independent only when all reads are requested and no result depends on another. Choose clarify for a dependency, a private lookup in public topics, a missing task or an action. /no_think'},
    {role:'user' as const,content:JSON.stringify({request:text,onDevice:plan.phone,publicTopics:plan.group.rows.map(row=>row.query.terms)})}];
  const format={type:'object',properties:{decision:{type:'string',enum:['independent','clarify']}},required:['decision'],additionalProperties:false};
  return {messages,format};
}

export function groupAction(text:string){
  const q=normalizeRequest(text).toLowerCase();
  if(/^(?:retry (?:failed|unfinished) questions|resume (?:my )?research|bache hue sawaal check karo)$/.test(q))return 'retry';
  if(/^(?:list (?:the |my )?questions|research status|kitne sawaal baaki hai)$/.test(q))return 'list';
  if(/^(?:clear research group|forget these questions)$/.test(q))return 'clear';
  const match=/^(?:(?:read|show|answer|repeat) )?(?:question|answer|sawaal|sawal) (?:number )?(\d{1,3}|one|two|three|four|five|six|seven|eight|nine|ten|ek|do|teen)(?: padho| batao)?$/.exec(q);
  if(!match)return;
  const names=['one','two','three','four','five','six','seven','eight','nine','ten'];
  const hi=['ek','do','teen'];
  return /^\d+$/.test(match[1])?Number(match[1])-1:Math.max(names.indexOf(match[1]),hi.indexOf(match[1]));
}

export function restoreGroup(raw:unknown):ResearchGroup|null{
  const data=raw as ResearchGroup|null;
  if(!data||!Array.isArray(data.rows)||!data.rows.length||data.rows.length>maxQuestions||
      !Number.isInteger(data.selected)||data.selected<0||data.selected>=data.rows.length)return null;
  const rows:ResearchItem[]=[];
  for(const row of data.rows){
    if(!row?.query||!restoreWeb({query:row.query,items:[],selected:0,status:[]}))return null;
    const report=restoreWeb(row.report);
    if(row.report&&(!report||report.query.terms!==row.query.terms))return null;
    rows.push({query:row.query,report:report??undefined});
  }
  return {rows,selected:data.selected};
}
export function answered(row:ResearchItem){
  return !!row.report?.items.length&&(!row.report.focusUrl||row.report.items[row.report.selected]?.url===row.report.focusUrl)&&!row.report.cached&&row.report.query.terms===row.query.terms&&!staleWeb(row.report);
}
export function groupProgress(group:ResearchGroup){
  const ready=group.rows.filter(answered),total=group.rows.length;
  const selected=group.rows[group.selected];
  return {ready:ready.length,total,remaining:total-ready.length,
    current:selected&&ready.includes(selected)?selected:ready[0]};
}

export async function runGroup(group:ResearchGroup,options:{
  signal:AbortSignal;
  workers?:number;
  measured?:(summary:ReadMetrics)=>void;
  fetch:(query:WebQuery,previous?:WebReport)=>Promise<WebReport>;
  progress:(done:number,total:number,group:ResearchGroup)=>void;
  save:(group:ResearchGroup)=>Promise<void>;
}){
  const jobs=group.rows.map((row,index)=>({row,index})).filter(({row})=>!answered(row));
  let done=group.rows.length-jobs.length,offline=false;
  const cancelled=()=>options.signal.aborted;
  const snapshot=():ResearchGroup=>({rows:[...group.rows],selected:group.selected});
  await options.save(snapshot());
  let saves=Promise.resolve();
  // A stalled native read must not hold the microphone lock after Stop.
  let release!:()=>void;
  const abort=new Promise<null>(resolve=>{release=()=>resolve(null);});
  options.signal.addEventListener('abort',release);
  try{
  await parallelReads(jobs,{
    workers:options.workers??3,measured:options.measured,stopped:()=>cancelled()||offline,
    run:async({row,index})=>{
      let report:WebReport;
      try{
        const result=await Promise.race([options.fetch(row.query,row.report),abort]);
        if(!result)return;
        report=result;
      }
      catch{
        report=row.report?{...row.report,cached:true}:
          {query:row.query,items:[],selected:0,status:['unavailable']};
      }
      if(cancelled())return;
      // A mismatched target invalidates this branch alone. Do not save its content.
      if(report.query.terms!==row.query.terms)
        report={query:row.query,items:[],selected:0,status:['unavailable']};
      if(report.status.includes('offline'))offline=true;
      group.rows[index]={query:row.query,report};
      done++;
      options.progress(done,group.rows.length,snapshot());
      if(done%5===0){
        const state=snapshot();
        saves=saves.then(()=>options.save(state));
        await saves;
      }
    }
  });
  }finally{options.signal.removeEventListener('abort',release);}
  await saves;
  const first=group.rows.findIndex(answered);
  if(first>=0)group.selected=first;
  await options.save(snapshot());
  return group;
}
