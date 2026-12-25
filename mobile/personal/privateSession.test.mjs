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
  const model=async(q,h,stream,only)=>{assert.equal(only,true);stream('answer');calls.push(h);return 'answer';};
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
  let signal;
  const chat=temporarySession(async(q,_h,emit,_local,options)=>{
    if(q==='old'){
      signal=options.signal;
      return new Promise(r=>{finish=r});
    }
    emit('fresh');return 'fresh';
  });
  const late=chat.reply('old');
  await assert.rejects(chat.reply('double tap'),/Wait/);
  chat.clear();
  assert.equal(signal.aborted,true);
  const next=await chat.reply('new');
  finish('stale');
  assert.equal(await late,undefined);
  assert.deepEqual(next.map(x=>x.body),['new','fresh']);
});
test('Model failure and invalid inputs do not create phantom history',async()=>{
  const chat=temporarySession(async(q,h,emit)=>{assert.deepEqual(h,[]);if(q==='bad')throw Error('offline');emit('ok');return 'ok'});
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

test('temporary history uses verified, scoped local pairs only and stops at exclusions',async()=>{
  const context=[];
  const session=temporarySession(async(_text,h,approve,local,opts)=>{
    assert.equal(local,true);assert.equal(opts.privateSession,true);
    context.push(h);approve('approved');return 'approved';
  });
  await session.reply('A rehearsal is scheduled on Friday.');
  const display=await session.reply('Which day?');
  assert.deepEqual(Object.keys(display[0]),['role','body']);
  const row=context[1][0];
  assert.ok(row.listenerScope);
  assert.equal(row.validUntil-row.at,900000);
  await session.reply('Do not call my sister.');
  await session.reply('A different question.');
  assert.deepEqual(context.slice(-2),[[],[]]);
});
test('an expiring turn cannot be restored by a longer-lived follow-up, redraw or clock rollback',async t=>{
  let now=10000;
  t.mock.method(Date,'now',()=>now);
  const histories=[];
  const session=temporarySession(async(q,h,approve)=>{
    histories.push(h.map(r=>r.body));
    approve(q, q==='first'?10080:Infinity);
    return q;
  });
  await session.reply('first');
  now+=50;
  await session.reply('second');
  assert.equal(session.snapshot().until,10080);
  await session.reply('third');
  assert.deepEqual(histories.at(-1),['first','first','second','second']);
  assert.equal(session.snapshot().rows.length,6);
  now=10080;
  assert.deepEqual(session.snapshot().rows,[]);
  now=10060;
  assert.deepEqual(session.snapshot().rows,[]);
  assert.equal((await session.reply('later')).length,2);
  assert.deepEqual(histories.at(-1),[]);
});

test('a model result cannot reintroduce evidence that expired during a decode',async t=>{
  let now=20000;
  t.mock.method(Date,'now',()=>now);
  const session=temporarySession(async(q,h,approve)=>{
    if(h.length)now+=300;
    approve(q,now+100);
    return q;
  });
  await session.reply('earlier');
  await assert.rejects(session.reply('late'),/Unverified/);
  assert.equal(session.snapshot().until,Infinity);
  assert.equal((await session.reply('fresh')).length,2);
});

test('temporary chat cannot publish unchecked, mismatched, duplicated or stale drafts',async()=>{
  for(const report of [()=>{},f=>f('other'),f=>{f('result');f('result');},f=>f('result',Date.now()-1)]){
    const session=temporarySession(async(_text,history,approve)=>{
      assert.deepEqual(history,[]);report(approve);return 'result';
    });
    await assert.rejects(session.reply('test'),/Unverified/);
    await assert.rejects(session.reply('again'),/Unverified/);
  }
});
