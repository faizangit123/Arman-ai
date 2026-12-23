import * as SecureStore from 'expo-secure-store';
import {AppRegistry,AppState,NativeModules,PermissionsAndroid} from 'react-native';
import {remember} from './assistant';
import {describeInstruction,inputText,type Program} from './actionProgram';
import {accountKey,selectedMailbox} from './mailbox';
import {taskOnHold,assemble,labels,makeGoal,narrowPlan,stateOf,type Goal,type Node,type Plan,type Selection} from './goalPlan';
import {liveMeetingOccurrences,observe,reminderBody,scheduleOccurrence} from './goalTools';
import {sameMeetingReview,editMeetingBatch,leadMinutes,meetingCandidates,occurrenceKey,reviewMeetingAlerts,wantsMeetingAlerts,type MeetingEdit} from './meetingAlerts';
import {chooseRecoveryRead,selectEvidence} from './onDevice';

import {readCapacity} from './parallelReads';
import {applyControl,mayCommitRead,readOnlyGoal,canControl,targetGoal,taskStatus,type TaskCommand} from './taskControl';
import {goalQueue,recoveryQueue} from './goalQueue';

const worker=NativeModules.ArmanMailWork;
const listeners=new Set<(goals:Goal[])=>void>();
const flights=new Map<string,Promise<Goal>>();
const {read:storage,change,insert:insertGoal}=goalQueue(SecureStore,rows=>{
  for(const listener of listeners)listener(rows);
});
export const goalHistory=()=>storage(rows=>rows);
export function subscribeGoals(listener:(rows:Goal[])=>void){listeners.add(listener);return ()=>{listeners.delete(listener);};}
export async function createMeetingReview(day:0|1,start:number){
  const goal=makeGoal('Meeting reminders · '+new Date(start).toLocaleDateString(),{
    day,sources:['agenda'],queries:[],save:false,remind:false,slot:false,origin:'Day agenda'});
  if(goal.day!==start)throw Error('Expired day');
  goal.reviewedPlan=true; // The selected calendar day authorizes reading only.
  goal.meetingAlerts={minutes:15,rows:[],approved:false,overflow:0};
  goal.nodes.push({tool:'meetingAlerts',needs:['agenda'],state:'queued',text:'',attempts:0});
  return insertGoal(goal);
}
export async function createGoal(request:string,selection:Selection,origin:string){
  const plan=assemble(request,selection,origin);
  const appointments=wantsMeetingAlerts(request);
  if(appointments&&!plan.sources.includes('agenda'))plan.sources.unshift('agenda');
  const goal=makeGoal(request,plan);
  if(appointments){
    goal.meetingAlerts={minutes:leadMinutes(request)??15,rows:[],approved:false,overflow:0};
    goal.nodes.push({tool:'meetingAlerts',needs:['agenda'],state:'queued',text:'',attempts:0});
  }
  if(plan.sources.includes('mail')){const mailbox=await selectedMailbox();if(mailbox)goal.mailbox=accountKey(mailbox);}
  return insertGoal(goal);
}
export async function createProgram(request:string,program:Program){
  const g=makeGoal(request,{sources:[],queries:[],day:0,save:false,remind:false,slot:false,origin:program.model?'On-device tool interpretation':'Phone tools'});
  g.nodes=[{tool:'program',state:'queued',needs:[],attempts:0,text:''}];g.reviewedPlan=!program.model;g.program=program;
  if(program.steps.some(s=>s.instruction.tool==='read'&&s.instruction.source==='mail')){
    const account=await selectedMailbox();if(account)g.mailbox=accountKey(account);
  }
  return insertGoal(g);
}
async function runProgram(initial:Goal,interactive:boolean){
  const id=initial.id;
  // Continue independent reads when one source fails. A barrier prevents any
  // write, launch or outgoing review until all preceding steps have receipts.
  let blocked:Error|undefined;
  const upcoming=initial.program!.steps.map((_,index)=>index);
  while(upcoming.length){
    const i=upcoming.shift()!;
    let g=await storage(rows=>rows.find(r=>r.id===id)!);
    const step=g.program!.steps[i],op=step.instruction;
    if(g.cancelled)break;
    if(step.state==='done')continue;
    if(blocked&&op.tool!=='read')throw blocked;
    if(op.tool==='open'&&(!interactive||AppState.currentState!=='active'||step.state==='running')){
      throw Error(step.state==='running'?'Android may already have opened this app. Retry this step to open it again.':'Return to Arman and resume to open the requested app.');
    }
    g=await change(id,current=>{if(!current.cancelled)current.program!.steps[i].state='running';});
    if(g.cancelled)break;
    let output='',result='';
    try{
      if(op.tool==='read'){
        const day=new Date(g.created);day.setHours(0,0,0,0);if(op.tomorrow)day.setDate(day.getDate()+1);
        const observation={...g,request:step.label,day:+day,queries:op.match?[{source:op.source,match:op.match}]:[]};
        const read=(attempts:number)=>observe(observation,{tool:op.source,needs:[],attempts,state:'running',text:''});
        try{output=await read(1);}catch(e){
          if(!(e instanceof Error)||!/(?:could not reach|provider is busy|HTTP 50[234]|SQLITE_BUSY)/i.test(e.message))throw e;
          await new Promise(resolve=>setTimeout(resolve,500));
          if(await storage(rows=>rows.find(row=>row.id===id)?.cancelled))break;
          output=await read(2);
        }
        if(observation.people)await change(id,c=>{c.people=observation.people;});
        result=output||'The source returned no entries.';
      }else if(op.tool==='note'){
        output=inputText(op.input,g.program!.steps);
        if(output.length>4000)throw Error('The combined results exceed 4,000 characters. Narrow the sources before saving.');
        await remember(output);result='Saved and verified in phone notes.';
      }else if(op.tool==='review'){
        output=inputText(op.input,g.program!.steps);
        if(output.length>4000)throw Error('The result exceeds the message limit. Choose a shorter source before sharing.');
        result='Prepared '+op.request.kind+' for '+op.request.recipient+'. Open the recipient review to continue.';
      }else{
        if(AppState.currentState!=='active')throw Error('Resume this task in Arman to open the app.');
        result=String(await NativeModules.ArmanApps.execute(op.kind,op.target));
      }
      await change(id,c=>{
        Object.assign(c.program!.steps[i],{state:'done',result:result.slice(0,4000),output:output||undefined});
        if(op.tool==='review')c.program!.delivery={state:'review',detail:'Waiting for recipient review.'};
      });
    }catch(e){
      await change(id,c=>{Object.assign(c.program!.steps[i],{state:'failed',result:e instanceof Error?e.message:'This step failed.'});});
      if(op.tool!=='read')throw e;
      blocked??=e instanceof Error?e:Error('A requested source was unavailable.');
      // The model can change read priority only inside the approved group.
      const reads:typeof upcoming=[];
      for(const index of upcoming){
        if(g.program!.steps[index].instruction.tool!=='read')break;
        if(g.program!.steps[index].state!=='done')reads.push(index);
      }
      if(reads.length>1){
        const tools=reads.flatMap(index=>{
          const item=g.program!.steps[index].instruction;
          return item.tool==='read'?[item.source]:[];
        });
        const next=await chooseRecoveryRead(g.request,op.source,tools).catch(()=>undefined);
        const index=next?reads[tools.findIndex(tool=>tool===next)]:undefined;
        if(index!==undefined)upcoming.unshift(...upcoming.splice(upcoming.indexOf(index),1));
      }
    }
  }
  if(blocked)throw blocked;
  return 'Finished the requested phone steps.';
}
export function recordProgramDelivery(id:string,state:NonNullable<Program['delivery']>['state'],detail:string){
  return change(id,g=>{
    const delivery=g.program?.delivery;
    if(!delivery||g.cancelled||!((delivery.state==='review'&&['attempting','cancelled'].includes(state))||
      (delivery.state==='attempting'&&['review','recorded','uncertain'].includes(state))))throw Error('This action is already closed or its submission needs checking. Open task detail for the last result.');
    g.program!.delivery={state,detail:detail.slice(0,1500)};
  });
}
export function reviseMeetingAlerts(shown:Goal,edit:MeetingEdit){
  return change(shown.id,g=>{
    if(!sameMeetingReview(g.meetingAlerts,shown.meetingAlerts))throw Error('Meeting selection changed. Review it again.');
    if(g.cancelled||!g.meetingAlerts||nodeOf(g,'meetingAlerts').state!=='review')throw Error('Open a pending meeting reminder review first.');
    editMeetingBatch(g.meetingAlerts,edit);
    nodeOf(g,'meetingAlerts').text=reviewMeetingAlerts(g.meetingAlerts);
  });
}
export async function confirmMeetingAlerts(shown:Goal,active:()=>boolean){
  const id=shown.id;
  await change(id,g=>{
    if(!active()||taskOnHold(g)||!g.reviewedPlan||!sameMeetingReview(g.meetingAlerts,shown.meetingAlerts))
      throw Error('Meeting selection changed. Review it again.');
    if(g.cancelled||!g.meetingAlerts||nodeOf(g,'meetingAlerts').state!=='review')throw Error('This review has already changed.');
    if(!g.meetingAlerts.rows.some(r=>r.selected&&r.status==='pending'))throw Error('Select a meeting with a future reminder time.');
    g.meetingAlerts.approved=true;nodeOf(g,'meetingAlerts').state='queued';
  });
  return executeGoal(id);
}
export async function refreshChangedMeetings(id:string){
  const previous=await storage(rows=>rows.find(g=>g.id===id));
  if(!previous||previous.cancelled||!previous.meetingAlerts)throw Error('This meeting review is no longer active.');
  const events=await liveMeetingOccurrences(previous.day);
  return change(id,g=>{
    const batch=g.meetingAlerts,node=nodeOf(g,'meetingAlerts');
    if(g.cancelled||!batch||node.state!=='done')throw Error('Finish the existing review before checking changes.');
    const missed=batch.rows.filter(r=>r.status==='unavailable');
    const kept=batch.rows.filter(r=>r.status!=='unavailable');
    const used=new Set(kept.map(r=>occurrenceKey(r.event)));
    const latest=meetingCandidates(events.filter(e=>missed.some(r=>r.event.id===e.id)&&!used.has(occurrenceKey(e))),batch.minutes);
    if(!latest.rows.length)throw Error('No replacement time for the affected meetings was found on this day.');
    // Replacements may have a new title or repeat more than once. Always ask
    // again and keep the receipts for meetings Android already accepted.
    batch.revision=(batch.revision??0)+1;
    batch.rows=[...kept,...latest.rows];batch.approved=false;batch.overflow=latest.overflow;
    node.state='review';node.text=reviewMeetingAlerts(batch);delete node.finished;
  });
}
export function createRoutineGoal(id:string,request:string,plan:Plan,mailbox:string|undefined,at:number){
  const goal=makeGoal(request,plan,at);
  goal.id=id;goal.reviewedPlan=true;goal.mailbox=mailbox;
  return insertGoal(goal);
}
export const cancelGoal=(id:string)=>change(id,g=>applyControl(g,{id,action:'cancel',hi:false}));
export async function useAvailableSources(id:string){
  await change(id,narrowPlan);
  return executeGoal(id);
}
// Recheck the specific missing prerequisite. Never change the approved account or
// start an outgoing action from a background permission change.
export async function recoverAvailableGoals(){
  for(const g of await goalHistory()){
    if(taskOnHold(g))continue;
    if(g.cancelled||!g.reviewedPlan||flights.has(g.id))continue;
    const ready=new Set<Node['tool']>();
    for(const n of g.nodes.filter(n=>!n.needs.length&&n.state==='blocked')){
      if(n.retryAfter&&n.retryAfter<=Date.now())ready.add(n.tool);
      else if(n.tool==='program'&&((n.text.startsWith('Allow calendar')&&await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_CALENDAR))||(n.text.startsWith('Allow contacts')&&await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_CONTACTS))))ready.add(n.tool);
      else if(n.tool==='agenda'&&n.text.startsWith('Allow calendar')&&await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_CALENDAR))ready.add(n.tool);
      else if(n.tool==='contacts'&&n.text.startsWith('Allow contacts')&&await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_CONTACTS))ready.add(n.tool);
      else if((n.tool==='alerts'||n.tool==='whatsapp'||n.tool==='program')&&n.text.startsWith('Enable notification access')&&(await NativeModules.ArmanApps.connections()).mailAlerts)ready.add(n.tool);
      else if((n.tool==='mail'||n.tool==='program')&&g.mailbox&&n.text.includes('disconnected')){
        const account=await selectedMailbox();if(account&&accountKey(account)===g.mailbox)ready.add(n.tool);
      }
    }
    if(!ready.size)continue;
    await change(g.id,current=>{
      if(current.cancelled||taskOnHold(current)||current.revision!==g.revision)return;
      for(const n of current.nodes){
        if(ready.has(n.tool)&&n.state==='blocked'||n.needs.some(k=>ready.has(k))&&(n.state==='blocked'||n.tool==='brief')){
          n.state='queued';delete n.retryAfter;ready.add(n.tool);
        }
      }
    });
    await executeGoal(g.id,false);
  }
}
export async function searchGoalContact(id:string,name:string){
  const match=name.trim();
  if(!match||match.length>100)throw Error('Enter a contact name of up to 100 characters.');
  await change(id,g=>{
    if(g.cancelled||taskOnHold(g)||g.nodes.find(n=>n.tool==='contacts')?.state!=='blocked')throw Error('There is no waiting contact lookup.');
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
    if(taskOnHold(g))throw Error('Resume the paused task in Activity.');
    if(readOnlyGoal(g)){
      const issue=canControl(g,'resume');
      if(issue)throw Error(issue);
    }
    if(!g.mailbox&&mailbox)g.mailbox=accountKey(mailbox);
    const launch=g.program?.steps.find(s=>s.state==='running'&&s.instruction.tool==='open');
    if(launch)launch.state='waiting';
    const blocked=g.nodes.filter(n=>n.state==='blocked').map(n=>n.tool);
    for(const n of g.nodes){
      if(n.state==='blocked'||(n.tool==='brief'&&n.needs.some(s=>blocked.includes(s))))n.state='queued';
    }
  });
  return executeGoal(id);
}
function nodeOf(g:Goal,tool:Node['tool']){return g.nodes.find(n=>n.tool===tool)!;}
async function execute(id:string,interactive:boolean){
  let g=await change(id,()=>{});
  if(!g.reviewedPlan||g.cancelled||taskOnHold(g))return g;
  const revision=g.revision??0;
  const readOnly=readOnlyGoal(g);
  const valid=(row:Goal)=>readOnly?mayCommitRead(row,revision):!row.cancelled;
  // New read-only steps can become relevant after observing the real calendar.
  // Reload each checkpoint so a new dependency runs before its consumer.
  while(valid(g)){
    const waiting=g.nodes.filter(n=>n.state==='queued'||n.state==='running');
    const planned=waiting.find(n=>n.needs.every(k=>!waiting.some(d=>d.tool===k)))??waiting[0];
    if(!planned)break;
    g=await change(id,goal=>{
      const n=nodeOf(goal,planned.tool);
      if(!valid(goal)||!['queued','running'].includes(n.state))return;
      const dependencies=goal.nodes.filter(other=>n.needs.includes(other.tool));
      if(n.tool!=='brief'&&dependencies.some(d=>d.state!=='done')){
        n.text='Waiting for '+dependencies.filter(d=>d.state!=='done').map(d=>labels[d.tool]).join(', ');n.state='blocked';return;
      }
      if(n.tool==='save'&&goal.nodes.some(d=>d.state==='blocked'&&nodeOf(goal,'brief').needs.includes(d.tool))){
        n.text='Waiting for the missing sources before saving the briefing.';n.state='blocked';return;
      }
      if(n.tool==='meetingAlerts'&&goal.meetingAlerts&&!goal.meetingAlerts.approved){
        const batch=goal.meetingAlerts;
        n.state=batch.rows.length?'review':'skipped';
        n.text=batch.rows.length?reviewMeetingAlerts(batch):'No upcoming timed meetings on this day.';
        return;
      }
      if(n.tool==='remind'){
        const work=nodeOf(goal,'work').text;
        if(!work){n.state='skipped';n.text='No unfinished items need a reminder.';return;}
        if(!goal.approved){n.state='review';n.text=reminderBody(work);return;}
      }
      n.state='running';n.attempts++;
    });
    if(!valid(g))break;
    const node=nodeOf(g,planned.tool);if(node.state!=='running')continue;
    try{
      let value:string;
      if(node.tool==='program'){
        value=await runProgram(g,interactive);
      }else if(node.tool==='meetingAlerts'){
        if(!g.meetingAlerts?.approved)throw Error('Meeting review required.');
        for(let i=0;i<g.meetingAlerts!.rows.length;i++){
          g=await storage(rows=>rows.find(r=>r.id===id)!);
          const row=g.meetingAlerts!.rows[i];
          if(g.cancelled)break;
          if(!row.selected||row.status!=='pending')continue;
          if(!g.meetingAlerts?.approved||!valid(g))break;
          const receipt=await scheduleOccurrence(g,row,await liveMeetingOccurrences(g.day));
          g=await change(id,current=>Object.assign(current.meetingAlerts!.rows[i],receipt));
        }
        if(g.cancelled)break;
        const rows=g.meetingAlerts!.rows;
        value=rows.filter(r=>r.status==='scheduled').length+' meeting reminders verified with Android.'+
          rows.filter(r=>r.status==='unavailable').map(r=>'\n'+r.event.title+' · '+r.detail).join('');
      }else try{value=await observe(g,node);}catch(first){
        const transient=first instanceof Error&&/could not reach|provider is busy|HTTP 50[234]|SQLITE_BUSY/i.test(first.message);
        if(!transient||node.tool==='save'||node.tool==='remind')throw first;
        await new Promise(resolve=>setTimeout(resolve,450));
        g=await change(id,current=>{if(valid(current))nodeOf(current,node.tool).attempts++;});
        if(!valid(g))break;
        value=await observe(g,node);
      }
      g=await change(id,current=>{
        if(readOnly&&!valid(current))return;
        const n=nodeOf(current,node.tool);
        if(n.tool==='agenda'){
          current.slot=g.slot;
          if(g.meetingAlerts&&!current.meetingAlerts?.approved)current.meetingAlerts=g.meetingAlerts;
          if(!current.cancelled&&g.conflict&&/prepare|plan|organize|organise|तैयार|taiyar/i.test(current.request)&&!current.nodes.some(s=>s.tool==='slot')){
            const index=current.nodes.findIndex(s=>s.tool==='brief');
            if(index>=0){current.nodes[index].needs.push('slot');current.nodes.splice(index,0,{tool:'slot',needs:['agenda'],state:'queued',attempts:0,text:''});current.conflict=true;}
          }
        }
        if(n.tool==='contacts')current.people=g.people;
        n.text=value.length>6000?value.slice(0,5980)+'… (preview shortened)':value;n.state='done';n.finished=Date.now();delete n.retryAfter;
      });
    }catch(e){
      g=await change(id,current=>{
        if(readOnly&&!valid(current))return;
        const n=nodeOf(current,node.tool);n.text=e instanceof Error?e.message:'Tool was unavailable.';n.state='blocked';
        if(n.tool==='meetingAlerts'&&current.meetingAlerts){
          current.meetingAlerts.approved=false;
          current.meetingAlerts.revision=(current.meetingAlerts.revision??0)+1;
          n.state='review';
        }
        if(!n.needs.length&&n.attempts<6&&/network|could not reach|temporarily|provider is busy|HTTP (429|50[234])|SQLITE_BUSY/i.test(n.text))n.retryAfter=Date.now()+Math.min(60,n.attempts*5)*60000;
        else delete n.retryAfter;});
      if(!node.needs.length&&valid(g)){
        const candidates=g.nodes.filter(n=>!n.needs.length&&n.state==='queued').map(n=>n.tool);
        const next=await chooseRecoveryRead(g.request,node.tool,candidates);
        if(next&&next!==candidates[0])g=await change(id,current=>{
          if(!valid(current))return;
          const from=current.nodes.findIndex(n=>n.tool===next&&n.state==='queued');
          const to=current.nodes.findIndex(n=>!n.needs.length&&n.state==='queued');
          if(from>to&&to>=0)current.nodes.splice(to,0,current.nodes.splice(from,1)[0]);
        });
      }
    }
  }
  return g;
}
export function executeGoal(id:string,foreground=true){
  const existing=flights.get(id);if(existing)return existing;
  const job=(async()=>{
    if(foreground)await worker.armGoals().catch(()=>{});
    return execute(id,foreground);
  })().finally(()=>flights.delete(id));
  flights.set(id,job);return job;
}
// Cold starts, the expanded panel and headless recovery can overlap. They
// share one bounded pass. A subsequent activation can pick up newer work.
const scheduleRecovery=recoveryQueue(goalHistory,id=>executeGoal(id,false),
  async()=>(await readCapacity(()=>NativeModules.ArmanNews.readCapacity())).local);
export function resumePendingGoals(){return scheduleRecovery();}

export async function controlTask(command:TaskCommand){
  const goal=targetGoal(await goalHistory(),command);
  if(!goal)return {message:command.hi?'Activity mein task number check karo.':'Choose the exact task number in Activity. I couldn’t identify a single task.'};
  const issue=canControl(goal,command.action);
  if(issue)return {id:goal.id,message:issue,issue:true};
  if(command.action==='status')return {id:goal.id,message:taskStatus(goal,command.hi)};
  const updated=await change(goal.id,row=>applyControl(row,command));
  if(command.action==='resume'){
    const old=flights.get(updated.id);
    // Keep the reply immediate. A stale in-flight read must drain before its
    // replacement starts so two requests never run against the same source.
    void worker.armGoals().catch(()=>{});
    void Promise.resolve(old).catch(()=>{}).then(()=>scheduleRecovery(updated.id)).catch(()=>{});
  }
  const note=command.action==='cancel'?(command.hi?' Pehle ke actions badle nahi.':' Previous actions remain unchanged.'):
    command.action==='prioritize'?(command.hi?' Agli baar isko pehle dekhoonga.':' Priority applies to the next queue pass.'):
    command.action==='pause'?(command.hi?' Purana result save nahi hoga.':' Any read already in progress will be discarded.'):'';
  return {id:updated.id,message:taskStatus(updated,command.hi)+note};
}

AppRegistry.registerHeadlessTask('ArmanGoalWork',()=>async({token}:{token:string})=>{
  let retry=false;
  try{
    retry=await resumePendingGoals();
  }catch{retry=true;}finally{worker.finish(token,retry);}
});
export function goalReport(g:Goal){
  if(g.cancelled)return 'Cancelled. Previously verified actions remain in the task history.';
  if(taskOnHold(g))return taskStatus(g);
  if(g.program){
    if(!g.reviewedPlan)return g.program.steps.map((s,i)=>(i+1)+'. '+describeInstruction(s.instruction)).join('\n')+'\nSay “start this plan” to use these tools.';
    const detail=g.program.steps.map((s,i)=>(i+1)+'. '+s.label+' · '+(s.result??s.state));
    if(g.program.delivery)detail.push(g.program.delivery.detail);
    if(g.nodes[0].state==='blocked'&&!detail.some(line=>line.includes(g.nodes[0].text)))detail.push(g.nodes[0].text);
    return detail.join('\n');
  }
  if(!g.reviewedPlan)return 'For this goal I would check '+g.nodes.filter(n=>!n.needs.length).map(n=>labels[n.tool]).join(', ')+'. Say “start this plan” to allow those reads.';
  const brief=g.nodes.find(n=>n.tool==='brief');
  const actions=g.nodes.filter(n=>n.tool==='save'||n.tool==='remind').map(n=>n.state==='review'?n.text+(g.at?' at '+new Date(g.at).toLocaleString()+'. Say “confirm reminder”.':'. When should I remind you?'):n.text);
  const draft=g.nodes.find(n=>n.tool==='draft'&&n.state==='done');
  return [g.nodes.find(n=>n.tool==='meetingAlerts')?.text,brief?.text,...actions,draft&&g.draft?'A '+g.draft.kind+' draft is ready for '+g.draft.recipient+'. Say “review the draft” or open task detail.':''].filter(Boolean).join('\n\n')||stateOf(g);
}
