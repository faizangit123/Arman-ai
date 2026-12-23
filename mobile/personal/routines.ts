import {AppRegistry,NativeModules,PermissionsAndroid} from 'react-native';
import {openDatabase} from './assistant';
import {assemble,labels,stateOf,type Plan} from './goalPlan';
import {createRoutineGoal,executeGoal,goalHistory} from './goalRunner';
import {accountKey,selectedMailbox} from './mailbox';
import {chooseGoalTools} from './onDevice';
import {localDay,nextRoutine,recurringRequest,scheduleTime,type Cadence} from './routineTime';
import {notifyFollowUp} from './deskAlerts';

export type Row={id:number;request:string;cadence:Cadence;minute:number;plan:string;mailbox:string|null;address:string|null;
  state:'review'|'on'|'paused';due:number;lastGoal:string|null;outcome:string};
const jobs=NativeModules.ArmanMailWork;
async function database(){
  const db=await openDatabase();
  await db.execAsync(`CREATE TABLE IF NOT EXISTS personal_routines(
    id INTEGER PRIMARY KEY AUTOINCREMENT, request TEXT NOT NULL, cadence TEXT NOT NULL, minute INTEGER NOT NULL,
    plan TEXT NOT NULL, mailbox TEXT, address TEXT, state TEXT NOT NULL, due INTEGER NOT NULL,
    lastGoal TEXT, outcome TEXT NOT NULL DEFAULT '');
  `);
  return db;
}
// Keep schedule changes, claims, and Android registration in one order across UI and headless entry.
let pending:Promise<unknown>=Promise.resolve();
function serial<T>(job:()=>Promise<T>){
  const result=pending.then(job);pending=result.catch(()=>{});return result;
}
export const routines=async()=>(await database()).getAllAsync<Row>('SELECT * FROM personal_routines ORDER BY id DESC');
async function get(id:number){
  const row=await (await database()).getFirstAsync<Row>('SELECT * FROM personal_routines WHERE id=?',id);
  if(!row)throw Error('That routine is no longer saved.');
  return row;
}
export function routineTime(row:Row){
  const at=new Date();at.setHours(Math.floor(row.minute/60),row.minute%60,0,0);
  return (row.cadence==='daily'?'Daily':'Weekdays')+' at '+at.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'});
}
export function scope(row:Row){
  const plan:Plan=JSON.parse(row.plan);
  return [...plan.sources.map(source=>labels[source]+(plan.queries.find(q=>q.source===source)?.match?' matching '+plan.queries.find(q=>q.source===source)!.match:'')),
    ...(row.address?['Mailbox '+row.address]:[]),plan.day?'Tomorrow’s briefing':'Today’s briefing',...(plan.slot?['Find preparation time']:[]),...(plan.save?['Save briefing to phone notes']:[])].join(' · ');
}
export async function proposeRoutine(spec:NonNullable<ReturnType<typeof recurringRequest>>){
  if(spec.request.length>600||/\b(send|reply|forward|draft|call|delete|pay|install|remind|book|reschedule|cancel|skip|except|exclude|without|never|don.t|do not)\b/i.test(spec.request))
    throw Error('Scheduled briefings support checking selected sources, finding preparation time and saving notes. Outgoing actions need individual review.');
  const model=await chooseGoalTools(spec.request),plan=assemble(spec.request,model.selection,model.origin);
  const account=plan.sources.includes('mail')?await selectedMailbox():null;
  if(plan.sources.includes('mail')&&!account)throw Error('Connect and select a mailbox before scheduling a recurring inbox read.');
  if(plan.sources.includes('contacts')&&!plan.queries.some(q=>q.source==='contacts'))throw Error('Include the contact name for a recurring address-book lookup.');
  plan.remind=false;
  return serial(async()=>{
    const db=await database(),rows=await routines();
    const existing=rows.find(r=>r.request===spec.request&&r.minute===spec.minute&&r.cadence===spec.cadence&&r.mailbox===(account?accountKey(account):null));
    if(existing)return existing;
    if(rows.length>=12)throw Error('Remove an unused routine before adding another.');
    const inserted=await db.runAsync('INSERT INTO personal_routines(request,cadence,minute,plan,mailbox,address,state,due) VALUES(?,?,?,?,?,?,?,?)',
      spec.request,spec.cadence,spec.minute,JSON.stringify(plan),account?accountKey(account):null,account?.address??null,'review',nextRoutine(spec.cadence,spec.minute,Date.now()));
    return get(inserted.lastInsertRowId);
  });
}
async function reconcile(){
  const active=!!await (await database()).getFirstAsync("SELECT id FROM personal_routines WHERE state='on' LIMIT 1");
  if(!await jobs.setRoutines(active))throw Error('Android did not confirm the briefing schedule.');
}
export type Change='enable'|'pause'|'remove';
export type ReviewedRoutine={row:Row;active:()=>boolean};
export function sameRoutine(row:Row,review:ReviewedRoutine){
  const before=review.row;
  return review.active()&&row.id===before.id&&row.request===before.request&&row.plan===before.plan&&
    row.cadence===before.cadence&&row.minute===before.minute&&row.state===before.state&&
    row.address===before.address&&row.mailbox===before.mailbox&&row.lastGoal===before.lastGoal&&row.due===before.due;
}
function requireReview(row:Row,review:ReviewedRoutine){
  if(!sameRoutine(row,review))throw Error('Schedule changed · Review again');
}
// Recheck inside the SQL mutation after permissions or Android registration.
async function updateReviewed(review:ReviewedRoutine,sql:string,...values:(number|string)[]){
  const db=await database();
  const r=review.row;
  requireReview(await get(r.id),review);
  const result=await db.runAsync(sql+' WHERE id=? AND request=? AND plan=? AND cadence=? AND minute=? AND state=? AND address IS ? AND mailbox IS ? AND lastGoal IS ? AND due=?',
    ...values,r.id,r.request,r.plan,r.cadence,r.minute,r.state,r.address,r.mailbox,r.lastGoal,r.due);
  if(result.changes!==1)throw Error('Schedule changed · Review again');
}
export function changeRoutine(review:ReviewedRoutine,action:Change){
  const id=review.row.id;
  return serial(async()=>{
    const row=await get(id);
    requireReview(row,review);
    if(action==='remove'&&row.state==='on')throw Error('Pause the routine before removing it.');
    if(action==='remove')await updateReviewed(review,'DELETE FROM personal_routines');
    else if(action==='enable'){
      if(row.state!=='on'){
        const plan:Plan=JSON.parse(row.plan);
        const required=plan.sources.flatMap(source=>source==='agenda'?[PermissionsAndroid.PERMISSIONS.READ_CALENDAR]:source==='contacts'?[PermissionsAndroid.PERMISSIONS.READ_CONTACTS]:[]);
        for(const permission of required){
          requireReview(row,review);
          if(!await PermissionsAndroid.check(permission)&&await PermissionsAndroid.request(permission)!==PermissionsAndroid.RESULTS.GRANTED)
            throw Error('The schedule is still off. Allow '+(permission===PermissionsAndroid.PERMISSIONS.READ_CALENDAR?'calendar':'contacts')+' access and enable it again.');
        }
        if(plan.sources.includes('mail')){
          const account=await selectedMailbox();
          if(!account||accountKey(account)!==row.mailbox)throw Error('Select the reviewed mailbox before enabling this schedule.');
        }
        requireReview(row,review);
        if(!await jobs.setRoutines(true))throw Error('Android did not register scheduled briefings.');
        try{
          await updateReviewed(review,"UPDATE personal_routines SET state='on',due=?",nextRoutine(row.cadence,row.minute,Date.now()));
        }catch(error){await reconcile();throw error;}
      }
    }else await updateReviewed(review,"UPDATE personal_routines SET state='paused'");
    await reconcile();
    const stored=(await routines()).find(entry=>entry.id===id);
    if(action==='remove'?!!stored:stored?.state!==(action==='enable'?'on':'paused'))
      throw Error('Schedule change unverified');
    return stored;
  });
}
export function retimeRoutine(review:ReviewedRoutine,time:string){
  return serial(async()=>{
    const id=review.row.id,parsed=scheduleTime(time);
    if(!parsed)throw Error('Daily or weekdays and a valid time required');
    const due=nextRoutine(parsed.cadence,parsed.minute,Date.now());
    await updateReviewed(review,'UPDATE personal_routines SET cadence=?,minute=?,due=?',parsed.cadence,parsed.minute,due);
    const updated=await get(id);
    if(updated.minute!==parsed.minute||updated.cadence!==parsed.cadence)throw Error('Could not verify the new schedule.');
    return updated;
  });
}
async function run(id:number,review?:ReviewedRoutine){
  const manual=!!review;
  const row=await get(id),now=Date.now();
  if(review)requireReview(row,review);
  if(row.state!=='on'){if(manual)throw Error('Review and enable the routine first.');return;}
  if(!manual&&row.due>now)return;
  const db=await database(),due=nextRoutine(row.cadence,row.minute,now);
  if(!manual&&localDay(row.due)!==localDay(now)){
    // Android may defer work overnight. Never present yesterday's data as a fresh result.
    const today=nextRoutine(row.cadence,row.minute,+new Date(now).setHours(0,0,0,0)-1);
    if(today>now||localDay(today)!==localDay(now)){
      await db.runAsync('UPDATE personal_routines SET due=?,outcome=? WHERE id=?',due,'Android missed the previous run window.',id);return;
    }
  }
  if(review)requireReview(await get(id),review);
  const key='routine-'+id+'-'+localDay(now);
  if(row.lastGoal===key){
    await db.runAsync('UPDATE personal_routines SET due=? WHERE id=?',due,id);
    return (await goalHistory()).find(g=>g.id===key);
  }
  const plan:Plan=JSON.parse(row.plan);
  try{
    const g=await createRoutineGoal(key,row.request,plan,row.mailbox??undefined,now);
    const result=await executeGoal(g.id,false);
    await db.runAsync('UPDATE personal_routines SET lastGoal=?,outcome=?,due=? WHERE id=?',key,stateOf(result),due,id);
    if(!manual)await notifyFollowUp(key,result.id).catch(()=>false);
    return result;
  }catch(e){
    const message=e instanceof Error?e.message:'Background run interrupted';
    await db.runAsync('UPDATE personal_routines SET outcome=? WHERE id=?',message.slice(0,400),id);throw e;
  }
}
export const runRoutine=(review:ReviewedRoutine)=>serial(()=>run(review.row.id,review));
export function restoreRoutines(){return serial(async()=>{
  await reconcile();
  let failed=false;
  for(const row of await routines()){
    if(row.state==='on'&&row.due<=Date.now())try{await run(row.id);}catch{failed=true;}
  }
  if(failed)throw Error('A scheduled briefing needs another attempt.');
});}
AppRegistry.registerHeadlessTask('ArmanRoutineWork',()=>async({token}:{token:string})=>{
  try{await restoreRoutines();jobs.finish(token,false);}catch{jobs.finish(token,true);}
});
