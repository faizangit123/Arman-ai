import test from 'node:test';
import assert from 'node:assert/strict';
import {revisedClock} from './revisedClock.ts';
import {pendingScheduleCheck,reconcilePeers,reconcileSchedule} from './scheduleRecovery.ts';
const now=Date.now(),key='studio-'+now;
const before={key,at:now+400000,body:'Water pots'};
const edited={...before,at:now+900000,replaces:before};
const row=({at,body,key})=>({identifier:key,trigger:{type:'date',value:at},content:{body,data:{repeatKey:key,at}}});
test('peer recovery uses the full live identity, suppresses collisions and preserves unscheduled siblings',()=>{
  const pending={key:'dialogue-31',body:'Drums',at:now+4000};
  const absent={key:'dialogue-32',body:'Meter',at:now-100};
  const unknown={key:'dialogue-33',body:'Clarinet'};
  const peers=[absent,pending,unknown];
  for(const live of [[row(pending)],[row(pending),row(pending)],[row({...pending,body:'new body'})]]){
    const result=reconcilePeers(peers,live,now);
    assert.deepEqual(result.remaining,[absent,unknown]);
    const exact=live.length===1&&live[0].content.body===pending.body;
    assert.deepEqual(result.confirmed,exact?[pending.key]:[]);
    assert.deepEqual(result.conflicts,exact?[]:[pending.key]);
  }
  assert.deepEqual(reconcilePeers(peers,[],now).remaining,peers);
});

test('restart distinguishes an uncommitted edit from an Android write completed before checkpoint',()=>{
  const draft=JSON.parse(JSON.stringify(edited));
  assert.deepEqual(reconcileSchedule(draft,[row(before)],now),{state:'continue',draft});
  assert.deepEqual(reconcileSchedule(draft,[row(edited)],now),{state:'confirmed',draft:null,key,at:draft.at});
  assert.equal(reconcileSchedule(before,[row(before)],now).state,'confirmed');
  assert.equal(reconcileSchedule(before,[],now).state,'continue');
  for(const rows of [[],[row(before),row(edited)],[row({...edited,body:'other'})],
    [{...row(edited),trigger:{type:'date',value:before.at}}],[{...row(edited),identifier:'stray'}]]){
    assert.deepEqual(reconcileSchedule(draft,rows,now),{state:'inspect',draft:null});
  }
  assert.equal(reconcileSchedule(draft,[row(edited)],edited.at+1).state,'inspect');
});
test('time-only edit retains a later calendar day and rejects invalid or past times',()=>{
  const anchor=+new Date(2030,2,24,10,30);
  const future=+new Date(2030,2,28,9,15);
  assert.equal(revisedClock(future,12,45,anchor),+new Date(2030,2,28,12,45));
  assert.equal(revisedClock(anchor+60000,8,45,anchor),undefined);
  assert.equal(revisedClock(future,24,0,anchor),undefined);
});

test('a new hour alone cannot move a reviewed day and a Hindi date can explicitly replace it',async()=>{
  const {proposeEdit}=await import('./reminderEdit.ts');
  const base=+new Date(2030,4,12,9,20);
  const initial=+new Date(2030,4,15,16,10);
  const record=row({...before,at:initial});
  const revised=time=>proposeEdit({subject:'pots',time,replacement:''},[record],base);
  assert.equal(revised('at 5 pm').at,+new Date(2030,4,15,17));
  assert.equal(revised('कल शाम ६ बजे').at,+new Date(2030,4,13,18));
  assert.equal(revised('7'),undefined);
  assert.equal(revised('शाम ६ बजे').at,+new Date(2030,4,15,18));
  assert.equal(revised('subah 9 baje').at,+new Date(2030,4,15,9));
  assert.equal(revised('in 25 minutes').at,base+1500000);
});

test('pending voice corrections retain the same date and record after a topic change',async()=>{
  const {reminderTurn}=await import('./reminderDialogue.ts');
  const base=+new Date(2030,4,12,9,20), later=+new Date(2030,4,16,15,0);
  const previous={...edited,at:later};
  assert.equal(reminderTurn('what is photosynthesis?',previous,base),undefined);
  for(const fragment of ['actually, at 7 pm','शाम ७ बजे','shaam 7 baje']){
    assert.deepEqual(reminderTurn(fragment,previous,base),{kind:'collect',
      draft:{...previous,at:+new Date(2030,4,16,19)}});
  }
  assert.equal(reminderTurn('tomorrow at 7 pm',previous,base).draft.at,+new Date(2030,4,13,19));
  assert.equal(reminderTurn('in 40 minutes',previous,base).draft.at,base+2400000);
  assert.equal(previous.at,later);
});

test('a failed lookup retains only review data and an expired alert cannot reopen',()=>{
  const pending=pendingScheduleCheck({...edited,approval:true,replaces:{...before,approval:true}});
  assert.deepEqual(pending,edited);
  assert.equal(pendingScheduleCheck({...edited,replaces:{...before,key:'other'}}),null);
  assert.equal(pendingScheduleCheck({...before,meeting:{}}),null);
  assert.equal(reconcileSchedule(before,[],before.at).state,'inspect');
  assert.equal(reconcileSchedule(pending,[row(edited)],now).state,'confirmed');
});

test('an uncertain schedule read preserves edited batch identity through another focus change without approval',async()=>{
  const {restorePeers,reminderTarget}=await import('./reminderDialogue.ts');
  const item={key:'dialogue-819',ordinal:2,revision:3,body:'collect glasses',at:now+800000,
    revisedTime:'in 14 minutes',origin:{clause:'remind me in 30 minutes to collect glasses',
      time:'in 30 minutes',subject:'collect glasses'}};
  const failed=pendingScheduleCheck({...item,approval:true,requestedAction:'save',
    origin:{...item.origin,extra:'ignore'}});
  assert.deepEqual(failed,item);
  const restored=pendingScheduleCheck(JSON.parse(JSON.stringify(failed)));
  const read=reconcileSchedule(restored,[],now);
  assert.equal(read.state,'continue');
  const sibling={key:'dialogue-821',body:'collect keys',ordinal:0};
  const rows=restorePeers([read.draft],sibling.key);
  assert.deepEqual(rows,[item]);
  assert.equal(reminderTarget('third',[sibling,...rows]),rows[0]);
  assert.deepEqual(restorePeers([read.draft],restored.key),[]);
  assert.equal(reconcileSchedule(restored,[row(item)],now).state,'confirmed');
});

test('cold restoration retires a committed sibling permission card even with an untimed focus',async()=>{
  const ts=(await import('typescript')).default;
  const {runInNewContext}=await import('node:vm');
  const {readFileSync}=await import('node:fs');
  const {restorePeers}=await import('./reminderDialogue.ts');
  const source=readFileSync(new URL('./App.tsx',import.meta.url),'utf8');
  const body=source.slice(source.indexOf('      let restoredReminder:'),source.indexOf('      agendaList.current=Array.isArray(session.agendaList)'));
  const cards=source.slice(source.indexOf('        const pending:BlockedAction=JSON.parse(savedPhone);'),source.indexOf('        // Opening the camera, dialer or overlay'));
  assert.ok(body.includes('reconcilePeers')&&cards.includes('retiredReminderKeys'));
  const code=ts.transpileModule('(async()=>{'+body+'{'+cards+'}})()',{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText;
  const peer=(ordinal,subject)=>({key:'dialogue-'+(90+ordinal),ordinal,revision:1,body:subject,at:now+600000,
      origin:{subject,time:'in ten minutes',clause:'remind me in ten minutes to '+subject}});
  const done=peer(1,'return theatre books'),pending=peer(2,'sort photos');
  const focus={...peer(0,'water the fern'),at:undefined};
  for(const scenario of ['exact','renamed','read failed','untouched','unrelated']){
    let reads=0,cleared=0;
    const blockedPhone={current:null},reminderDraft={},reminderPeers={};
    const action={kind:'reminder',reminder:scenario==='unrelated'?pending:done};
    await runInNewContext(code,{
      active:true,session:{reminderDraft:focus,reminderPeers:[done,pending]},uncheckedSchedule:{},
      pendingScheduleCheck,restorePeers,reconcileSchedule,reconcilePeers,reminderDraft,reminderPeers,
      Notifications:{getAllScheduledNotificationsAsync:async()=>{
        reads++;
        if(scenario==='read failed')throw Error('offline');
        return scenario==='untouched'?[]:[row(scenario==='renamed'?{...done,body:'other'}:done)];
      }},setScheduled(){},setHistoryWarning(){},savedPhone:JSON.stringify({action}),blockedPhone,
      setPhonePending(){},setTab(){},rememberBlocked:async value=>{assert.equal(value,null);cleared++;},
    });
    assert.equal(reads,1);
    assert.equal(reminderDraft.current,focus);
    assert.equal(reminderPeers.current.at(-1).key,pending.key);
    assert.equal(reminderPeers.current.length,['untouched','read failed'].includes(scenario)?2:1);
    const retained=['untouched','unrelated'].includes(scenario);
    assert.equal(!!blockedPhone.current,retained);
    assert.equal(cleared,retained?0:1);
  }
});
