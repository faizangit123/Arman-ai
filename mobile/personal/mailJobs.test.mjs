import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
import {PhoneAccessNeeded} from './phoneAccess.ts';

// Exercise the same exported queue and registered headless entry with isolated
// Android storage and provider adapters. No mailbox is accessed by this suite.
const compiled=ts.transpileModule(readFileSync(new URL('./mailJobs.ts',import.meta.url),'utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
}).outputText;
function fixture({send,arm=async()=>{},stored=null,alerts=false}={}){
  let task;
  const finishes=[],notices=[],out={};
  const deps={
    'expo-secure-store':{getItemAsync:async key=>key==='mail.jobAlerts'?(alerts?'yes':'no'):stored,setItemAsync:async(_,value)=>{stored=value;}},
    'expo-notifications':{cancelScheduledNotificationAsync:async()=>{},scheduleNotificationAsync:async request=>notices.push(request)},
    'react-native':{NativeModules:{ArmanMailWork:{arm,cancel(){},clearRecovery(){},finish:(...args)=>finishes.push(args)}},
      AppRegistry:{registerHeadlessTask:(_,factory)=>{task=factory();}}},
    './mailbox':{sendMail:send},
    './phoneAccess':{PhoneAccessNeeded},
  };
  runInNewContext(compiled,{exports:out,require:id=>{assert.ok(id in deps,id);return deps[id];},Date,Error});
  return {api:out,fire:()=>task({token:'test',diagnostic:false}),finishes,notices,saved:()=>stored};
}
const review={mailAccount:'google.test',subject:'Scheduling check',request:{body:'Reviewed message'}};
const pending={next:2,items:[{id:1,kind:'send',review,due:Date.now()-1000,state:'waiting'}]};
test('an opted-in closed-app update keeps the subject and recipient off the lock screen and never replays a completed job',async()=>{
  const f=fixture({alerts:true,stored:JSON.stringify(pending),send:async()=>({text:'Provider accepted this reviewed email.'})});
  await f.fire();await f.fire();
  assert.equal(f.notices.length,1);
  assert.equal(f.notices[0].trigger.channelId,'mail-task-updates');
  assert.ok(!JSON.stringify(f.notices[0]).includes(review.subject));
  assert.equal((await f.api.mailJobs())[0].detail,'Provider accepted this reviewed email.');
});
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
  await f.api.cancelMailJob((await f.api.mailJobs())[0],()=>true);await f.fire();assert.equal((await f.api.mailJobs())[0].state,'cancelled');
});

test('mail controls compare the displayed revision, fail closed after interruption and cannot replay a send',async()=>{
  const follow={...pending.items[0],kind:'follow',thread:'chain',message:'ref',state:'needs attention'};
  const arms=[];
  const f=fixture({stored:JSON.stringify({next:3,items:[follow,{...pending.items[0],id:2}]}),arm:async id=>arms.push(id)});
  const [send,check]=await f.api.mailJobs();
  await assert.rejects(f.api.cancelMailJob({...send,due:send.due+1},()=>true));
  await assert.rejects(f.api.cancelMailJob(send,()=>false));
  await assert.rejects(f.api.retryReplyCheck(send,()=>true));
  await assert.rejects(f.api.retryReplyCheck({...check,thread:'changed'},()=>true));
  await assert.rejects(f.api.retryReplyCheck(check,()=>false));
  assert.deepEqual(arms,[]);
  const retry=await f.api.retryReplyCheck(check,()=>true);
  assert.equal(retry.state,'waiting');
  await assert.rejects(f.api.retryReplyCheck(check,()=>true));
  assert.deepEqual(arms,[1]);
  const removed=await f.api.cancelMailJob(send,()=>true);
  assert.equal(removed.state,'cancelled');
  await assert.rejects(f.api.cancelMailJob(send,()=>true));
});
