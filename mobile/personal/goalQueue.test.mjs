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
  for(const id of ['3','4','5','6'])assert.deepEqual(seen.find(([s])=>s===id)[1],[]);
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
  const {statusQuestion,statusReply}=await import('./goalQueue.ts');
  assert.equal(statusQuestion('Arman, mere kitne kaam baaki hain?'),'hi');
  assert.equal(statusQuestion("What's still running?"),'en');
  assert.equal(statusQuestion('How many tasks are pending?'),'en');
  assert.equal(statusQuestion('Send him my task status'),undefined);
  const rows=Array.from({length:5},(_,i)=>make(i));
  rows[1].reviewedPlan=false;rows[2].nodes[0].state='blocked';
  rows[3].cancelled=true;rows[4].nodes[0].state='done';
  const status=statusReply(rows,false,2,1);
  assert.equal(status,'1 goal queued, 1 awaiting your review, 1 needing attention, 2 phone checks left, 1 research question left, 1 completed, 1 cancelled.');
  assert.match(statusReply(rows,true,0,0),/manzoori/);
  assert.match(statusReply([],false,0,0),/no pending/);
});
