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
