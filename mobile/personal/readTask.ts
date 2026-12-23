import {parallelReads} from './parallelReads.ts';
import {readTools,type ReadTool} from './devicePlan.ts';

export type ReadTask={steps:ReadTool[];results:Partial<Record<ReadTool,string>>;errors:Partial<Record<ReadTool,string>>;cancelled:boolean;meeting?:string;clockAt?:number};
// Keep historical clock readings distinguishable from a live answer in
// the briefing, after a restart and when explicitly saved to a note.
export function readLabel(task:ReadTask,tool:ReadTool){
  if(tool!=='clock'||!task.results.clock)return readTools[tool];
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
  for(const step of task.steps){
    if(Object.prototype.hasOwnProperty.call(task.results,step)&&!hasContent(task.results[step])){
      delete task.results[step];
      task.errors[step]||='No result received.';
    }
  }
  return task;
}
export function taskPending(task:ReadTask){
  return !task.cancelled&&(!task.steps.length||task.steps.some(step=>!hasContent(task.results[step])));
}
export async function executeReads(task:ReadTask,options:{
  save:(task:ReadTask)=>Promise<void>;cancelled:()=>boolean;
  only?:ReadTool;workers?:number;
  read:(step:ReadTool)=>Promise<string>;progress:(step:ReadTool,index:number)=>void;
}){
  const stopped=()=>task.cancelled||options.cancelled();
  restoreReads(task);
  const jobs=task.steps.filter(step=>(!options.only||options.only===step)&&task.results[step]===undefined);
  // The model can order sources, but cannot add tools or authorize writes.
  // Serialize access to calendar UI and the active message selection separately.
  const lanes:Partial<Record<ReadTool,string>>={
    nextMeeting:'calendar',todayAgenda:'calendar',tomorrowAgenda:'calendar',
    inbox:'messages',whatsapp:'messages',commitments:'facts',preferences:'facts',
  };
  let saves=Promise.resolve();
  const save=()=>{
    const snapshot={...task,steps:[...task.steps],results:{...task.results},errors:{...task.errors}};
    // Never let a pending snapshot from before cancellation revive this task.
    saves=saves.then(()=>stopped()?undefined:options.save(snapshot));
    return saves;
  };
  await parallelReads(jobs,{
    workers:options.workers??3,stopped,lane:step=>lanes[step],
    run:async step=>{
      options.progress(step,task.steps.indexOf(step));
      if(stopped())return;
      try{
        const result=await options.read(step);
        if(stopped())return;
        if(!hasContent(result))throw Error('No result received.');
        const clean=result.trim();
        task.results[step]=clean.length>8000?clean.slice(0,8000)+'\n(Preview shortened.)':result;
        delete task.errors[step];
      }catch(error){
        if(stopped())return;
        task.errors[step]=error instanceof Error?error.message:'This source is unavailable.';
      }
      await save();
    }
  });
  if(options.cancelled()){task.cancelled=true;await options.save(task);}
  return task;
}
