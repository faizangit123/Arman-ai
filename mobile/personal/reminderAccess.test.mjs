import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
import {PhoneAccessNeeded} from './phoneAccess.ts';

test('a meeting reminder retains its authorized time after denial and only schedules once',async()=>{
  const code=ts.transpileModule(readFileSync(new URL('./assistant.ts',import.meta.url),'utf8'),{
    compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
  }).outputText;
  const scheduled=[];
  let granted=false,canAskAgain=true,prompts=0;
  const notifications={
    AndroidImportance:{HIGH:4},SchedulableTriggerInputTypes:{DATE:'date'},
    setNotificationChannelAsync:async()=>{},
    getPermissionsAsync:async()=>({granted,canAskAgain}),
    requestPermissionsAsync:async()=>{prompts++;return {granted,canAskAgain};},
    getAllScheduledNotificationsAsync:async()=>scheduled,
    scheduleNotificationAsync:async request=>{scheduled.push({...request,identifier:'meeting-1'});return 'meeting-1';},
  };
  const api={};
  runInNewContext(code,{exports:api,require:id=>id==='expo-notifications'?notifications:id==='./phoneAccess'?{PhoneAccessNeeded}:{}});
  const at=Date.now()+3600000;
  let pending;
  await assert.rejects(api.remindBeforeMeeting('Design review',at,'original-event'),error=>{
    assert.ok(error instanceof PhoneAccessNeeded);
    pending=JSON.parse(JSON.stringify(error.pending));
    return pending.access==='Notifications' && pending.action.kind==='reminder';
  });
  assert.equal(scheduled.length,0);
  assert.equal(prompts,1);
  canAskAgain=false;
  await assert.rejects(api.scheduleReminder(pending.action.reminder),PhoneAccessNeeded);
  assert.equal(prompts,1);
  assert.equal(scheduled.length,0);
  granted=true;
  await Promise.all([api.scheduleReminder(pending.action.reminder),api.scheduleReminder(pending.action.reminder)]);
  assert.equal(prompts,1);
  assert.equal(scheduled.length,1);
  assert.equal(+scheduled[0].trigger.date,at);
  assert.equal(scheduled[0].content.body,'Design review');
  await assert.rejects(api.remindBeforeMeeting('Other meeting',at,'original-event'),/identity conflict/);
  await assert.rejects(api.scheduleReminder({...pending.action.reminder,at:at+60000}),/identity conflict/);
  await assert.rejects(api.scheduleReminder({...pending.action.reminder,key:'next'},()=>false),/interrupted/);
  assert.equal(scheduled.length,1);
  await assert.rejects(api.scheduleReminder({body:'Expired',at:Date.now()-1}),/time has passed/);
});

import * as meeting from './meetingReminder.ts';
test('a corrected meeting review survives denial, duplicate taps and a lost Android acknowledgement',async()=>{
  const code=ts.transpileModule(readFileSync(new URL('./assistant.ts',import.meta.url),'utf8'),{
    compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
  }).outputText;
  const scheduled=[];
  let granted=false,writes=0;
  const notifications={
    AndroidImportance:{HIGH:4},SchedulableTriggerInputTypes:{DATE:'date'},
    setNotificationChannelAsync:async()=>{},getPermissionsAsync:async()=>({granted,canAskAgain:false}),
    getAllScheduledNotificationsAsync:async()=>structuredClone(scheduled),
    scheduleNotificationAsync:async request=>{
      writes++;scheduled.push(request);throw Error('Lost acknowledgement');
    },
  };
  const event={id:'32',start:Date.now()+7200000,title:'Library'};
  const source='live:32:'+event.start;
  const readOccurrence=async key=>key===source?event:null;
  const spec=await meeting.prepareAlert(source,30,readOccurrence);
  function boot(){
    const api={};
    runInNewContext(code,{exports:api,require:id=>({
      'expo-notifications':notifications,'./phoneAccess':{PhoneAccessNeeded},
      './meetingReminder':meeting,'./meetingPrep':{readOccurrence},
    })[id]??{}});
    return api;
  }
  const app=boot();
  await assert.rejects(app.scheduleReminder(spec),PhoneAccessNeeded);
  granted=true;
  const results=await Promise.allSettled([app.scheduleReminder(spec),app.scheduleReminder(spec)]);
  assert.deepEqual(results.map(r=>r.status),['rejected','fulfilled']);
  await boot().scheduleReminder(structuredClone(spec));
  assert.equal(writes,1);
  assert.equal(scheduled[0].identifier,spec.key);
  assert.equal(+scheduled[0].trigger.date,spec.at);
  assert.equal((await meeting.meetingReceipt(scheduled,true,readOccurrence)).count,1);
  event.start+=60000;
  await assert.rejects(app.scheduleReminder(spec),meeting.MeetingChanged);
  assert.equal(writes,1);
});
