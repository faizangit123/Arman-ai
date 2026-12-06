import {readTools,type ReadTool} from './devicePlan.ts';

export type ReadTask={steps:ReadTool[];results:Partial<Record<ReadTool,string>>;errors:Partial<Record<ReadTool,string>>;cancelled:boolean;meeting?:string};
export function newReadTask(steps:ReadTool[]):ReadTask{
  if(steps.length<2 || steps.length>Object.keys(readTools).length || new Set(steps).size!==steps.length ||
    !steps.every(step=>Object.prototype.hasOwnProperty.call(readTools,step)))throw Error('Invalid phone task.');
  return {steps:[...steps],results:{},errors:{},cancelled:false};
}
export function taskPending(task:ReadTask){return !task.cancelled && task.steps.some(step=>task.results[step]===undefined);}
export async function executeReads(task:ReadTask,options:{
  save:(task:ReadTask)=>Promise<void>;cancelled:()=>boolean;
  only?:ReadTool;
  read:(step:ReadTool)=>Promise<string>;progress:(step:ReadTool,index:number)=>void;
}){
  for(const [i,step] of task.steps.entries()){
    if(task.cancelled || options.cancelled())break;
    if(options.only && options.only!==step)continue;
    if(task.results[step]!==undefined)continue;
    options.progress(step,i);
    try{
      const result=await options.read(step);
      if(options.cancelled())break;
      task.results[step]=result.length>8000?result.slice(0,8000)+'\n(Preview shortened.)':result;
      delete task.errors[step];
    }catch(error){
      if(options.cancelled())break;
      task.errors[step]=error instanceof Error?error.message:'This source is unavailable.';
    }
    await options.save(task);
  }
  if(options.cancelled()){task.cancelled=true;await options.save(task);}
  return task;
}
