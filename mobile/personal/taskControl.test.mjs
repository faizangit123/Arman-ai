import assert from 'node:assert/strict';
import {test} from 'node:test';
import {taskCommand,taskStatus,targetGoal,applyControl,canControl,mayCommitRead} from './taskControl.ts';
import {goalQueue,recoveryQueue,resumeGoals,taskCounts} from './goalQueue.ts';
const make=(n,tool='notes')=>({id:'saved-'+n,created:n,request:'private phrase',number:n,reviewedPlan:true,
  nodes:[{tool,needs:[],attempts:0,state:'queued',text:'private result'}]});

test('spoken references bind a persisted task number despite insertion, replacement and restart',async()=>{
  const pages=new Map();
  const open=()=>goalQueue({getItemAsync:async k=>pages.get(k)??null,setItemAsync:async(k,v)=>pages.set(k,v)},()=>{});
  const q=open();
  for(let i=0;i<12;i++)await q.insert(make(i));
  const command=taskCommand('Kaam do rok do');
  const selected=await q.read(rows=>targetGoal(rows,command));
  assert.equal(selected.id,'saved-1');
  await q.change(selected.id,g=>applyControl(g,command));
  const next=await q.insert(make(12));
  assert.equal(next.number,13);
  const rows=await open().read(rows=>rows);
  assert.equal(targetGoal(rows,command),undefined);
  assert.equal(targetGoal(rows,taskCommand('Status of task three')).id,'saved-2');
  assert.equal(targetGoal(rows,taskCommand('Cancel task called private phrase')),undefined);
  assert.throws(()=>applyControl(next,command),/changed/);
});
test('priority changes reorder reads only within their barrier, duplicate IDs run once',async()=>{
  const rows=[make(1),make(2),make(3,'save'),make(4),make(5)];
  applyControl(rows[1],taskCommand('Prioritize task two'));
  applyControl(rows[4],taskCommand('Kaam 5 pehle karo'));
  const order=[];
  await resumeGoals([...rows,rows[1]],async id=>order.push(id),1);
  assert.deepEqual(order,[2,1,3,5,4].map(n=>'saved-'+n));
});
test('read retry respects backoff, does not rearm writes, and requires unambiguous authority',()=>{
  const action=taskCommand('Retry task one');
  for(const target of [make(1,'save'),make(1,'remind'),make(1,'program'),{...make(1),reviewedPlan:false}])
    assert.throws(()=>applyControl(target,action),/separate decision/);
  const item=make(1);
  Object.assign(item.nodes[0],{state:'blocked',retryAfter:Date.now()+30000});
  assert.match(canControl(item,'resume'),/waiting/);
  delete item.nodes[0].retryAfter;
  applyControl(item,action);
  assert.equal(item.nodes[0].state,'queued');
  for(const q of ['Task 2','Do not cancel task 1','Resume task 2 and send it','Approve goal three','Cancel all tasks'])
    assert.equal(taskCommand(q),undefined);
});
test('status distinguishes current work and previous outcomes without reading private details',()=>{
  const rows=[make(1),make(2),make(3),make(4)];
  rows[0].nodes[0].state='running';
  rows[2].nodes[0].state='done';
  rows[3].cancelled=true;
  assert.deepEqual(taskCounts(rows,0,0),{running:1,queued:1,paused:0,review:0,blocked:0,phoneLeft:0,questionsLeft:0,finished:1,partial:0,stopped:1});
  assert.doesNotMatch(taskStatus(rows[0])+JSON.stringify(taskCounts(rows,0,0)),/private/);
});

test('English and Hinglish limits are opt-in, survive restart and fence late reads',async()=>{
  const g=make(2),start=Date.now(),due=start+300000;
  for(const text of ['Give task two five minutes','Kaam do ko paanch minute do']){
    const c=taskCommand(text);
    assert.equal(c.number,2);
    applyControl(g,c,start);
    assert.equal(g.deadline,due);
  }
  assert.equal(taskCommand('Give task two 0 minutes'),undefined);
  assert.equal(taskCommand('Give task 2 1441 minutes'),undefined);
  assert.throws(()=>applyControl(g,{id:g.id,action:'limit',minutes:NaN}),/1440/);
  g.nodes[0].state='running';
  assert.equal(mayCommitRead(g,0,due-1),true);
  assert.equal(mayCommitRead(g,0,due),false);
  const expired=JSON.parse(JSON.stringify({...g,deadline:start-1}));
  const ran=[];
  await resumeGoals([expired],async id=>ran.push(id));
  assert.deepEqual(ran,[]);
  assert.match(taskStatus(expired),/Time limit reached/);
  applyControl(expired,taskCommand('Remove time limit for task two'));
  assert.equal(expired.paused,true);
  applyControl(expired,taskCommand('Kaam do phir se karo'));
  assert.equal(expired.nodes[0].state,'queued');
  assert.equal(mayCommitRead(expired,0),false);
  assert.equal(mayCommitRead(expired,expired.revision),true);
});

test('paused task keeps verified steps, rejects stale results and respects write boundaries',()=>{
  const g=make(1);
  g.nodes[0].state='done';
  g.nodes.push({tool:'brief',needs:['notes'],state:'running'});
  applyControl(g,taskCommand('pause task one'));
  assert.equal(taskCounts([g],0,0).paused,1);
  assert.equal(mayCommitRead(g,0),false);
  applyControl(g,{id:g.id,action:'resume'});
  assert.deepEqual(g.nodes.map(n=>n.state),['done','queued']);
  assert.equal(mayCommitRead(g,0),false);
  for(const action of ['pause','limit','resume','prioritize']){
    assert.throws(()=>applyControl(make(1,'save'),{id:g.id,action}),/separate decision/);
  }
  for(const state of ['attempting','uncertain']){
    assert.throws(()=>applyControl({...make(1,'program'),program:{delivery:{state}}},taskCommand('cancel task one')),/outcome/);
  }
});

test('targeted recovery coalesces concurrent resumes without starting unrelated writes',async()=>{
  const rows=[make(1),make(2,'save'),make(3)],ran=[];
  let schedule;
  schedule=recoveryQueue(async()=>rows,async id=>{
    ran.push(id);
    if(id==='saved-1'){
      schedule('saved-3');schedule('saved-3');schedule('saved-2');
    }
  },async()=>2);
  assert.equal(await schedule('saved-1'),false);
  assert.deepEqual(ran,['saved-1','saved-3']);
  let count=0;
  const start=recoveryQueue(async()=>rows,async()=>{count++;},async()=>1);
  assert.equal(start(),start());
  await start();
  assert.equal(count,3);
});
