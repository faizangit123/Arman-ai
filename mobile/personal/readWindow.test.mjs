import test from 'node:test';
import assert from 'node:assert/strict';
import {readWindow} from './readWindow.ts';

test('source window keeps timely siblings, prevents late publication and closes before another request',async()=>{
  let called=0,time=0;
  const window=readWindow(new AbortController().signal,100,()=>time);
  const one=await window.admit(async()=>{called++;return {checked:51};});
  let release;
  const slow=window.admit(()=>new Promise(resolve=>{called++;release=resolve;}));
  time=101;release({checked:52});
  await assert.rejects(slow,{code:'TIMEOUT'});
  await assert.rejects(window.admit(async()=>called++),{code:'TIMEOUT'});
  assert.equal(one.checked,51);
  assert.equal(called,2);
});
test('independent reads can be stopped together even when native never settles',async()=>{
  const source=new AbortController();
  const w=readWindow(source.signal,60000);
  const active=[1,2,3].map(()=>w.admit(()=>new Promise(()=>{})));
  source.abort();
  for(const job of active)await assert.rejects(job,{code:'STOPPED'});
  await assert.rejects(w.admit(()=>assert.fail('stopped')),{code:'STOPPED'});
});
test('preserve provider denials and never reissue timed-out work',async()=>{
  const w=readWindow(new AbortController().signal,50);
  await assert.rejects(w.admit(async()=>{throw Object.assign(new Error(),{code:'HTTP_403'});}),{code:'HTTP_403'});
  let count=0;
  await assert.rejects(w.admit(()=>new Promise(()=>count++)),{code:'TIMEOUT'});
  assert.equal(count,1);
});
