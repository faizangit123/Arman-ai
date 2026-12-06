import test from 'node:test';
import assert from 'node:assert/strict';
import {requestedReads,checkedReadPlan} from './devicePlan.ts';

test('a compound read plan cannot add a data source or approve an external write',()=>{
  const allowed=requestedReads('Please show my reminders and the current time');
  assert.deepEqual(allowed,['reminders','clock']);
  assert.deepEqual(checkedReadPlan('{"steps":["clock","reminders"]}',allowed),['clock','reminders']);
  for(const raw of ['garbage','{"steps":["notes","clock"]}','{"steps":["clock","clock"]}','{"steps":["send","clock","reminders"]}'])
    assert.deepEqual(checkedReadPlan(raw,allowed),allowed);
  for(const line of ['Do not show my reminders and the current time','Tell me a joke','Read my notes without checking my reminders','Send my notes and my reminders'])
    assert.deepEqual(requestedReads(line),[]);
});
test('ordinary compound reads follow spoken order and do not silently read excluded or conditional sources',()=>{
  assert.deepEqual(requestedReads('Show the current time and my commitments, then my next meeting'),['clock','commitments','nextMeeting']);
  assert.deepEqual(requestedReads('Show my reminders but not my notes'),[]);
  assert.deepEqual(requestedReads('Show my next meeting and my notes if it starts soon'),[]);
});
