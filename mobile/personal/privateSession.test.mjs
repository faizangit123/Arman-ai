import test from 'node:test';
import assert from 'node:assert/strict';
import {temporarySession,nameFromSpeech} from './privateSession.ts';
test('Only final names reach the editable field, never partial or skipped phrases',()=>{
  let calls=0;
  const parse=(s,expecting)=>{assert.equal(expecting,true);calls++;return s==='skip'?{skip:true}:s==='unusable'?undefined:{name:s};};
  assert.equal(nameFromSpeech('Ar',false,parse),undefined);
  assert.equal(calls,0);
  assert.equal(nameFromSpeech('skip',true,parse),undefined);
  assert.equal(nameFromSpeech('unusable',true,parse),undefined);
  assert.equal(nameFromSpeech('Arman',true,parse),'Arman');
});
test('Temporary model calls force phone-only inference and share no other history',async()=>{
  const calls=[];
  const model=async(q,h,stream,only)=>{assert.equal(only,true);assert.equal(stream,undefined);calls.push(h);return 'answer';};
  const chat=temporarySession(model);
  const first=await chat.reply('First');
  first[0].body='External mutation';
  await chat.reply('Follow up');
  assert.deepEqual(calls[0],[]);
  assert.equal(calls[1][0].body,'First');
  for(let i=0;i<12;i++)assert.ok((await chat.reply('next')).length<=20);
  assert.equal(calls.at(-1).length,6);
  await temporarySession(model).reply('new session');
  assert.deepEqual(calls.at(-1),[]);
  chat.clear();await chat.reply('after clear');
  assert.deepEqual(calls.at(-1),[]);
});
test('Clearing during inference drops late output and preserves a new request',async()=>{
  let finish;
  const chat=temporarySession(async q=>q==='old'?new Promise(r=>{finish=r}):'fresh');
  const late=chat.reply('old');
  await assert.rejects(chat.reply('double tap'),/Wait/);
  chat.clear();
  const next=await chat.reply('new');
  finish('stale');
  assert.equal(await late,undefined);
  assert.deepEqual(next.map(x=>x.body),['new','fresh']);
});
test('Model failure and invalid inputs do not create phantom history',async()=>{
  const chat=temporarySession(async(q,h)=>{assert.deepEqual(h,[]);if(q==='bad')throw Error('offline');return 'ok'});
  for(const q of ['   ','x'.repeat(2001),'bad'])await assert.rejects(chat.reply(q));
  assert.equal((await chat.reply('retry')).length,2);
});
import {describeReviewedPhoto} from './privateSession.ts';
test('Photo review uses one local image and never treats missing labels as a negative finding',async()=>{
  let calls=0;
  const describe=async uri=>{assert.equal(uri,'local');calls++;return 'On this phone, I can pick out these details: Dog, Grass.';};
  await assert.rejects(describeReviewedPhoto('','Is there a dog?',describe));
  assert.equal(calls,0);
  assert.match(await describeReviewedPhoto('local','Is there a dog?',describe),/possible match/);
  assert.match(await describeReviewedPhoto('local','Is there a cat?',describe),/can’t confirm/);
  assert.match(await describeReviewedPhoto('local','How old is it?',describe),/only check basic labels/);
  assert.equal(calls,3);
});
