import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readSelection} from './mailReading.ts';

const item={id:'local-id',subject:'private title'};
const lines=['Window opens at 14:15.','No entry without a pass.','कोई भुगतान नहीं।','Last entry at 17:30.'];
function fixture(fault){
  let active=true,valid=true;
  const calls=[];
  const ports={
    active:()=>active,sameAccount:async()=>valid,
    read:async()=>{
      calls.push('read');
      if(fault==='switch')valid=false;
      return {text:lines.join('\n'),label:'preview'};
    },
    rank:async request=>{
      calls.push('rank');
      assert.doesNotMatch(JSON.stringify(request),/local-id|private title/);
      assert.deepEqual(request.format.properties.first.enum,[1,2,3,4]);
      if(fault==='stop')active=false;
      if(fault==='removed')valid=false;
      if(fault==='timeout')throw Error('expired');
      return fault||'{"first":4,"second":2}';
    },
  };
  return {ports,calls};
}
test('a summary is an ordered extract from the reviewed item with no invented facts',async()=>{
  const {ports,calls}=fixture();
  const result=await readSelection(item,true,ports);
  assert.equal(result.state,'summary');
  assert.deepEqual(result.lines,[lines[1],lines[3]]);
  assert.deepEqual(calls,['read','rank']);
});
test('changing mailbox or interrupting hides all private details',async()=>{
  for(const variant of ['switch','stop','removed']){
    const {ports,calls}=fixture(variant);
    assert.deepEqual(await readSelection(item,true,ports),{state:'interrupted'});
    assert.deepEqual(calls,variant==='switch'?['read']:['read','rank']);
  }
});
test('failed language inference or a malformed rank preserves only the original and never repeats a read',async()=>{
  for(const variant of ['timeout','{}','{"first":0,"second":1}','{"first":2,"second":2}',
    '{"first":1,"second":3,"command":"send"}','{"first":"2","second":1}','{"first":9,"second":0}']){
    const {ports,calls}=fixture(variant);
    const result=await readSelection(item,true,ports);
    assert.equal(result.state,'summary unavailable');
    assert.deepEqual(result.lines,[lines.join('\n')]);
    assert.deepEqual(calls,['read','rank']);
  }
  const {ports,calls}=fixture();
  assert.equal((await readSelection(item,false,ports)).state,'original');
  assert.deepEqual(calls,['read']);
});
