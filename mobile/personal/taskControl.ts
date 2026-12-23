import {stateOf,sources,taskOnHold,hasStepResult,type Goal} from './goalPlan.ts';

export type TaskCommand={action:'status'|'cancel'|'resume'|'prioritize'|'normal'|'pause'|'limit'|'unlimit';minutes?:number;id?:string;number?:number;name?:string;hi:boolean};
const numbers=['zero','one','two','three','four','five','six','seven','eight','nine','ten'];
const hindi=['shunya','ek','do','teen','chaar','paanch','chhe','saat','aath','nau','das'];
function spokenNumber(token:string){
  return /^\d{1,8}$/.test(token)?Number(token):Math.max(numbers.indexOf(token),hindi.indexOf(token));
}
export function taskCommand(input:string):TaskCommand|undefined{
  const q=input.trim().toLowerCase().replace(/[?.!।]+$/,'').replace(/^(?:hey )?arman[, ]+/,'').replace(/^please /,'').replace(/\s+/g,' ');
  const limit=/^(?:give (?:task|goal) (\w+) (\w+) minutes?|(?:task|kaam) (\w+) ko (\w+) minute do)$/.exec(q);
  if(limit){
    const number=spokenNumber(limit[1]||limit[3]),minutes=spokenNumber(limit[2]||limit[4]);
    if(Number.isSafeInteger(number)&&number>0&&minutes>=1&&minutes<=1440)
      return {action:'limit',number,minutes,hi:!!limit[3]};
    return;
  }
  const english=/^(status of|check|cancel|stop|pause|resume|retry|prioritize|deprioritize|remove time limit for) (?:the )?(?:task|goal) (?:number )?(.+)$/.exec(q);
  const hi=/^(?:kaam|task) (?:number )?([^ ]+) (ka status(?: batao)?|rok do|pause karo|cancel karo|phir se karo|pehle karo)$/.exec(q);
  const op=english?.[1]??hi?.[2],target=english?.[2]??hi?.[1];
  if(!op||!target)return;
  const action=op.startsWith('pause')?'pause':op.startsWith('remove')?'unlimit':/^(?:cancel|stop|rok)/.test(op)?'cancel':/^(?:resume|retry|phir)/.test(op)?'resume':
    /^(?:prioritize|pehle)/.test(op)?'prioritize':op==='deprioritize'?'normal':'status';
  if(/^called .{2,100}$/.test(target))return {action,name:target.slice(7),hi:false};
  const number=spokenNumber(target);
  if(number>0)return {action,number,hi:!!hi};
}

export function targetGoal(rows:Goal[],command:TaskCommand){
  const matches=rows.filter(row=>command.id!==undefined?row.id===command.id:command.number!==undefined?row.number===command.number:
    !!command.name&&row.request.trim().toLowerCase().replace(/\s+/g,' ')===command.name);
  return matches.length===1?matches[0]:undefined;
}
export function taskLabel(goal:Goal){
  return goal.number?'Task '+goal.number+(goal.priority==='high'?' · High priority':''):'Saved task';
}
export function readOnlyGoal(goal:Goal){
  return !goal.program&&!goal.meetingAlerts&&!goal.draft&&goal.nodes.every(n=>
    Object.prototype.hasOwnProperty.call(sources,n.tool)||n.tool==='slot'||n.tool==='brief');
}
export function taskSnapshot(goal:Goal){
  const done=goal.nodes.filter(hasStepResult).length;
  const state=stateOf(goal);
  const status=state==='In progress'?(goal.nodes.some(n=>n.state==='running')?'Running':'Queued'):
    state==='Cancelled'?'Stopped':state==='Completed'?'Finished':state==='Completed with omissions'?'Finished with omissions':state;
  const deadline=goal.deadline&&!taskOnHold(goal)&&!goal.cancelled&&!state.startsWith('Completed')?
    new Date(goal.deadline).toLocaleString():undefined;
  return {task:goal.number?'Task '+goal.number:'Saved task',state:status,done,total:goal.nodes.length,
    priority:goal.priority??'normal',deadline};
}
export function taskStatus(goal:Goal){
  const {state,done,total,deadline}=taskSnapshot(goal);
  return [taskLabel(goal),state,done+' / '+total+' steps',deadline&&'Limit · '+deadline].filter(Boolean).join(' · ');
}
export function canControl(goal:Goal,action:TaskCommand['action'],now=Date.now()){
  if(action==='status')return;
  if(action==='cancel'&&(goal.program?.delivery?.state==='uncertain'||goal.program?.delivery?.state==='attempting'))
    return 'Check the communication outcome in Activity before cancelling.';
  if(goal.cancelled||stateOf(goal).startsWith('Completed'))return 'This task has already ended.';
  if(action==='cancel')return;
  if(!goal.reviewedPlan||!readOnlyGoal(goal))return 'Review this task in Activity. Its actions need a separate decision.';
  if(goal.nodes.some(n=>n.state==='review'))return 'This task needs your review in Activity.';
  if(action==='pause'&&taskOnHold(goal,now))return 'This task is already on hold.';
  if(action==='limit'&&taskOnHold(goal,now))return 'Resume the task before setting a new limit.';
  if(action==='resume'&&!taskOnHold(goal,now)&&goal.nodes.some(n=>n.state==='running'))return 'This task is already running.';
  if(action==='resume'&&goal.nodes.some(n=>n.state==='blocked'&&n.retryAfter&&n.retryAfter>now))
    return 'This source is still in its retry waiting period.';
}

// A read that started before a pause, cancellation or elapsed deadline
// cannot populate a resumed task. A write always keeps its own receipt.
export function mayCommitRead(goal:Goal,revision:number,now=Date.now()){
  return !goal.cancelled&&!taskOnHold(goal,now)&&(goal.revision??0)===revision;
}
// Only a reviewed read may be retried to repair missing legacy evidence.
// Leave uncertain writes and handoffs untouched for explicit reconciliation.
export function recoverMissingReads(goal:Goal){
  if(!goal.reviewedPlan||!readOnlyGoal(goal)||goal.cancelled)return;
  const missing=new Set(goal.nodes.filter(n=>n.state==='done'&&!hasStepResult(n)).map(n=>n.tool));
  if(!missing.size)return;
  for(const n of goal.nodes){
    if(n.state==='done'&&(missing.has(n.tool)||n.needs.some(id=>missing.has(id)))){
      n.state='queued';n.text='';delete n.finished;missing.add(n.tool);
    }
  }
}
export function applyControl(goal:Goal,command:TaskCommand,now=Date.now()){
  if(targetGoal([goal],command)!==goal)throw Error('The selected task changed.');
  const issue=canControl(goal,command.action,now);
  if(issue)throw Error(issue);
  if(command.action==='limit'){
    const minutes=command.minutes;
    if(typeof minutes!=='number'||!Number.isInteger(minutes)||minutes<1||minutes>1440)throw Error('Choose 1 to 1440 minutes.');
    goal.deadline=now+minutes*60000;
  }
  if(command.action==='unlimit'){
    if(taskOnHold(goal,now))goal.paused=true;
    delete goal.deadline;
  }
  if(command.action==='pause'||command.action==='cancel'||command.action==='resume'){
    goal.revision=(goal.revision??0)+1;
    if(readOnlyGoal(goal))for(const n of goal.nodes)if(n.state==='running')n.state='queued';
  }
  if(command.action==='pause')goal.paused=true;
  if(command.action==='cancel')goal.cancelled=true;
  if(command.action==='normal'||command.action==='prioritize')goal.priority=command.action==='prioritize'?'high':'normal';
  if(command.action==='resume'){
    recoverMissingReads(goal);
    delete goal.paused;
    if(goal.deadline&&goal.deadline<=now)delete goal.deadline;
    const blocked=goal.nodes.filter(n=>n.state==='blocked').map(n=>n.tool);
    for(const n of goal.nodes)if(n.state==='blocked'||n.tool==='brief'&&n.needs.some(t=>blocked.includes(t))){
      n.state='queued';delete n.retryAfter;
    }
  }
}
