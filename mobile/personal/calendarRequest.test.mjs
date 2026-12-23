import test from 'node:test';
import assert from 'node:assert/strict';
import {calendarRequest,calendarAction,calendarGate,preparationSlot,restoreDraft,localStart,eventFromFields,validDraft} from './calendarRequest.ts';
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

test('event review survives a day boundary without reinterpreting relative dates or accepting obsolete permission text',()=>{
  const now=new Date(2028,3,8,8);
  const item=eventFromFields({title:'Briefing tomorrow at 7',day:'tomorrow',time:'11 am',duration:'2 hours'},now);
  assert.equal(item.start,+new Date(2028,3,9,11));
  assert.equal(item.title,'Briefing tomorrow at 7');
  const raw=JSON.stringify({version:1,draft:{...item,selected:0,conflictSignature:'approved'}});
  assert.deepEqual(restoreDraft(raw,new Date(2028,3,9,8)),item);
  assert.equal(restoreDraft(raw,new Date(item.start)),undefined);
  assert.equal(restoreDraft('Schedule a meeting called Notes tomorrow at 11 am',now),undefined);
  assert.equal(restoreDraft('Schedule a meeting called Notes 2028-04-10 at 11 am',now).start,+new Date(2028,3,10,11));
  assert.equal(restoreDraft('{"version":2,"draft":{}}',now),undefined);
  assert.equal(localStart('today','7 pm',now),+new Date(2028,3,8,19));
  assert.equal(localStart('2028-02-30','12pm',now),undefined);
  assert.equal(localStart('today','24:00',now),undefined);
  assert.equal(localStart('today','4am',now),undefined);
  assert.ok(!validDraft({...item,end:item.start+90000000},+now));
});

test('approval must match a current, selected calendar and reviewed conflicts',()=>{
  const now=+new Date(2030,0,1);
  const item={...preparationSlot(now+60000),calendars:[{id:'9',name:'Team'}]};
  const save=calendarAction('save it');
  assert.equal(calendarAction('translate “save it”'),undefined);
  assert.equal(calendarAction('do not save it'),undefined);
  assert.equal(calendarGate(item,save,now),'choose');
  assert.equal(calendarGate(item,calendarAction('calendar 2'),now),'choose');
  assert.equal(calendarGate(item,calendarAction('calendar one'),now),'preview');
  item.selected=0;
  assert.equal(calendarGate(item,save,now),'preview');
  item.conflictSignature='';
  assert.equal(calendarGate(item,save,now),'submit');
  item.conflictSignature='updated';
  assert.equal(calendarGate(item,save,now),'conflict');
  assert.equal(calendarGate(item,calendarAction('save anyway'),now),'submit');
  assert.equal(calendarGate(item,save,item.start),'expired');
  assert.equal(calendarGate(item,calendarAction('cancel the event'),now),'cancel');
});

test('links relationships only from explicit instructions and preserves ordinary notes',()=>{
  assert.deepEqual(relationshipCommand('Remember that my manager is Robin Jones.'),{kind:'save',role:'manager',name:'Robin Jones'});
  assert.equal(relationshipCommand('Remember my meeting is tomorrow'),undefined);
  assert.deepEqual(relationshipCommand('Forget who my manager is'),{kind:'forget',role:'manager'});
  assert.equal(recipientRole('my best friend'),'best friend');
  assert.equal(recipientRole('Robin Jones'),undefined);
});
