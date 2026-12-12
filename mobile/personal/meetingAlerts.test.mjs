import test from 'node:test';
import assert from 'node:assert/strict';
import {editMeetingBatch,leadMinutes,meetingCandidates,parseMeetingEdit,wantsMeetingAlerts} from './meetingAlerts.ts';

test('a calendar reminder batch requires a request to act',()=>{
  assert.equal(wantsMeetingAlerts('Show my reminders and meetings tomorrow'),false);
  assert.equal(wantsMeetingAlerts('Remind me 15 minutes before my meetings tomorrow'),true);
  assert.equal(wantsMeetingAlerts("Don't remind me before my meetings"),false);
  assert.equal(leadMinutes('half an hour before each meeting'),30);
  assert.equal(leadMinutes('das minute pehle'),10);
});
test('a meeting selection binds to a specific occurrence and excludes elapsed lead times',()=>{
  const event=(start,title='Weekly review')=>({id:'721',start,end:start+60_000,title,allDay:false,place:''});
  const batch=meetingCandidates([event(600_000),event(3_600_000),event(3_600_000),{...event(8_000_000),allDay:true}],15,0);
  assert.deepEqual(batch.rows.map(r=>r.selected),[false,true]);
  assert.throws(()=>editMeetingBatch(batch,{kind:'only',index:0},0));
  editMeetingBatch(batch,parseMeetingEdit('make it 5 minutes before'),0);
  editMeetingBatch(batch,parseMeetingEdit('only meeting 1'),0);
  assert.deepEqual(batch.rows.map(r=>r.selected),[true,false]);
  batch.approved=true;
  assert.throws(()=>editMeetingBatch(batch,{kind:'skip',index:0},0));
});
