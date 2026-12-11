import * as SecureStore from 'expo-secure-store';
import {AppRegistry,NativeModules} from 'react-native';
import {accountKey,selectedMailbox} from './mailbox';
import {assemble,labels,makeGoal,stateOf,type Goal,type Node,type Selection} from './goalPlan';
import {observe,reminderBody} from './goalTools';
import {selectEvidence} from './onDevice';

const key='agent.goals.v1',worker=NativeModules.ArmanMailWork;
const listeners=new Set<(goals:Goal[])=>void>();
const flights=new Map<string,Promise<Goal>>();
let sequence:Promise<unknown>=Promise.resolve();
async function storage<T>(fn:(rows:Goal[])=>T,write=false):Promise<T>{
  const op=sequence.then(async()=>{
    const raw=await SecureStore.getItemAsync(key);
    const rows:Goal[]=raw?JSON.parse(raw):[];
    const result=fn(rows);
    if(write){await SecureStore.setItemAsync(key,JSON.stringify(rows));for(const listener of listeners)listener(rows);}
    return result;
  });
  sequence=op.catch(()=>{});return op;
}
export const goalHistory=()=>storage(rows=>rows);
export function subscribeGoals(listener:(rows:Goal[])=>void){listeners.add(listener);return ()=>{listeners.delete(listener);};}
function change(id:string,fn:(goal:Goal)=>void){return storage(rows=>{
  const goal=rows.find(r=>r.id===id);if(!goal)throw Error('This goal is no longer saved.');fn(goal);return goal;
},true);}
export async function createGoal(request:string,selection:Selection,origin:string){
  const goal=makeGoal(request,assemble(request,selection,origin));
  const mailbox=await selectedMailbox();if(mailbox)goal.mailbox=accountKey(mailbox);
  await storage(rows=>{
    for(let index=rows.length-1;rows.length>=12&&index>=0;index--)if(['Completed','Cancelled'].includes(stateOf(rows[index])))rows.splice(index,1);
    if(rows.length>=12)throw Error('Resolve or cancel an unfinished goal before starting another.');
    rows.unshift(goal);
  },true);
  return goal;
}
export const cancelGoal=(id:string)=>change(id,g=>{g.cancelled=true;});
export async function searchGoalContact(id:string,name:string){
  const match=name.trim();
  if(!match||match.length>100)throw Error('Enter a contact name of up to 100 characters.');
  await change(id,g=>{
    if(g.cancelled||g.nodes.find(n=>n.tool==='contacts')?.state!=='blocked')throw Error('There is no waiting contact lookup.');
    g.queries=[...(g.queries??[]).filter(q=>q.source!=='contacts'),{source:'contacts',match}];
  });
  return retryGoal(id);
}
export async function askAboutGoal(g:Goal,question:string){
  const evidence=g.nodes.filter(n=>!n.needs.length&&n.state==='done').flatMap(n=>
    n.text.split('\n').filter(Boolean).slice(0,8).map(line=>labels[n.tool]+' · '+line));
  if(!evidence.length)return 'No verified observations are available for this goal yet.';
  const terms=question.toLocaleLowerCase().split(/[^\p{L}\p{N}]+/u).filter(w=>w.length>2);
  const score=(s:string)=>terms.reduce((n,w)=>n+Number(s.toLocaleLowerCase().includes(w)),0);
  const candidates=evidence.sort((a,b)=>score(b)-score(a)).slice(0,12);
  const ids=await selectEvidence(question,candidates);
  return 'From this goal’s checked sources:\n'+ids.map(i=>candidates[i]).join('\n');
}
export function timeGoal(id:string,at:number){return change(id,g=>{
  if(g.cancelled||!Number.isFinite(at)||at<=Date.now()||g.nodes.find(n=>n.tool==='remind')?.state!=='review')throw Error('Choose a future time for a pending reminder.');
  g.at=at;g.approved=false;
});}
export async function approveGoal(id:string){
  await change(id,g=>{
    if(g.cancelled)throw Error('This goal was cancelled.');
    if(!g.reviewedPlan){g.reviewedPlan=true;return;}
    const n=g.nodes.find(n=>n.tool==='remind');
    if(n?.state!=='review'||!g.at||g.at<=Date.now())throw Error('Choose a future time before confirming.');
    g.approved=true;n.state='queued';
  });
  return executeGoal(id);
}
export async function retryGoal(id:string){
  const mailbox=await selectedMailbox();
  await change(id,g=>{
    if(g.cancelled)throw Error('This goal was cancelled.');
    if(!g.mailbox&&mailbox)g.mailbox=accountKey(mailbox);
    const blocked=g.nodes.filter(n=>n.state==='blocked').map(n=>n.tool);
    for(const n of g.nodes){
      if(n.state==='blocked'||(n.tool==='brief'&&n.needs.some(s=>blocked.includes(s))))n.state='queued';
    }
  });
  return executeGoal(id);
}
function nodeOf(g:Goal,tool:Node['tool']){return g.nodes.find(n=>n.tool===tool)!;}
async function execute(id:string){
  let g=await change(id,()=>{});
  if(!g.reviewedPlan||g.cancelled)return g;
  for(const planned of g.nodes){
    g=await change(id,goal=>{
      const n=nodeOf(goal,planned.tool);
      if(goal.cancelled||!['queued','running'].includes(n.state))return;
      const dependencies=goal.nodes.filter(other=>n.needs.includes(other.tool));
      if(n.tool!=='brief'&&dependencies.some(d=>d.state!=='done')){
        n.text='Waiting for '+dependencies.filter(d=>d.state!=='done').map(d=>labels[d.tool]).join(', ');n.state='blocked';return;
      }
      if(n.tool==='save'&&goal.nodes.some(d=>d.state==='blocked'&&nodeOf(goal,'brief').needs.includes(d.tool))){
        n.text='Waiting for the missing sources before saving the briefing.';n.state='blocked';return;
      }
      if(n.tool==='remind'){
        const work=nodeOf(goal,'work').text;
        if(!work){n.state='skipped';n.text='No unfinished items need a reminder.';return;}
        if(!goal.approved){n.state='review';n.text=reminderBody(work);return;}
      }
      n.state='running';n.attempts++;
    });
    if(g.cancelled)break;
    const node=nodeOf(g,planned.tool);if(node.state!=='running')continue;
    try{
      let value:string;
      try{value=await observe(g,node);}catch(first){
        const transient=first instanceof Error&&/could not reach|provider is busy|HTTP 50[234]|SQLITE_BUSY/i.test(first.message);
        if(!transient||node.tool==='save'||node.tool==='remind')throw first;
        g=await change(id,current=>{nodeOf(current,node.tool).attempts++;});
        if(g.cancelled)break;
        await new Promise(resolve=>setTimeout(resolve,450));
        value=await observe(g,node);
      }
      g=await change(id,current=>{const n=nodeOf(current,node.tool);if(n.tool==='agenda')current.slot=g.slot;if(n.tool==='contacts')current.people=g.people;n.text=value.length>6000?value.slice(0,5980)+'… (preview shortened)':value;n.state='done';});
    }catch(e){
      g=await change(id,current=>{const n=nodeOf(current,node.tool);n.text=e instanceof Error?e.message:'Tool was unavailable.';n.state='blocked';});
    }
  }
  return g;
}
export function executeGoal(id:string,foreground=true){
  const existing=flights.get(id);if(existing)return existing;
  const job=(async()=>{
    if(foreground)await worker.armGoals().catch(()=>{});
    return execute(id);
  })().finally(()=>flights.delete(id));
  flights.set(id,job);return job;
}
AppRegistry.registerHeadlessTask('ArmanGoalWork',()=>async({token}:{token:string})=>{
  let retry=false;
  try{
    for(const goal of await goalHistory()){
      if(!goal.cancelled&&goal.reviewedPlan&&goal.nodes.some(n=>n.state==='queued'||n.state==='running'))await executeGoal(goal.id,false);
    }
  }catch{retry=true;}finally{worker.finish(token,retry);}
});
export function goalReport(g:Goal){
  if(g.cancelled)return 'Cancelled. Previously verified actions remain in the task history.';
  if(!g.reviewedPlan)return 'For this goal I would check '+g.nodes.filter(n=>!n.needs.length).map(n=>labels[n.tool]).join(', ')+'. Say “start this plan” to allow those reads.';
  const brief=g.nodes.find(n=>n.tool==='brief');
  const actions=g.nodes.filter(n=>n.tool==='save'||n.tool==='remind').map(n=>n.state==='review'?n.text+(g.at?' at '+new Date(g.at).toLocaleString()+'. Say “confirm reminder”.':'. When should I remind you?'):n.text);
  const draft=g.nodes.find(n=>n.tool==='draft'&&n.state==='done');
  return [brief?.text,...actions,draft&&g.draft?'A '+g.draft.kind+' draft is ready for '+g.draft.recipient+'. Say “review the draft” or open task detail.':''].filter(Boolean).join('\n\n')||stateOf(g);
}
