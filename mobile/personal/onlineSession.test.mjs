import test from 'node:test';
import assert from 'node:assert/strict';
import {endOnlineSession,startOnlineTurn} from './onlineSession.ts';

test('online context is limited to this connection and completed exchanges',()=>{
  endOnlineSession();
  startOnlineTurn('private legacy turn',false).finish('private result');
  assert.deepEqual(startOnlineTurn('new',true).history,[]);
  for(let i=1;i<=4;i++)startOnlineTurn('q'+i,true).finish('a'+i);
  const pending=startOnlineTurn('q5',true);
  assert.deepEqual(pending.history.map(t=>t.content),['q2','a2','q3','a3','q4','a4']);
  endOnlineSession();
  pending.finish('late reply');
  assert.deepEqual(startOnlineTurn('new session',true).history,[]);
});
