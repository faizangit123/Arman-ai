import {test} from 'node:test';
import assert from 'node:assert/strict';
import {goalQueue,resumeGoals} from './goalQueue.ts';

const make=(i,tool='notes')=>({id:String(i),created:i,request:'test '+i,reviewedPlan:true,cancelled:false,
  nodes:[{tool,state:'queued',text:'',attempts:0,needs:[]}]});
function memory(){
  const data=new Map(),writes=[];
  return {data,writes,getItemAsync:async k=>data.get(k)??null,setItemAsync:async(k,v)=>{writes.push(k);data.set(k,v);}};
}
test('keep the original secure history, add 100 pending goals, restore, and replace only a terminal goal',async()=>{
  const store=memory();
  const old=Array.from({length:12},(_,i)=>make(i));
  store.data.set('agent.goals.v1',JSON.stringify(old));
  let latest;
  const queue=goalQueue(store,rows=>{latest=rows;});
  await Promise.all(Array.from({length:88},(_,i)=>queue.insert(make(i+12))));
  assert.equal(latest.length,100);
  assert.deepEqual(JSON.parse(store.data.get('agent.goals.v1')),old);
  assert.equal(store.data.size,9);
  assert.equal((await queue.insert(make(5))).id,'5');
  await assert.rejects(queue.insert(make(100)),/100 goals/);
  const restarted=goalQueue(store,()=>{});
  const ids=()=>restarted.read(rows=>rows.map(g=>g.id));
  assert.deepEqual(await ids(),Array.from({length:100},(_,i)=>String(99-i)));
  const before=store.writes.length;
  await restarted.change('63',g=>{g.cancelled=true;});
  await restarted.insert(make(100));
  assert.equal(store.writes.length,before+2);
  assert.equal((await ids())[0],'100');
  assert.ok(!(await ids()).includes('63'));
  assert.equal((await ids()).length,100);
  assert.ok((await ids()).includes('0'));
});
test('secure write failure does not advertise a new goal or lose the prior state',async()=>{
  const store=memory();
  let snapshots=0;
  const queue=goalQueue(store,()=>{snapshots++;});
  await queue.insert(make(0));
  const write=store.setItemAsync;
  store.setItemAsync=async()=>{throw Error('disk unavailable');};
  await assert.rejects(queue.change('0',g=>{g.cancelled=true;}),/disk/);
  assert.equal(snapshots,1);
  store.setItemAsync=write;
  assert.equal(await queue.read(rows=>rows[0].cancelled),false);
  await queue.insert(make(1));
  assert.equal(snapshots,2);
});
test('independent reviewed goals resume together, writes and shared resources run separately',async()=>{
  const rows=['notes','mail','agenda','work','save','alerts','whatsapp','notes','apps'].map((tool,i)=>make(i,tool));
  rows[7].cancelled=true;rows[8].reviewedPlan=false;
  const active=new Set(),seen=[];
  let peak=0;
  const retry=await resumeGoals(rows,async id=>{
    seen.push([id,[...active]]);
    active.add(id);peak=Math.max(peak,active.size);
    await new Promise(resolve=>setImmediate(resolve));
    active.delete(id);
    if(id==='2')throw Error('provider down');
  });
  assert.ok(retry);
  assert.equal(peak,3);
  assert.deepEqual(seen.map(([id])=>id),['0','1','2','3','4','5','6']);
  // Work may overlap mail and agenda once notes have released memory.
  assert.ok(!seen.find(([id])=>id==='3')[1].includes('0'));
  for(const id of ['4','5','6'])assert.deepEqual(seen.find(([s])=>s===id)[1],[]);
});
test('100 mixed reviewed goals each resume once, completed and unreviewed work is left alone',async()=>{
  const rows=Array.from({length:100},(_,i)=>make(i,['agenda','mail','files','notes','apps'][i%5]));
  const done=make(100);done.nodes[0].state='done';rows.push(done);
  const calls=[];
  assert.equal(await resumeGoals(rows,async id=>{calls.push(id);}),false);
  assert.equal(calls.length,100);
  assert.equal(new Set(calls).size,100);
  assert.ok(!calls.includes('100'));
});

test('spoken task updates separate waiting, blocked and unfinished reads without revealing content',async()=>{
  const {statusQuestion,taskCounts,activitySnapshot}=await import('./goalQueue.ts');
  assert.equal(statusQuestion('Arman, mere kitne kaam baaki hain?'),'hi');
  assert.equal(statusQuestion("What's still running?"),'en');
  assert.equal(statusQuestion('How many tasks are pending?'),'en');
  assert.equal(statusQuestion('Send him my task status'),undefined);
  const rows=Array.from({length:5},(_,i)=>make(i));
  rows[1].reviewedPlan=false;rows[2].nodes[0].state='blocked';
  rows[3].cancelled=true;Object.assign(rows[4].nodes[0],{state:'done',text:'No open notes.'});
  assert.deepEqual(taskCounts(rows,2,1),{running:0,queued:1,paused:0,review:1,blocked:1,
    phoneLeft:2,questionsLeft:1,finished:1,partial:0,stopped:1});
  assert.equal(activitySnapshot(rows,2,1).pending,3);
  assert.deepEqual(activitySnapshot([],0,0),{pending:0,details:[]});
});

test('a busy source cannot stall unrelated goals or let a later goal jump a shared source',async()=>{
  const rows=['agenda','slot','mail','apps','notes','save','contacts'].map((tool,i)=>make(i,tool));
  rows[1].nodes.push({...make(20,'mail').nodes[0]});
  const active=new Set(),started=[];
  let unlock;
  const gate=new Promise(resolve=>{unlock=resolve;});
  const work=resumeGoals(rows,async id=>{
    started.push([id,[...active]]);
    active.add(id);
    if(id==='0')await gate;
    else await new Promise(resolve=>setImmediate(resolve));
    active.delete(id);
  },3);
  await new Promise(resolve=>setImmediate(resolve));
  const first=started.map(([id])=>id);
  unlock();
  assert.equal(await work,false);
  assert.deepEqual(first,['0','3','4']);
  assert.deepEqual(started.map(([id])=>id),['0','3','4','1','2','5','6']);
  for(const [id,prior] of [['1','0'],['2','1'],['6','5']]){
    assert.ok(!started.find(([key])=>key===id)[1].includes(prior));
  }
  assert.deepEqual(started.find(([id])=>id==='5')[1],[]);
});

test('missing results cannot count as finished or consume a successful task slot',async()=>{
  const {taskCounts}=await import('./goalQueue.ts');
  const {taskSnapshot}=await import('./taskControl.ts');
  const rows=[make(1),make(2),make(3),make(4,'work')];
  rows[0].nodes=[];
  Object.assign(rows[1].nodes[0],{state:'done',text:'   '});
  Object.assign(rows[2].nodes[0],{state:'skipped',text:'Skipped'});
  Object.assign(rows[3].nodes[0],{state:'done',text:'',attempts:1,finished:Date.now()});
  const counts=taskCounts(rows,0,0);
  assert.equal(counts.blocked,3);
  assert.equal(counts.finished,1);
  assert.equal(taskSnapshot(rows[1]).done,0);
  assert.equal(taskSnapshot(rows[3]).done,1);
  const {recoverMissingReads}=await import('./taskControl.ts');
  rows[1].nodes.push({tool:'brief',state:'done',text:'old summary',needs:['notes']});
  recoverMissingReads(rows[1]);
  assert.deepEqual(rows[1].nodes.map(n=>n.state),['queued','queued']);
  const sideEffect=make(5,'save');
  sideEffect.nodes[0].state='done';
  recoverMissingReads(sideEffect);
  assert.equal(sideEffect.nodes[0].state,'done');
});
