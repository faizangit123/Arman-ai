import test from 'node:test';
import assert from 'node:assert/strict';
import {isolatedDeadline} from './isolatedDeadline.mjs';

test('host deadlines do not reuse late replies or overlap workers',async()=>{
  for(const fail of [false,true]){
    const gate=isolatedDeadline();
    let resolve,reject;
    const pending=new Promise((a,b)=>{resolve=a;reject=b;});
    assert.equal(await gate.start(3,()=>pending),undefined);
    await assert.rejects(gate.start(5,()=>null),/Invalid trial/);
    if(fail)reject(Error('late failure'));
    else resolve('unpublished');
    const result=await gate.finish();
    assert.equal(result.late,true);
    assert.equal(result.failed,fail);
    assert.ok(!JSON.stringify(result).includes('unpublished'));
  }
});
test('a completed host assessment is counted once',async()=>{
  const gate=isolatedDeadline();
  assert.deepEqual(await gate.finish(),{});
  assert.equal(await gate.start(1000,()=>true),true);
  const result=await gate.finish();
  assert.equal(result.late,false);
  assert.equal(result.failed,false);
});
