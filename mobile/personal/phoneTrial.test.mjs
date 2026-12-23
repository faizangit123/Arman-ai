import {test} from 'node:test';
import assert from 'node:assert/strict';
import {measurePlanner} from './phoneTrial.ts';
test('on-device trial distinguishes wrong decisions from recovery and measures all attempts',async()=>{
  const rows=[];
  let time=0;
  const run=await measurePlanner(async()=>({engine:'fixture',selection:{tools:['umbrella'],city:'Z',from:'',day:'today',language:'en'}}),
    new AbortController().signal,row=>rows.push(row),()=>time+=100);
  assert.equal(run.raw,0);
  assert.equal(run.guarded,7);
  assert.equal(run.extraEffects,6);
  assert.equal(rows.length,7);
  assert.equal(run.median,100);
});
test('leaving during a local model check drops the partial score',async()=>{
  const job=new AbortController();
  const score=await measurePlanner(async()=>{job.abort();return {engine:'fixture'};},job.signal,()=>assert.fail());
  assert.equal(score,undefined);
});
