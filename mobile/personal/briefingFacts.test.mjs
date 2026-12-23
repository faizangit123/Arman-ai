import test from 'node:test';
import assert from 'node:assert/strict';
import {briefingFacts,briefingScope} from './briefingFacts.ts';
import {beginBriefing,newReadTask,executeReads,verifiedReads,restoreReads,taskPending} from './readTask.ts';
import {checkedReply,phoneClock} from './semanticReply.ts';
import {speechExpiry} from './replyDelivery.ts';

const options={save:async()=>{},cancelled:()=>false,progress:()=>{}};
const result=tool=>({tool,count:0,checked:Date.now(),preview:'checked empty'});
test('typed empty, unchecked string, wrong tool, stale and missing are different outcomes',async()=>{
  for(const wrong of ['looks successful',{...result('notes')},{...result('inbox'),checked:1},
    {...result('inbox'),count:-1},{...result('inbox'),preview:'  '},undefined]){
    const task=beginBriefing(newReadTask(['notes','inbox']));
    await executeReads(task,{...options,read:async key=>key==='notes'?result(key):wrong});
    assert.deepEqual(verifiedReads(task),['notes']);
    assert.equal(taskPending(task),true);
    const facts=briefingFacts(task,briefingScope(task));
    assert.equal(facts[0].count,0);
    assert.equal(facts[1].kind,'failure');
    assert.equal(facts[1].count,undefined);
    assert.equal(speechExpiry(facts),facts[0].checked+900000);
    assert.equal(checkedReply(facts[0],'I see 0 notes.',facts[0].checked+900000),undefined);
  }
});
test('retry after persistence reuses receipts for completed steps and ignores the superseded scope',async()=>{
  const task=beginBriefing(newReadTask(['notes','inbox']));
  const first=briefingScope(task);
  await executeReads(task,{...options,read:async key=>key==='notes'?result(key):''});
  const restored=beginBriefing(restoreReads(JSON.parse(JSON.stringify(task))));
  const calls=[];
  await executeReads(restored,{...options,read:async key=>{calls.push(key);return result(key);}});
  assert.deepEqual(calls,['inbox']);
  assert.equal(briefingFacts(restored,first)[0].kind,'failure');
  assert.equal(taskPending(restored),false);
  const binding=briefingScope(restored);
  const fact=briefingFacts(restored,binding).find(item=>item.scope==='inbox');
  assert.equal(checkedReply(fact,'I see 0 inbox previews.'),'I see 0 inbox previews.');
  for(const text of ['You have 0 inbox messages.','There are 0 total inbox previews.','I see 0 important inbox previews.'])
    assert.equal(checkedReply(fact,text),undefined);
  restored.cancelled=true;
  assert.deepEqual(briefingFacts(restored,binding).map(item=>item.kind),['failure']);
});
test('checked clock expires independently of other sources and cannot be copied to another task',async()=>{
  const task=beginBriefing(newReadTask(['clock','preferences']));
  await executeReads(task,{...options,read:async key=>{
    const clock=phoneClock();
    return key==='clock'?{tool:key,preview:clock.value,checked:clock.checked,count:1}:result(key);
  }});
  const key=briefingScope(task);
  assert.equal(briefingFacts(task,key)[0].kind,'detail');
  assert.deepEqual(briefingFacts(task,key,Date.now()+31000).map(v=>v.kind),['summaryCount','failure']);
  task.receipts.preferences.task='wrong';
  assert.deepEqual(verifiedReads(task),['clock']);
});

test('an explicit recovery expires the clock alone while the notes receipt stays current',async()=>{
  const task=beginBriefing(newReadTask(['clock','notes']));
  await executeReads(task,{...options,read:async key=>{
    const clock=phoneClock();
    return key==='clock'?{tool:key,preview:clock.value,checked:clock.checked,count:1}:result(key);
  }});
  beginBriefing(task,Date.now()+31000);
  assert.deepEqual(verifiedReads(task),['notes']);
  assert.equal(task.results.clock,undefined);
  const calls=[];
  await executeReads(task,{...options,read:async key=>{calls.push(key);const c=phoneClock();return {tool:key,count:1,checked:c.checked,preview:c.value};}});
  assert.deepEqual(calls,['clock']);
  beginBriefing(task,Date.now()+900001);
  assert.deepEqual(verifiedReads(task),[]);
});

test('cancelling a stalled phone branch releases the worker and discards late evidence',async()=>{
  const task=beginBriefing(newReadTask(['notes','inbox']));
  const controller=new AbortController(),measured=[];
  let finish;
  const wait=new Promise(resolve=>{finish=resolve;});
  const work=executeReads(task,{...options,signal:controller.signal,workers:1,
    read:()=>wait,measured:row=>measured.push(row)});
  await new Promise(resolve=>setImmediate(resolve));
  controller.abort();
  await work;
  assert.equal(task.cancelled,true);
  assert.equal(measured[0].started,1);
  finish(result('notes'));
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(verifiedReads(task),[]);
});
