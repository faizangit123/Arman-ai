import assert from 'node:assert/strict';
import test from 'node:test';
import {collectEvent,noteRequest,savedNumber,stopPhrase,playbackRequest} from './dialogue.ts';
import {calendarRequest} from './calendarRequest.ts';
import {deviceIntent} from './deviceIntent.ts';
import {whatsappList} from './conversational.ts';
const today=new Date(2026,11,6,8);
test('a new addressed turn during playback preserves content and excludes echoes and approvals',()=>{
  assert.equal(playbackRequest('Arman, give Jo a call','Your next meeting is at noon.'),'give Jo a call');
  assert.equal(playbackRequest('Ruko, meri agli meeting kab hai','Your next meeting is at noon.'),'meri agli meeting kab hai');
  assert.equal(playbackRequest('Actually, check my calendar','You could check my calendar.'),undefined);
  assert.equal(playbackRequest('Arman, send it','I have prepared a reply.'),undefined);
  assert.equal(playbackRequest('send it','I have prepared a reply.'),undefined);
  assert.equal(playbackRequest('What time is it?','Let me explain the agenda.'),'What time is it?');
});
test('event details survive a conversation and resolve tomorrow when the user says it',()=>{
  let step=collectEvent('Schedule a meeting tomorrow',null,today);
  assert.match(step.prompt,/call the event/);
  step=collectEvent('Design review',JSON.parse(JSON.stringify(step.details)),today);
  assert.match(step.prompt,/What time/);
  step=collectEvent('at noon for 45 minutes',step.details,new Date(2026,11,7,8));
  const event=calendarRequest(step.command,today);
  assert.equal(event.title,'Design review');assert.equal(event.start,+new Date(2026,11,7,12));
  assert.equal(event.end-event.start,45*60000);
  assert.ok(collectEvent('cancel',{title:'A'}).cancel);
  assert.equal(collectEvent('Open calendar',{title:'A'}),undefined);
});
test('local actions preserve the dictated content and shop for arbitrary app names',()=>{
  assert.deepEqual(noteRequest('Could you make a note that Call Dev at 9?'),{body:'Call Dev at 9?'});
  assert.ok(noteRequest('read me my notes').read);
  assert.deepEqual(savedNumber("Save Jo’s number is +1 555 123 4567"),{name:'Jo',number:'+1 555 123 4567'});
  assert.deepEqual(deviceIntent('Open Play Store and install VLC'),{kind:'store',value:'VLC'});
  assert.equal(deviceIntent('download unknown.apk').kind,'unsupported');
  assert.deepEqual(whatsappList('Catch me up on WhatsApp'),{important:false});
});
test('spoken interruption accepts English and Hinglish controls and ignores playback echo',()=>{
  assert.ok(stopPhrase('Ruko!','Your appointment is tomorrow.'));
  assert.ok(stopPhrase('Arman, hold on.','Here is the time.'));
  assert.equal(stopPhrase('hold on','She said hold on before leaving.'),false);
  assert.equal(stopPhrase('send it','Here is the draft.'),false);
});

test('only a current meeting review allows a short playback correction, never an approval',()=>{
  const reading='The meeting starts at 4 pm.';
  assert.equal(playbackRequest('Actually thirty',reading),undefined);
  assert.equal(playbackRequest('Actually thirty',reading,true),'Actually thirty');
  assert.equal(playbackRequest('नहीं तीस मिनट पहले',reading,true),'नहीं तीस मिनट पहले');
  assert.equal(playbackRequest('Actually thirty','Actually thirty minutes',true),undefined);
  for(const phrase of ['Arman, set it','Arman, schedule it','Arman, कर दो','Arman, haan kar do','Arman, save it'])
    assert.equal(playbackRequest(phrase,reading,true),undefined,phrase);
});
