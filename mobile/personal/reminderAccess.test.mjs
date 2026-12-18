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
  await assert.rejects(api.scheduleReminder({body:'Expired',at:Date.now()-1}),/time has passed/);
});
