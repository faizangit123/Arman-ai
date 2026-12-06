import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';

// Exercise the same exported queue and registered headless entry with isolated
// Android storage and provider adapters. No mailbox is accessed by this suite.
const compiled=ts.transpileModule(readFileSync(new URL('./mailJobs.ts',import.meta.url),'utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
}).outputText;
function fixture({send,arm=async()=>{},stored=null}={}){
  let task;
  const finishes=[],out={};
  const deps={
    'expo-secure-store':{getItemAsync:async()=>stored,setItemAsync:async(_,value)=>{stored=value;}},
    'expo-notifications':{cancelScheduledNotificationAsync:async()=>{}},
    'react-native':{NativeModules:{ArmanMailWork:{arm,cancel(){},clearRecovery(){},finish:(...args)=>finishes.push(args)}},
      AppRegistry:{registerHeadlessTask:(_,factory)=>{task=factory();}}},
    './mailbox':{sendMail:send},
  };
  runInNewContext(compiled,{exports:out,require:id=>{assert.ok(id in deps,id);return deps[id];},Date,Error});
  return {api:out,fire:()=>task({token:'test',diagnostic:false}),finishes,saved:()=>stored};
}
const review={mailAccount:'google.test',subject:'Scheduling check',request:{body:'Reviewed message'}};
const pending={next:2,items:[{id:1,kind:'send',review,due:Date.now()-1000,state:'waiting'}]};
test('pre-submission network failures get a future Android retry',async()=>{
  const retries=[];
  const f=fixture({stored:JSON.stringify(pending),arm:async(...args)=>retries.push(args),
    send:async()=>{throw Error('Could not reach the mail provider.');}});
  await f.fire();
  assert.equal((await f.api.mailJobs())[0].state,'waiting');assert.equal(retries.length,1);
  assert.ok(retries[0][1]>Date.now());
});
test('a due send from a cold worker and overlapping foreground poll submits exactly once without UI',async()=>{
  let calls=0;
  const f=fixture({stored:JSON.stringify(pending),send:async(draft,interactive)=>{
    assert.equal(interactive,false);assert.equal(draft.request.body,review.request.body);calls++;
    return {text:'provider accepted'};
  }});
  await Promise.all([f.fire(),f.api.runDueMailJobs(()=>{})]);await f.fire();
  assert.equal(calls,1);assert.equal((await f.api.mailJobs())[0].state,'submitted');
});
test('uncertain sends survive restart without automatic replay',async()=>{
  const f=fixture({stored:JSON.stringify(pending),send:async()=>{throw Error('Unconfirmed. Check Sent.');}});
  await f.fire();
  const cold=fixture({stored:f.saved(),send:()=>assert.fail('duplicate submission')});await cold.fire();
  assert.equal((await cold.api.mailJobs())[0].state,'check Sent');
  const interrupted=structuredClone(pending);interrupted.items[0].state='checking';
  const recovered=fixture({stored:JSON.stringify(interrupted),send:()=>assert.fail('replayed interrupted request')});
  await recovered.fire();assert.equal((await recovered.api.mailJobs())[0].state,'check Sent');
});
test('Android registration failure never reports scheduling success and cancelled jobs stay cancelled',async()=>{
  const denied=fixture({arm:async()=>{throw Error('declined');}});
  await assert.rejects(denied.api.addMailJob('send',review,Date.now()+60000),/declined/);
  assert.equal((await denied.api.mailJobs()).length,0);
  const f=fixture({stored:JSON.stringify(pending),send:()=>assert.fail('cancelled submission')});
  await f.api.cancelMailJob(1);await f.fire();assert.equal((await f.api.mailJobs())[0].state,'cancelled');
});
