import {parallelReads,type ReadMetrics} from './parallelReads.ts';
import {readTools,type ReadTool} from './devicePlan.ts';

export type ReadReceipt={tool:ReadTool;task:string;revision:number;checked:number;count:number;account?:string};
export type ReadResult={tool:ReadTool;checked:number;count:number;preview:string;account?:string};
export type ReadTask={scope?:string;revision?:number;receipts?:Partial<Record<ReadTool,ReadReceipt>>;steps:ReadTool[];results:Partial<Record<ReadTool,string>>;errors:Partial<Record<ReadTool,string>>;cancelled:boolean;meeting?:string;clockAt?:number};
let sequence=0;
export function beginBriefing(task:ReadTask,now=Date.now()){
  // Only an explicit retry can refresh old observations. Never convert an
  // archived answer to a fresh read by advancing the task revision.
  if(task.scope)for(const step of task.steps){
    const entry=receiptFor(task,step,now);
    if(!entry||now-entry.checked<(step==='clock'?30000:900000))continue;
    dropReceipt(task,step);
  }
  if(!task.scope)task.scope=Date.now().toString(36)+'-'+(++sequence).toString(36);
  task.revision=(task.revision??0)+1;
  task.receipts??={};
  return task;
}
export function receiptFor(task:ReadTask,tool:ReadTool,now=Date.now()){
  const entry=task.receipts?.[tool];
  if(!task.scope||!task.steps.includes(tool)||!entry||entry.task!==task.scope||entry.tool!==tool||
      !Number.isSafeInteger(entry.revision)||entry.revision<1||!Number.isSafeInteger(task.revision)||
      entry.revision>task.revision!||!Number.isSafeInteger(entry.checked)||entry.checked<=0||entry.checked>now||
      !Number.isSafeInteger(entry.count)||entry.count<0||!hasContent(task.results[tool])||task.errors[tool])return;
  if(tool==='clock'){
    const when=new Date(entry.checked);
    const value=[when.getHours(),when.getMinutes(),when.getSeconds()].map(n=>String(n).padStart(2,'0')).join(':');
    if(task.clockAt!==entry.checked||entry.count!==1||task.results.clock!==value)return;
  }
  return entry;
}
export function dropReceipt(task:ReadTask,step:ReadTool){
  delete task.receipts?.[step];
  delete task.results[step];
  if(step==='clock')delete task.clockAt;
  task.errors[step]='Refresh required';
}
export function verifiedReads(task:ReadTask){
  return task.steps.filter(tool=>!!receiptFor(task,tool));
}
// Keep historical clock readings distinguishable from a live answer in
// the briefing, after a restart and when explicitly saved to a note.
export function readLabel(task:ReadTask,tool:ReadTool){
  if(tool!=='clock'||!task.results.clock){
    const proof=receiptFor(task,tool);
    return readTools[tool]+(proof?' · '+new Date(proof.checked).toLocaleString('en-IN'):
      task.results[tool]?' · Earlier preview':'');
  }
  const at=task.clockAt;
  return readTools.clock+' · '+(at&&Number.isSafeInteger(at)&&at>0&&at<=Date.now()?
    new Date(at).toLocaleString('en-IN'):'Earlier reading');
}
export function newReadTask(steps:ReadTool[],pairedWithResearch=false):ReadTask{
  if(steps.length<(pairedWithResearch?1:2) || steps.length>Object.keys(readTools).length || new Set(steps).size!==steps.length ||
    !steps.every(step=>Object.prototype.hasOwnProperty.call(readTools,step)))throw Error('Invalid phone task.');
  return {steps:[...steps],results:{},errors:{},cancelled:false};
}
// Empty content is not evidence. Adapters return an explicit empty-state
// description when they actually checked a source and found zero items.
function hasContent(value:unknown):value is string{
  return typeof value==='string'&&value.trim().length>0;
}
export function restoreReads(task:ReadTask){
  if(!Array.isArray(task.steps)||!task.steps.length||new Set(task.steps).size!==task.steps.length||
      !task.steps.every(key=>Object.hasOwn(readTools,key))||!task.results||!task.errors||
      typeof task.cancelled!=='boolean')throw Error('Invalid briefing');
  if(task.scope&&(!/^[0-9a-z]+-[0-9a-z]+$/.test(task.scope)||!Number.isSafeInteger(task.revision)||
      task.revision!<1||!task.receipts))throw Error('Invalid briefing scope');
  for(const step of task.steps){
    if(Object.prototype.hasOwnProperty.call(task.results,step)&&!hasContent(task.results[step])){
      delete task.results[step];
      task.errors[step]||='No result received.';
    }
  }
  return task;
}
export function taskPending(task:ReadTask){
  return !task.cancelled&&(!task.steps.length||task.steps.some(step=>task.scope?!receiptFor(task,step):!hasContent(task.results[step])));
}
export async function executeReads(task:ReadTask,options:{
  save:(task:ReadTask)=>Promise<void>;cancelled:()=>boolean;
  only?:ReadTool;workers?:number;signal?:AbortSignal;measured?:(summary:ReadMetrics)=>void;
  read:(step:ReadTool)=>Promise<string|ReadResult>;progress:(step:ReadTool,index:number)=>void;
}){
  const {scope,revision}=task;
  const stopped=()=>task.cancelled||!!options.signal?.aborted||options.cancelled()||scope!==task.scope||revision!==task.revision;
  restoreReads(task);
  const jobs=task.steps.filter(step=>(!options.only||options.only===step)&&(!task.scope?task.results[step]===undefined:!receiptFor(task,step)));
  // The model can order sources, but cannot add tools or authorize writes.
  // Serialize access to calendar UI and the active message selection separately.
  const lanes:Partial<Record<ReadTool,string>>={
    nextMeeting:'calendar',todayAgenda:'calendar',tomorrowAgenda:'calendar',
    inbox:'messages',whatsapp:'messages',commitments:'facts',preferences:'facts',
  };
  let saves=Promise.resolve();
  const save=()=>{
    const snapshot={...task,...scope&&{receipts:{...task.receipts}},steps:[...task.steps],results:{...task.results},errors:{...task.errors}};
    // Never let a pending snapshot from before cancellation revive this task.
    saves=saves.then(()=>stopped()?undefined:options.save(snapshot));
    return saves;
  };
  // Android can keep a read pending after the foreground turn is gone.
  // Release the scheduler while the adapter's revision guard suppresses late UI.
  let release!:()=>void;
  const abort=new Promise<null>(resolve=>{release=()=>resolve(null);});
  options.signal?.addEventListener('abort',release);
  try{
  await parallelReads(jobs,{
    workers:options.workers??3,stopped,lane:step=>lanes[step],measured:options.measured,
    run:async step=>{
      options.progress(step,task.steps.indexOf(step));
      if(stopped())return;
      try{
        const start=Date.now();
        const response=await Promise.race([options.read(step),abort]);
        if(stopped())return;
        if(response==null)throw Error('Missing source receipt.');
        const result=typeof response==='string'?response:response.preview;
        if(scope){
          if(typeof response==='string'||response.tool!==step||!revision||!task.receipts||
            !Number.isSafeInteger(response.count)||response.count<0||!Number.isSafeInteger(response.checked)||
            response.checked<start||response.checked>Date.now()||!hasContent(result))throw Error('Missing source receipt.');
          task.receipts[step]={task:scope,revision,tool:step,count:response.count,checked:response.checked,
            ...(step==='inbox'&&response.account?{account:response.account}:{})};
          if(step==='clock')task.clockAt=response.checked;
        }
        if(!hasContent(result))throw Error('No result received.');
        const clean=result.trim();
        task.results[step]=clean.length>8000?clean.slice(0,8000)+'\n(Preview shortened.)':result;
        delete task.errors[step];
        if(scope&&!receiptFor(task,step))throw Error('Inconsistent source receipt.');
      }catch(error){
        if(stopped())return;
        if(scope){
          delete task.receipts?.[step];
          delete task.results[step];
        }
        task.errors[step]=error instanceof Error?error.message:'This source is unavailable.';
      }
      await save();
    }
  });
  }finally{options.signal?.removeEventListener('abort',release);}
  if(scope===task.scope&&revision===task.revision&&(options.cancelled()||options.signal?.aborted)){task.cancelled=true;await options.save(task);}
  return task;
}
