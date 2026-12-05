import test from 'node:test';
import assert from 'node:assert/strict';
import {calendarRequest} from './calendarRequest.ts';
import {relationshipCommand,recipientRole} from './relationships.ts';

test('reviews real local event times and calendar names before a write',()=>{
  const now=new Date(2026,11,5,13);
  const event=calendarRequest('Schedule a meeting called Design review tomorrow at 3 PM for 45 minutes in my Work calendar',now);
  assert.equal(event.title,'Design review');
  assert.equal(event.calendar,'Work');
  assert.equal(event.start,+new Date(2026,11,6,15));
  assert.equal(event.end-event.start,45*60000);
  assert.equal(calendarRequest('Create an event called Lunch today at 12 pm',now).start,undefined);
  assert.ok(calendarRequest('Add an appointment Checkup on 2027-02-30 at 9:00',now).error);
  assert.ok(calendarRequest('Create a meeting Review tomorrow at 4pm for 0 minutes',now).error);
  assert.equal(calendarRequest('Get me ready for my next meeting',now),undefined);
});

test('links relationships only from explicit instructions and preserves ordinary notes',()=>{
  assert.deepEqual(relationshipCommand('Remember that my manager is Robin Jones.'),{kind:'save',role:'manager',name:'Robin Jones'});
  assert.equal(relationshipCommand('Remember my meeting is tomorrow'),undefined);
  assert.deepEqual(relationshipCommand('Forget who my manager is'),{kind:'forget',role:'manager'});
  assert.equal(recipientRole('my best friend'),'best friend');
  assert.equal(recipientRole('Robin Jones'),undefined);
});
