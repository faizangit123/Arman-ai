import test from 'node:test';
import assert from 'node:assert/strict';
import {recurringRequest,nextRoutine} from './routineTime.ts';

test('recurring voice requests keep the goal text and understand spoken clock times',()=>{
  assert.deepEqual(recurringRequest('Every weekday at eight thirty am, check my calendar'),{cadence:'weekdays',minute:510,request:'check my calendar'});
  assert.deepEqual(recurringRequest('Roz shaam aath baje check my notes'),{cadence:'daily',minute:1200,request:'check my notes'});
  assert.equal(recurringRequest('Every morning at 25:11 check my schedule'),undefined);
  assert.equal(recurringRequest('Every day at 12 am check my schedule').minute,0);
});
test('a weekday routine advances past the weekend and never repeats the same minute',()=>{
  const friday=new Date(2026,11,11,8,30);
  assert.equal(nextRoutine('weekdays',510,+friday),+new Date(2026,11,14,8,30));
  assert.equal(nextRoutine('daily',510,+friday),+new Date(2026,11,12,8,30));
});
