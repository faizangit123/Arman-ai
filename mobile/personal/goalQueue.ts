import {parallelReads} from './parallelReads.ts';
import {readOnlyGoal} from './taskControl.ts';
import {stateOf,taskOnHold,type Goal} from './goalPlan.ts';

export const maxSavedGoals=100;
const pageSize=12;
const pageCount=Math.ceil(maxSavedGoals/pageSize);
const key=(page:number)=>page===0?'agent.goals.v1':'agent.goals.v1.page.'+page;
const terminal=(goal:Goal)=>['Completed','Completed with omissions','Cancelled'].includes(stateOf(goal));
type SecurePages={
  getItemAsync:(key:string)=>Promise<string|null>;
  setItemAsync:(key:string,value:string)=>Promise<void>;
};

// Page zero is the original encrypted history. Overflow pages are created only
// after all existing slots are needed. No migration, second copy or cross-page move.
// A single update is one secure write, including replacement at capacity.
export function goalQueue(store:SecurePages,notify:(rows:Goal[])=>void){
  let sequence:Promise<unknown>=Promise.resolve();
  function exclusive<T>(run:()=>Promise<T>){
    const result=sequence.then(run);
    sequence=result.catch(()=>{});
    return result;
  }
  async function load(){
    const pages:Goal[][]=[];
    for(let i=0;i<pageCount;i++){
      const value=await store.getItemAsync(key(i));
      const rows:Goal[]=value===null?[]:JSON.parse(value);
      if(!Array.isArray(rows)||rows.length>Math.min(pageSize,maxSavedGoals-i*pageSize))
        throw Error('Invalid task history. No tasks were replaced.');
      pages.push(rows);
      if(rows.length<pageSize)break;
    }
    return pages;
  }
  const ordered=(pages:Goal[][])=>pages.flat().sort((a,b)=>b.created-a.created);
  async function commit(pages:Goal[][],index:number){
    await store.setItemAsync(key(index),JSON.stringify(pages[index]));
    notify(ordered(pages));
  }
  return {
    read:<T>(fn:(rows:Goal[])=>T)=>exclusive(async()=>fn(ordered(await load()))),
    change:(id:string,fn:(goal:Goal)=>void)=>exclusive(async()=>{
      const pages=await load();
      const index=pages.findIndex(page=>page.some(g=>g.id===id));
      if(index<0)throw Error('This goal is no longer saved.');
      const goal=pages[index].find(g=>g.id===id)!;
      fn(goal);
      await commit(pages,index);
      return goal;
    }),
    insert:(goal:Goal)=>exclusive(async()=>{
      const pages=await load(),rows=ordered(pages);
      const existing=rows.find(g=>g.id===goal.id);
      if(existing)return existing;
      // Allocate before any eviction. A later insertion must never acquire
      // the spoken number of a removed goal. Legacy IDs remain untouched.
      const number=1+rows.reduce((last,row)=>Math.max(last,row.number??0),0);
      if(!Number.isSafeInteger(number))throw Error('Task numbering unavailable.');
      goal={...goal,number};
      let index=pages.length-1;
      // Keep the previous rolling history policy. A backlog can grow when
      // no completed task can safely make room for a new one.
      if(rows.length>=pageSize){
        const oldest=rows.slice().reverse().find(terminal);
        if(oldest){
          index=pages.findIndex(page=>page.includes(oldest));
          pages[index].splice(pages[index].indexOf(oldest),1);
        }else if(rows.length>=maxSavedGoals){
          throw Error('100 goals are pending. Finish or cancel one before adding another.');
        }
      }
      pages[index].unshift(goal);
      await commit(pages,index);
      return goal;
    }),
  };
}

// A write or app handoff is an ordering barrier. Only reviewed read-only goals
// may overlap, and goals that share a data source run in separate rounds.
export async function resumeGoals(history:Goal[],execute:(id:string)=>Promise<unknown>,workers=3){
  let retry=false;
  async function run(goal:Goal){
    try{await execute(goal.id);}
    catch{retry=true;}
  }
  let round:Goal[]=[];
  const occupied=new Set<string>();
  async function flush(){
    if(round.length)await parallelReads(round,{workers,stopped:()=>false,run});
    round=[];occupied.clear();
  }
  const ids=new Set<string>();
  // Keep write and handoff barriers in place. Reorder only the independent
  // read-only portion on either side of each barrier.
  const ordered:Goal[]=[],reads:Goal[]=[];
  function appendReads(){
    ordered.push(...reads.sort((a,b)=>Number(b.priority==='high')-Number(a.priority==='high')));
    reads.length=0;
  }
  for(const row of history){
    if(ids.has(row.id))continue;
    ids.add(row.id);
    if(readOnlyGoal(row))reads.push(row);
    else{appendReads();ordered.push(row);}
  }
  appendReads();
  for(const goal of ordered){
    if(goal.cancelled||!goal.reviewedPlan||taskOnHold(goal))continue;
    const work=goal.nodes.filter(n=>n.state==='queued'||n.state==='running');
    if(!work.length)continue;
    if(!readOnlyGoal(goal)){
      await flush();await run(goal);continue;
    }
    const lanes=work.map(n=>{
      if(n.tool==='alerts'||n.tool==='whatsapp')return 'notifications';
      if(n.tool==='work'||n.tool==='notes'||n.tool==='preferences')return 'memory';
      if(n.tool==='agenda'||n.tool==='slot')return 'calendar';
      return n.tool;
    }).filter(k=>k!=='brief');
    if(round.length>=workers||lanes.some(k=>occupied.has(k)))await flush();
    lanes.forEach(k=>occupied.add(k));round.push(goal);
  }
  await flush();
  return retry;
}

// A targeted restart never grants permission to run unrelated actions.
// Coalesce overlapping cold starts and collect requests made during a pass.
export function recoveryQueue(history:()=>Promise<Goal[]>,execute:(id:string)=>Promise<unknown>,capacity:()=>Promise<number>){
  let active:Promise<boolean>|undefined,full=false,coveringAll=false;
  const requested=new Set<string>();
  async function drain(){
    let retry=false;
    try{
      while(full||requested.size){
        coveringAll=full;
        full=false;
        const batch=new Set(requested);
        requested.clear();
        const rows=await history();
        const eligible=coveringAll?rows:rows.filter(g=>batch.has(g.id)&&readOnlyGoal(g));
        const failed=await resumeGoals(eligible,execute,await capacity());
        retry=retry||failed;
      }
      return retry;
    }finally{active=undefined;coveringAll=false;}
  }
  return (id?:string)=>{
    if(id!==undefined)requested.add(id);
    else if(!coveringAll)full=true;
    return active??=Promise.resolve().then(drain);
  };
}

// Use counts only. The user may be asking for an update in a public place.
export function statusQuestion(text:string){
  const phrase=text.trim().toLowerCase().replace(/['’]/g,'').replace(/[?!.।]+$/,'')
    .replace(/^(?:hey )?arman[, ]+/,'').replace(/\s+/g,' ');
  if(/^(?:(?:mere |abhi )?kitne (?:kaam|tasks) (?:chal rahe|baaki|bache|pending) (?:hai|hain)|(?:mere |sab )?(?:kaam|tasks) ka status (?:batao|dikhao))$/.test(phrase))return 'hi';
  if(/^(?:whats (?:still )?(?:running|pending)|what (?:is|are you) (?:still )?(?:running|working on)|(?:show|tell|give) me (?:my |a |the )?(?:task status|task update|progress report)|how many (?:of my )?(?:goals|tasks) (?:are )?(?:left|pending|running|still running)|(?:my |all )?task status)$/.test(phrase))return 'en';
}
export function statusReply(rows:Goal[],hi:boolean,phoneLeft:number,questionsLeft:number){
  let pending=0,running=0,review=0,blocked=0,ended=0,stopped=0,partial=0,paused=0;
  for(const goal of rows){
    const state=stateOf(goal);
    if(goal.cancelled){stopped++;continue;}
    if(taskOnHold(goal)){paused++;continue;}
    if(state==='Completed'){ended++;continue;}
    if(state==='Completed with omissions'){partial++;continue;}
    if(state==='In progress'){
      if(goal.nodes.some(n=>n.state==='running'))running++;
      else pending++;
    }
    else if(state==='Needs attention'||state==='Check communication outcome')blocked++;
    else review++;
  }
  if(!rows.length&&!phoneLeft&&!questionsLeft)
    return hi?'Abhi koi kaam pending nahi hai.':'There are no pending goals, phone checks or research questions.';
  const counts:string[]=[];
  if(running)counts.push(hi?running+' kaam chal rahe hain':running+(running===1?' goal running':' goals running'));
  if(pending)counts.push(hi?pending+' kaam queue mein hain':pending+(pending===1?' goal queued':' goals queued'));
  if(paused)counts.push(hi?paused+' kaam ruke hain':paused+' on hold');
  if(review)counts.push(hi?review+' ko aapki manzoori chahiye':review+' awaiting your review');
  if(blocked)counts.push(hi?blocked+' ko dobara check karna hai':blocked+' needing attention');
  if(phoneLeft)counts.push(hi?phoneLeft+' phone checks baaki hain':phoneLeft+(phoneLeft===1?' phone check left':' phone checks left'));
  if(questionsLeft)counts.push(hi?questionsLeft+' sawaal baaki hain':questionsLeft+(questionsLeft===1?' research question left':' research questions left'));
  if(ended)counts.push(hi?ended+' poore hue':ended+' completed');
  if(partial)counts.push(hi?partial+' adhure rahe':partial+' completed with omissions');
  if(stopped)counts.push(hi?stopped+' rok diye':stopped+' cancelled');
  const sentence=counts.join(', ')+'.';
  return sentence[0].toUpperCase()+sentence.slice(1);
}
