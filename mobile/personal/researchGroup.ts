import {briefingField,type ReadTool} from './devicePlan.ts';
import {parallelReads,type ReadMetrics} from './parallelReads.ts';
import {normalizeRequest} from './searchReview.ts';
import {webTurn,restoreWeb,webAnswer,staleWeb,type WebQuery,type WebReport} from './webResearch.ts';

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
  const text=normalizeRequest(input);
  if(text.length>4000||unsafe.test(text)||/["“”]|(?:\bthen\b|\bafter\b|\bbefore\b|\buske baad\b|\bphir\b)/i.test(text))return;
  const parts=text.split(/\s*(?:[;?\n।]+|,)\s*(?:(?:and|aur|और)\s+)?|\s+(?:and|aur|और)\s+/i);
  if(parts.length<2||parts.some(part=>!part.trim()))return;
  const local=new Set<ReadTool>(),questions:string[]=[];
  for(const part of parts){
    const field=briefingField(part);
    if(field){
      if(['inbox','whatsapp'].includes(field))return;
      local.add(field);
    }else{
      if(dependent.test(part)||! /^(?:what|which|how|when|who|where|why|tell me about|research|explain|look up)\s|(?:kya hai|kaise hota hai|क्या है)$/i.test(part))return;
      questions.push(part);
    }
  }
  if(!local.size||!questions.length||questions.length+local.size>maxQuestions)return;
  const hi=mixed||/\b(?:mera|meri|mere|batao|aur)\b|[\u0900-\u097f]/i.test(text);
  const group=researchGroup(questions.join('; '),hi);
  if(group)return {group,phone:[...local]};
  if(questions.length!==1)return;
  const key=webTurn(questions[0]);
  if(key?.kind!=='lookup')return;
  return {phone:[...local],group:{rows:[{query:{...key.query,mixed:hi||key.query.mixed}}],selected:0} as ResearchGroup};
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
  return !!row.report?.items.length&&!staleWeb(row.report);
}
export function describeGroup(group:ResearchGroup,stopped=false){
  const ready=group.rows.filter(answered).length,total=group.rows.length;
  const remaining=total-ready;
  const hi=group.rows[0].query.mixed;
  const summary=(stopped?(hi?'Rok diya. ':'Stopped. '):'')+
    (hi?total+' mein se '+ready+' sawaalon ke sources mile.': 'I found sources for '+ready+' of '+total+' questions.')+
    (remaining?' '+remaining+(hi?' abhi baaki hain.':' still need checking.'):'');
  const details=group.rows.map(({query,report},i)=>
    (i+1)+'. '+query.terms+' — '+(report?webAnswer(report):'Not checked yet.'));
  const first=group.rows.findIndex(answered);
  const concise=total>3||details.join(' ').length>900;
  const tip=concise?(hi?' Baaki jawab ke liye sawaal ka number chuno.':' Say “read question two” or choose a question.'):'';
  const retry=remaining?' Say “resume research” to retry the unfinished questions.':'';
  const speech=concise?(first>=0?details[first]:''):details.join(' ');
  return {summary,body:[summary,...details.slice(0,6),tip+retry].filter(Boolean).join('\n\n'),
    speech:[summary,speech,tip+retry].filter(Boolean).join(' ')};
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
      if(report.query.terms!==row.query.terms)throw Error('Unexpected research result.');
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
