import {readTools,type ReadTool} from './devicePlan.ts';
import {receiptFor,type ReadTask} from './readTask.ts';
import {recentClock,type Observation} from './semanticReply.ts';

export type BriefingScope={task:string;revision:number;steps:ReadTool[]};
export function briefingScope(task:ReadTask):BriefingScope{
  if(!task.scope||!task.revision)throw Error('Unscoped briefing');
  return {task:task.scope,revision:task.revision,steps:[...task.steps]};
}
// Do not read back private preview text as generated speech. A successful
// empty result is count zero. Missing results never acquire a count.
export function briefingFacts(task:ReadTask|null,binding:BriefingScope|undefined,now=Date.now()):Observation[]{
  if(!binding||!task||task.cancelled||task.scope!==binding.task||task.revision!==binding.revision||
      task.steps.length!==binding.steps.length||!binding.steps.every((step,i)=>task.steps[i]===step))
    return [{kind:'failure',task:'Phone checks',state:'unverified'}];
  const current:Observation[]=[],pending:ReadTool[]=[];
  for(const step of binding.steps){
    const result=receiptFor(task,step,now);
    if(!result||now-result.checked>=900000){pending.push(step);continue;}
    if(step==='clock'){
      const clock=recentClock(task.results.clock,result.checked,now);
      if(clock)current.unshift(clock);else pending.push(step);
      continue;
    }
    if(step==='notes'||step==='reminders'||step==='inbox'||step==='whatsapp'||step==='commitments'||step==='preferences'){
      const scope=step==='whatsapp'?'WhatsApp':step;
      current.push({kind:'summaryCount',scope,count:result.count,checked:result.checked});
    }else current.push({kind:'status',task:readTools[step],state:result.count?'events available':'no events',checked:result.checked});
  }
  if(pending.length)current.push({kind:'failure',task:pending.map(key=>readTools[key]).join(' + '),state:'unverified'});
  return current;
}
