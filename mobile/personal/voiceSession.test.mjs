import test from 'node:test';
import assert from 'node:assert/strict';
import {VoiceSession, ConversationWrites, closesPanel, microphoneIssue} from './voiceSession.ts';

test('ending a session invalidates pending permission and keeps the next start exclusive',()=>{
  const session=new VoiceSession();
  const old=session.begin();
  assert.equal(session.begin(),undefined);
  session.cancel();
  const fresh=session.begin();
  session.finishStart(old);
  assert.equal(session.owns(old),false);
  assert.equal(session.owns(fresh),true);
  assert.equal(session.begin(),undefined);
  session.finishStart(fresh);
  assert.notEqual(session.begin(),undefined);
});

test('an old recognizer check cannot reopen after cancellation, even if a new session is active',async()=>{
  const session=new VoiceSession();
  session.begin();
  const wait=Promise.withResolvers();
  const checking=session.check(()=>wait.promise,()=>true);
  session.cancel();
  session.begin();
  wait.resolve('ready');
  assert.equal(await checking,undefined);
  assert.equal(await session.check(async()=>'ready',()=>true),'ready');
});

test('foreground and playback ownership are required before and after the native check',async()=>{
  const session=new VoiceSession();
  let active=false;
  assert.equal(await session.check(()=>assert.fail('background capture'),()=>active),undefined);
  active=true;
  const result=session.check(async()=>'ready',()=>active);
  active=false;
  assert.equal(await result,undefined);
  for(const status of ['denied','muted','locked','background']){
    assert.equal(await session.check(async()=>status,()=>true),status);
    assert.equal(Boolean(microphoneIssue(status)),['denied','muted'].includes(status));
  }
});

test('only panel dismissal stops move the compact window to the background',()=>{
  for(const reason of ['hide','quit','revoked','unavailable'])assert.equal(closesPanel(reason),true);
  for(const reason of ['locked','muted','window'])assert.equal(closesPanel(reason),false);
});

test('a newly expanded root waits for the last saved exchange and never retries a failed write',async()=>{
  const queue=new ConversationWrites(),pending=Promise.withResolvers();
  const order=[];
  const first=queue.write(async()=>{order.push('compact');await pending.promise;});
  const failed=queue.write(async()=>{order.push('failed');throw Error('storage unavailable');});
  const rejected=assert.rejects(failed,/storage unavailable/);
  const second=queue.write(async()=>{order.push('follow-up');});
  const restored=queue.read(async()=>order.slice());
  await Promise.resolve();
  assert.deepEqual(order,['compact']);
  pending.resolve();
  await Promise.all([first,rejected,second]);
  assert.deepEqual(await restored,['compact','failed','follow-up']);
});
