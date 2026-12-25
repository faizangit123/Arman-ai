import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
import {editFields,editPrompt,proposeEdit} from './reminderEdit.ts';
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
    scheduleNotificationAsync:async request=>{scheduled.push({...request,trigger:{type:'date',value:+request.trigger.date}});return request.identifier;},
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
  assert.equal(scheduled[0].trigger.value,at);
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

test('one-shot edit compares the old notification, replaces one identity and rechecks the trigger after restart',async()=>{
  const now=Date.now(),key='dialogue-'+now,at=now+600000,body='wash brushes';
  const code=ts.transpileModule(readFileSync(new URL('./assistant.ts',import.meta.url),'utf8'),{
    compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  let rows=[],writes=0;
  const bridge={AndroidImportance:{HIGH:4},SchedulableTriggerInputTypes:{DATE:'date'},
    setNotificationChannelAsync:async()=>{},getPermissionsAsync:async()=>({granted:true}),
    getAllScheduledNotificationsAsync:async()=>structuredClone(rows),
    scheduleNotificationAsync:async r=>{
      writes++;
      rows=rows.filter(o=>o.identifier!==r.identifier);
      rows.push({identifier:r.identifier,content:r.content,trigger:{type:'date',value:+r.trigger.date}});
      return r.identifier;
    }};
  function boot(){
    const exports={};
    runInNewContext(code,{exports,require:id=>id==='expo-notifications'?bridge:{}});
    return exports;
  }
  const app=boot();
  await app.scheduleReminder({key,at,body});
  rows[0].trigger.value++;
  await assert.rejects(app.scheduleReminder({key,at,body}),/identity conflict/);
  rows[0].trigger.value=at;
  rows[0].trigger.repeats=true;
  await assert.rejects(app.scheduleReminder({key,at,body}),/identity conflict/);
  delete rows[0].trigger.repeats;
  assert.equal(writes,1);
  const q='Move my brushes reminder to in 40 minutes';
  const proposal={operation:'edit',time:'in 40 minutes',subject:'brushes',replacement:''};
  const fields=editFields(q,JSON.stringify(proposal));
  assert.ok(fields);
  assert.ok(!JSON.stringify(editPrompt(q)).includes(body));
  assert.equal(editFields(q,JSON.stringify({...proposal,replacement:'another task'})),undefined);
  assert.equal(proposeEdit(fields,[...rows,...rows],now),undefined);
  const change=proposeEdit(fields,rows,now);
  assert.deepEqual(change,{key,at:now+2400000,body,replaces:{key,at,body}});
  await assert.rejects(app.scheduleReminder(change,()=>false),/interrupted/);
  await Promise.all([app.scheduleReminder(change),app.scheduleReminder(change)]);
  rows=JSON.parse(JSON.stringify(rows));
  await boot().scheduleReminder(structuredClone(change));
  assert.equal(writes,2);
  assert.equal(rows.length,1);
  assert.equal(rows[0].trigger.value,change.at);
  assert.equal(rows[0].content.data.at,change.at);
  await assert.rejects(boot().scheduleReminder({...change,body:'stale edit'}),/changed before/);
  rows[0].trigger.value=at;
  await assert.rejects(boot().scheduleReminder(change),/identity conflict/);
  rows=[];
  await assert.rejects(boot().scheduleReminder(change),/identity conflict/);
  assert.equal(writes,2);
});

test('queued reminder arguments stay fixed and a late Android write can only be reconciled',async()=>{
  const js=ts.transpileModule(readFileSync(new URL('./assistant.ts',import.meta.url),'utf8'),{
    compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
  }).outputText;
  const {reconcileSchedule}=await import('./scheduleRecovery.ts');
  const rows=[],api={};
  let active=true;
  const store={
    AndroidImportance:{HIGH:4},SchedulableTriggerInputTypes:{DATE:'date'},
    setNotificationChannelAsync:async()=>{},getPermissionsAsync:async()=>({granted:true}),
    getAllScheduledNotificationsAsync:async()=>rows,
    scheduleNotificationAsync:async row=>{
      rows.push({...row,trigger:{type:'date',value:+row.trigger.date}});
      active=false;
      return row.identifier;
    },
  };
  runInNewContext(js,{exports:api,require:k=>k==='expo-notifications'?store:{}});
  const approved={key:'dialogue-702',at:Date.now()+7200000,body:'Pack climbing shoes'};
  const mutable={...approved};
  const queued=api.scheduleReminder(mutable,()=>active);
  mutable.body='A later unapproved subject';
  await assert.rejects(queued,/interrupted/);
  assert.equal(rows.length,1);
  assert.equal(rows[0].content.body,approved.body);
  assert.equal(reconcileSchedule(approved,JSON.parse(JSON.stringify(rows))).state,'confirmed');
  assert.equal(reconcileSchedule(mutable,rows).state,'inspect');
  assert.equal(rows.length,1);
});
