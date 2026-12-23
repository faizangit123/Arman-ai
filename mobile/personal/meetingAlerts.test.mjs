import test from 'node:test';
import assert from 'node:assert/strict';
import {sameMeetingReview,editMeetingBatch,leadMinutes,meetingCandidates,parseMeetingEdit,wantsMeetingAlerts} from './meetingAlerts.ts';
import {meetingFollowUp} from './voiceTurns.ts';

test('a mixed-language connector preserves a grounded meeting question after Android transcription',()=>{
  for(const input of ['aur where is it?','Four where is it','Okay, aur what time again?']){
    assert.equal(meetingFollowUp(input),input.includes('time')?'start':'location');
  }
  assert.equal(meetingFollowUp('four meetings tomorrow'),null);
  assert.equal(meetingFollowUp('where is my phone'),null);
});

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
test('the same meeting id and lead after an edit cannot silently restore approval',()=>{
  const before=meetingCandidates([{id:'x',title:'demo',start:9000000,end:9200000,place:'here',allDay:false}],15,1);
  const after=structuredClone(before);
  assert.ok(sameMeetingReview(before,after));
  after.rows[0].event.place='elsewhere';
  assert.ok(!sameMeetingReview(before,after));
  after.rows[0].event.place='here';
  editMeetingBatch(after,{kind:'skip',index:0},1);
  editMeetingBatch(after,{kind:'include',index:0},1);
  assert.ok(!sameMeetingReview(before,after));
  assert.ok(!sameMeetingReview(after,{...after,approved:true}));
});
