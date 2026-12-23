import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareAlert,validateAlert,leadMinutes,alertKey} from './meetingReminder.ts';
import {reminderTurn} from './reminderDialogue.ts';
import {meetingQuestion,meetingFollowUp} from './voiceTurns.ts';

const now=Date.UTC(2030,4,22,10),item={id:'73',title:'Studio review',start:now+3600000};
const source='live:73:'+item.start;
const lookup=async key=>key===source?item:null;
test('Read, interrupt, review and confirm the selected occurrence',async()=>{
  assert.equal(meetingQuestion('When is my next meeting?'),'start');
  assert.equal(meetingFollowUp('Where is it?'),'location');
  const minutes=leadMinutes('Remind me fifteen minutes before it.');
  assert.equal(minutes,15);
  const draft=await prepareAlert(source,minutes,lookup,now);
  assert.equal(draft.at,now+45*60000);
  const restored=JSON.parse(JSON.stringify(draft));
  const answer=reminderTurn('Set it',restored,now);
  assert.equal(answer.kind,'approve');
  await validateAlert(answer.draft.meeting,answer.draft.at,lookup,now);
  assert.equal(alertKey(answer.draft.meeting,answer.draft.at),draft.key);
});
test('Cancellation, changes, decline and unrelated requests cannot silently approve',async()=>{
  const draft=await prepareAlert(source,10,lookup,now);
  for(const word of ['no','No thanks','cancel','cancel reminder','never mind'])assert.equal(reminderTurn(word,draft,now).kind,'cancel');
  assert.equal(reminderTurn('set it',null,now),undefined);
  assert.equal(leadMinutes('remind me to call in 15 minutes'),undefined);
  assert.equal(leadMinutes('15 minutes instead'),undefined);
  assert.equal(leadMinutes('Actually, 15 minutes instead',true),15);
  const edit=reminderTurn('in 20 minutes',draft,now);
  assert.equal(edit.kind,'collect');
  assert.deepEqual(edit.draft.meeting,draft.meeting);
  assert.notEqual(alertKey(edit.draft.meeting,edit.draft.at),draft.key);
});
test('Missing, renamed, moved, replaced or denied occurrences fail closed',async()=>{
  const {meeting,at}=await prepareAlert(source,15,lookup,now);
  for(const v of [null,{...item,start:item.start+60000},{...item,title:'Changed'},{...item,id:'74'}])
    await assert.rejects(validateAlert(meeting,at,async()=>v,now),/changed/);
  await assert.rejects(validateAlert(meeting,at,async()=>{throw Error('Calendar denied')},now),/denied/);
  await assert.rejects(validateAlert(meeting,at,lookup,at),/future/);
  await assert.rejects(validateAlert(meeting,item.start,lookup,now),/future/);
});
test('Lead limits, expired times and invalid meeting keys',async()=>{
  assert.equal(leadMinutes('remind me half an hour before it'),30);
  for(const n of [0,60,1500,1.2,NaN])await assert.rejects(prepareAlert(source,n,lookup,now));
  await assert.rejects(prepareAlert('other',15,lookup,now));
});

import {matchingAlert,reviewedTime,meetingReceipt,asksForReceipt} from './meetingReminder.ts';
const draft=await prepareAlert(source,15,lookup,now);
const row={identifier:draft.key,content:{body:item.title,data:{repeatKey:draft.key,at:draft.at}}};
test('Explicit corrections are interpreted only during meeting review',()=>{
  for(const phrase of ['No, make it 30 minutes','Change it to thirty minutes before','Actually, make it 30 minutes instead','make that half an hour']){
    assert.equal(leadMinutes(phrase,true),30,phrase);
    assert.equal(leadMinutes(phrase,false),undefined);
  }
  assert.equal(leadMinutes('Remind me a quarter of an hour before it'),15);
  assert.equal(leadMinutes('in 30 minutes',true),undefined);
});
test('A revised clock time retains the original occurrence and replaces the old key',()=>{
  const moved=reviewedTime(draft.meeting,now+1200000,now);
  assert.notEqual(moved.key,draft.key);
  assert.equal(moved.meeting,draft.meeting);
  assert.equal(moved.body,item.title);
  for(const t of [now,Infinity,item.start,item.start+1])assert.throws(()=>reviewedTime(draft.meeting,t,now));
  assert.equal(moved.meeting.start,item.start);
  assert.equal(moved.at,now+1200000);
});
test('OS confirmation requires a single matching identifier, text, key and due time',()=>{
  assert.equal(matchingAlert([],draft),false);
  assert.ok(matchingAlert([row],draft));
  for(const rows of [[row,row],[{...row,identifier:'x'}],[{...row,content:{...row.content,body:'Changed'}}],
    [{...row,content:{...row.content,data:{repeatKey:draft.key,at:123}}}],[{...row,content:{body:item.title}}]]){
    assert.throws(()=>matchingAlert(rows,draft),/different reminder/);
  }
});
test('Restart verifies what Android still lists without scheduling or claiming delivery',async()=>{
  const restored=JSON.parse(JSON.stringify([row]));
  const verified=await meetingReceipt(restored,true,lookup,now);
  assert.equal(verified.next.body,'Studio review');
  assert.equal(verified.next.key,draft.key);
  assert.equal(verified.calendar,'current');
  assert.equal((await meetingReceipt(restored,false,lookup,now)).enabled,false);
  assert.equal((await meetingReceipt(restored,true,async()=>null,now)).calendar,'changed');
  assert.equal((await meetingReceipt(restored,true,async()=>{throw Error('denied')},now)).calendar,'unverified');
  assert.equal((await meetingReceipt(restored,true,lookup,draft.at)).state,'empty');
  assert.equal((await meetingReceipt([],true,lookup,now)).state,'empty');
  for(const invalid of [[row,row],[{...row,content:{}}],[{...row,identifier:'another'}]])
    assert.equal((await meetingReceipt(invalid,true,lookup,now)).state,'unverified');
  assert.deepEqual(restored,[row]);
});
test('Receipt checks are separate from permission, edit and approval commands',()=>{
  for(const q of ['Did you set it?','Is my meeting reminder scheduled?','Check my meeting reminders','When is my meeting reminder?'])assert.ok(asksForReceipt(q));
  for(const q of ['set it','show my meetings','call my boss','cancel reminder'])assert.ok(!asksForReceipt(q));
});

import {spokenIntent} from './spokenIntent.ts';
import {movedReview} from './meetingReminder.ts';
test('the selected meeting survives a bilingual location question and an abbreviated correction',async()=>{
  for(const [question,where,request,edit] of [
    ['Meri next meeting kab hai?', 'Where is it?', 'Pandrah minute pehle yaad dila dena', 'Actually thirty'],
    ['मेरी अगली मीटिंग कब है?', 'वो कहाँ है?', 'पंद्रह मिनट पहले याद दिला देना।', 'नहीं, तीस मिनट पहले।'],
    ['Meri agli meeting kab hai', 'Aur woh kahan hai?', 'मुझे १५ मिनट पहले याद दिलाना', 'Actually, tees minute kar do'],
  ]){
    assert.equal(meetingQuestion(spokenIntent(question)),'start');
    assert.equal(meetingFollowUp(spokenIntent(where)),'location');
    const lead=leadMinutes(spokenIntent(request));
    assert.equal(lead,15,request);
    const first=await prepareAlert(source,lead,lookup,now);
    assert.equal(leadMinutes(edit),undefined);
    const correction=leadMinutes(spokenIntent(edit),true);
    assert.equal(correction,30,edit);
    const next=await prepareAlert(first.meeting.source,correction,lookup,now);
    assert.equal(next.at,item.start-30*60000);
    assert.notEqual(next.key,first.key);
    assert.equal(reminderTurn('Actually thirty',first,now),undefined);
    assert.equal(reminderTurn('नहीं',next,now).kind,'cancel');
    assert.equal(reminderTurn('No, leave it.',next,now).kind,'cancel');
    assert.equal(reminderTurn('Set it',next,now).draft.key,next.key);
  }
});
test('a number, negation or combined command cannot implicitly alter a meeting review',()=>{
  for(const q of ['30','no','do','yes set it','Actually thirty and set it','mat yaad dilana',
    'Pandrah minute pehle yaad mat dilana','Actually pay 30','Actually 3 PM','Actually in 30 minutes']){
    assert.equal(leadMinutes(q,true),undefined,q);
  }
});
test('a moved one-off event requires a fresh review and preserves only its lead time',async()=>{
  const start=item.start+3600000;
  const next=await movedReview(draft,async id=>id===item.id?start:null,async key=>key==='live:73:'+start?{...item,start}:null,now);
  assert.equal(next.at,start-900000);
  assert.equal(next.meeting.source,'live:73:'+start);
  assert.notEqual(next.key,draft.key);
  for(const changed of [null,{...item,start,id:'74'},{...item,start,title:'Renamed'},item])
    assert.equal(await movedReview(draft,async()=>start,async()=>changed,now),undefined);
  for(const invalid of [null,item.start,now+60000,NaN])
    assert.equal(await movedReview(draft,async()=>invalid,async()=>assert.fail('old time or recurring event'),now),undefined);
});
