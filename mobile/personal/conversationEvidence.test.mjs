import test from 'node:test';
import assert from 'node:assert/strict';
import {answerScope,conversationContext,expiredTurn,resultPhase} from './conversationEvidence.ts';

test('restored partials never become a complete tool outcome, command or chat premise',()=>{
  const checked=2000000;
  const fact={kind:'summaryCount',scope:'notes',count:0,checked};
  const missing={kind:'failure',state:'unverified',task:'Web'};
  const state=answerScope(fact,[missing],checked+900000,false);
  assert.equal(state.partialResult,true);
  assert.equal(answerScope(fact,[],Infinity,true).partialResult,true);
  assert.deepEqual(answerScope(fact,[{kind:'failure',state:'call refused'}],Infinity,false),{});
  const keep={role:'model',body:'earlier topic'};
  const ask={role:'user',body:'two reads'};
  const reply={role:'model',at:checked,body:'one result',...state};
  const rows=JSON.parse(JSON.stringify([keep,ask,reply]));
  assert.deepEqual(conversationContext(rows,checked+1),[keep]);
  assert.equal(rows[2].body,reply.body);
  assert.equal(resultPhase('Idle','Saved',true,reply.partialResult),'Review');
  assert.equal(resultPhase('Speaking','',true,true),'Speaking');
  assert.equal(resultPhase('Idle','',true,false),'Complete');
});
test('recheck freshness at inference and after restart, including invalid clocks',()=>{
  const row={role:'model',body:'local time',at:10000,validUntil:40000};
  assert.equal(expiredTurn(row,20000),false);
  for(const now of [9999,40000,70000])assert.deepEqual(conversationContext([row],now),[]);
  for(const validUntil of [-1,null,'1',1000000])assert.ok(expiredTurn({...row,validUntil},20000));
  assert.deepEqual(conversationContext([{role:'user',body:'ordinary chat'},row],20000).length,2);
});

test('a withheld dialogue answer preserves only the time-limited listener statement',()=>{
  const correction={role:'user',listenerOnly:true,at:5000,validUntil:905000,body:'The subject changed.'};
  const response={role:'model',body:'withheld',interfaceOnly:true,receipt:{task:'Conversation',outcome:'Wording unverified'}};
  const rows=JSON.parse(JSON.stringify([correction,response]));
  assert.deepEqual(conversationContext(rows,5001),[correction]);
  assert.deepEqual(conversationContext(rows,905000),[]);
  assert.deepEqual(conversationContext([{...correction,receipt:{task:'Review'}}],5001),[]);
});
